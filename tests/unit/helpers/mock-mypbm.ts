import * as http from 'http';
import { AddressInfo } from 'net';
import { dashboardHtml, handleReplicaApi } from './replica-dashboard';

/**
 * Offline replica of the myPBM sign-in (Azure AD B2C) screens and a minimal
 * Rebates Hub page, used only by tests/unit/login-flow.spec.ts.
 * Text, labels and button names copy the real CTE screens; values copy the
 * CTE Central States Q1–Q3 2026 screenshots.
 *
 * Two servers on different origins, like the real thing:
 *   app  – http://127.0.0.1:<port>/tuf-client-reporting-ui/#/rebate-dashboard
 *   b2c  – http://localhost:<port>/b2c/...
 */
export interface MockMyPbm {
  appOrigin: string;
  b2cOrigin: string;
  /** last code "emailed" by Get Code / Get New Code */
  lastCode(): string | null;
  codesSent(): number;
  close(): Promise<void>;
}

const page = (title: string, body: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>.hidden{display:none}.error{color:#c00}body{font-family:sans-serif;color:#333333}</style></head><body>${body}</body></html>`;

export interface MockUser { email: string; password: string }

/** `users`: extra accounts (an email containing "ext" behaves as an external client user). */
export async function startMockMyPbm(opts: { password: string; email: string; users?: MockUser[] }): Promise<MockMyPbm> {
  const users: MockUser[] = [{ email: opts.email, password: opts.password }, ...(opts.users || [])];
  let currentEmail = opts.email;
  let code: string | null = null;
  let sent = 0;
  let appOrigin = '';
  let b2cOrigin = '';

  const b2c = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://x');
    if (url.pathname === '/b2c/authorize') {
      res.setHeader('content-type', 'text/html');
      res.end(page('Sign in', `
        <h1>myPBM</h1><h2>Sign In</h2>
        <div class="error pageLevel" aria-hidden="true" style="display:none" id="pageErr"></div>
        <form id="f">
        <!-- same element as the real CTE page (26 Dec 2026) -->
        <input id="signin-email" class="inputText" type="email" placeholder="" aria-label="Email Address" autocomplete="email">
        <div id="pwdBlock" class="hidden"><label for="signin-password">Password</label><input id="signin-password" type="password">
          <label><input type="checkbox"> Show password</label></div>
        <label><input type="checkbox" id="rememberMe"> Remember me</label>
        ${url.searchParams.get('btn') === 'icon'
          ? '<button id="go" aria-label="→" style="width:40px">→</button>'
          : '<button id="signin-submit" style="text-transform:capitalize">Sign in</button>'}
        </form>
        <script>
          const pwdBlock = document.getElementById('pwdBlock');
          f.onsubmit = async (e) => {
            e.preventDefault();
            if (pwdBlock.classList.contains('hidden')) { pwdBlock.classList.remove('hidden'); return; }
            const r = await fetch('/b2c/check', { method: 'POST', body: JSON.stringify({ email: document.getElementById('signin-email').value, password: document.getElementById('signin-password').value }) });
            if (r.ok) location.href = '/b2c/confirmed';
            else { pageErr.textContent = 'Your password is incorrect.'; pageErr.style.display = 'block'; }
          };
        </script>`));
      return;
    }
    if (url.pathname === '/b2c/unknown') {
      res.setHeader('content-type', 'text/html');
      res.end(page('Something new', '<h2>Choose an account</h2><button id="pick">Next step</button><label for="x">Account number</label><input id="x">'));
      return;
    }
    if (url.pathname === '/b2c/check' && req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const b = JSON.parse(body);
        const ok = users.some((u) => u.email === b.email && u.password === b.password);
        if (ok) currentEmail = b.email;
        res.statusCode = ok ? 200 : 401;
        res.end();
      });
      return;
    }
    if (url.pathname === '/b2c/sendcode') {
      code = String(100000 + Math.floor(Math.random() * 899999));
      sent++;
      res.end('ok');
      return;
    }
    if (url.pathname === '/b2c/verify') {
      res.statusCode = url.searchParams.get('code') === code ? 200 : 400;
      res.end();
      return;
    }
    if (url.pathname === '/b2c/confirmed') {
      res.setHeader('content-type', 'text/html');
      res.end(page('Verification', `
        <h2>Verification Required</h2>
        <p id="info">Please enter your email address to receive a verification code.</p>
        <label for="email">Email Address</label><input id="email" value="${currentEmail}" readonly>
        <div class="verificationErrorText error" style="display:none" id="codeErr"></div>
        <div id="codeBlock" class="hidden"><label for="emailVerificationCode">Verification Code</label><input id="emailVerificationCode"></div>
        <button id="emailVerificationControl_but_send_code">Send verification code</button>
        <button id="emailVerificationControl_but_verify_code" class="hidden">Verify code</button>
        <button id="emailVerificationControl_but_send_new_code" class="hidden">Send new code</button>
        <button id="continue" class="hidden">Continue</button>
        <button id="cancel">Cancel</button>
        <script>
          const show = (...els) => els.forEach(e => e.classList.remove('hidden'));
          const hide = (...els) => els.forEach(e => e.classList.add('hidden'));
          const send = document.getElementById('emailVerificationControl_but_send_code');
          const verify = document.getElementById('emailVerificationControl_but_verify_code');
          const resend = document.getElementById('emailVerificationControl_but_send_new_code');
          send.onclick = async () => { await fetch('/b2c/sendcode'); hide(send);
            info.textContent = 'A verification code was sent to your email address. Please enter the code to continue.';
            show(codeBlock, verify, resend); };
          resend.onclick = async () => { await fetch('/b2c/sendcode'); };
          verify.onclick = async () => {
            const r = await fetch('/b2c/verify?code=' + emailVerificationCode.value);
            if (!r.ok) { codeErr.textContent = 'The verification code you have entered does not match our records.'; codeErr.style.display = 'block'; return; }
            codeErr.style.display = 'none';
            info.textContent = 'Email address verified. You can now continue.';
            hide(codeBlock, verify, resend); show(continueBtn);
          };
          const continueBtn = document.getElementById('continue');
          continueBtn.onclick = () => { location.href = '${'${APP}'}' + '/tuf-client-reporting-ui/?code=signed-in&user=' + encodeURIComponent('${'${USER}'}') + '#/rebate-dashboard'; };
        </script>`).replace('${APP}', appOrigin).replace('${USER}', currentEmail));
      return;
    }
    res.statusCode = 404;
    res.end();
  });

  const app = http.createServer(async (req, res) => {
    if (await handleReplicaApi(req, res)) return;
    res.setHeader('content-type', 'text/html');
    res.end(page('myInsights', dashboardHtml(b2cOrigin)));
  });

  const listen = (srv: http.Server) => new Promise<number>((r) => srv.listen(0, '127.0.0.1', () => r((srv.address() as AddressInfo).port)));
  appOrigin = `http://127.0.0.1:${await listen(app)}`;
  b2cOrigin = `http://localhost:${await listen(b2c)}`;   // different origin, like b2clogin.com

  return {
    appOrigin,
    b2cOrigin,
    lastCode: () => code,
    codesSent: () => sent,
    close: async () => { await new Promise((r) => app.close(r)); await new Promise((r) => b2c.close(r)); },
  };
}
