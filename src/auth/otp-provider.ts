import { google } from 'googleapis';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import * as readline from 'readline';
import { env, envNumber, envOptional } from '../utils/env';

/**
 * Reads the one-time passcode the application emails after password login.
 *
 *  OTP_PROVIDER=gmail-api  Gmail API with an OAuth refresh token (recommended, works with 2FA)
 *  OTP_PROVIDER=imap       IMAP with a Gmail App Password
 *  OTP_PROVIDER=manual     you type the code into the browser yourself (handled in login.ts)
 *
 * Only mails received AFTER `since` are considered, so an old code is never reused.
 * Mails can be narrowed with OTP_FROM and OTP_SUBJECT_CONTAINS; the code is taken
 * with OTP_REGEX (first capture group).
 */
export interface OtpRequest {
  /** Mailbox (or plus-address) the code was sent to */
  mailbox: string;
  /** Time just before the "send code" action */
  since: Date;
}

export interface OtpProvider { getOtp(req: OtpRequest): Promise<string> }

function otpSettings() {
  return {
    from: envOptional('OTP_FROM'),
    subject: envOptional('OTP_SUBJECT_CONTAINS'),
    // myPBM mail body: "Your code is: 557564"
    regex: new RegExp(env('OTP_REGEX', 'Your code is:?\\s*(\\d{6})'), 'i'),
    timeoutMs: envNumber('OTP_TIMEOUT_SECONDS', 120) * 1000,
    pollMs: envNumber('OTP_POLL_SECONDS', 5) * 1000,
  };
}

export function extractOtp(text: string, regex: RegExp = otpSettings().regex): string | null {
  // drop <style>/<script> first: colour codes such as #333333 would otherwise look like a 6-digit code
  const clean = text
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');
  const m = clean.match(regex);
  return m ? (m[1] || m[0]) : null;
}

async function poll<T>(fn: () => Promise<T | null>, timeoutMs: number, everyMs: number, what: string): Promise<T> {
  const end = Date.now() + timeoutMs;
  let lastErr: unknown;
  while (Date.now() < end) {
    try {
      const v = await fn();
      if (v) return v;
    } catch (e) { lastErr = e; }
    await new Promise((r) => setTimeout(r, everyMs));
  }
  throw new Error(`Timed out after ${timeoutMs / 1000}s waiting for ${what}${lastErr ? `: ${String(lastErr)}` : ''}`);
}

// ------------------------------------------------------------ Gmail API
class GmailApiOtpProvider implements OtpProvider {
  async getOtp({ mailbox, since }: OtpRequest): Promise<string> {
    const s = otpSettings();
    const auth = new google.auth.OAuth2(env('GMAIL_CLIENT_ID'), env('GMAIL_CLIENT_SECRET'));
    auth.setCredentials({ refresh_token: env('GMAIL_REFRESH_TOKEN') });
    const gmail = google.gmail({ version: 'v1', auth });
    const sinceSec = Math.floor(since.getTime() / 1000) - 10;
    const q = [
      `after:${sinceSec}`,
      `to:${mailbox}`,
      s.from ? `from:${s.from}` : '',
      s.subject ? `subject:"${s.subject}"` : '',
    ].filter(Boolean).join(' ');

    return poll(async () => {
      const list = await gmail.users.messages.list({ userId: 'me', q, maxResults: 5 });
      for (const msg of list.data.messages || []) {
        const full = await gmail.users.messages.get({ userId: 'me', id: msg.id!, format: 'full' });
        if (Number(full.data.internalDate) < since.getTime() - 10_000) continue;
        const text = collectParts(full.data.payload);
        const code = extractOtp(`${full.data.snippet || ''}\n${text}`, s.regex);
        if (code) return code;
      }
      return null;
    }, s.timeoutMs, s.pollMs, `OTP email to ${mailbox} (Gmail query: ${q})`);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function collectParts(part: any): string {
  if (!part) return '';
  let out = '';
  if (part.body?.data) out += Buffer.from(part.body.data, 'base64url').toString('utf8') + '\n';
  for (const p of part.parts || []) out += collectParts(p);
  return out;
}

// ------------------------------------------------------------ IMAP
class ImapOtpProvider implements OtpProvider {
  async getOtp({ mailbox, since }: OtpRequest): Promise<string> {
    const s = otpSettings();
    return poll(async () => {
      const client = new ImapFlow({
        host: env('IMAP_HOST', 'imap.gmail.com'),
        port: envNumber('IMAP_PORT', 993),
        secure: true,
        auth: { user: env('IMAP_USER'), pass: env('IMAP_APP_PASSWORD') },
        logger: false,
      });
      await client.connect();
      const lock = await client.getMailboxLock('INBOX');
      try {
        const criteria: Record<string, unknown> = { since: new Date(since.getTime() - 60_000), to: mailbox };
        if (s.from) criteria.from = s.from;
        if (s.subject) criteria.subject = s.subject;
        const uids = ((await client.search(criteria, { uid: true })) || []) as number[];
        for (const uid of uids.reverse()) {
          const msg = await client.fetchOne(String(uid), { source: true, internalDate: true }, { uid: true });
          if (!msg || !msg.source) continue;
          const received = msg.internalDate ? new Date(msg.internalDate) : new Date(0);
          if (received.getTime() < since.getTime() - 10_000) continue;
          const parsed = await simpleParser(msg.source);
          const code = extractOtp(`${parsed.subject || ''}\n${parsed.text || ''}\n${parsed.html || ''}`, s.regex);
          if (code) return code;
        }
        return null;
      } finally {
        lock.release();
        await client.logout();
      }
    }, s.timeoutMs, s.pollMs, `OTP email to ${mailbox} (IMAP)`);
  }
}

// ------------------------------------------------------------ manual
class ManualOtpProvider implements OtpProvider {
  async getOtp({ mailbox }: OtpRequest): Promise<string> {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const code = await new Promise<string>((res) => rl.question(`Enter the OTP sent to ${mailbox}: `, res));
    rl.close();
    return code.trim();
  }
}

export function createOtpProvider(): OtpProvider {
  const kind = env('OTP_PROVIDER', 'gmail-api').toLowerCase();
  if (kind === 'gmail-api') return new GmailApiOtpProvider();
  if (kind === 'imap') return new ImapOtpProvider();
  if (kind === 'manual') return new ManualOtpProvider();
  throw new Error(`Unknown OTP_PROVIDER "${kind}" – use gmail-api, imap or manual`);
}
