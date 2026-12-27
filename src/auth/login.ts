import { BrowserContext, Locator, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { currentEnv } from '../../config/environments';
import { PROJECT_ROOT, env, envNumber, envOptional } from '../utils/env';
import { isConfigured, selectorFor } from '../pages/BasePage';
import { LOGIN_FALLBACK } from '../locators/rebate-hub.locators';
import { passwordFor, passwordStoreName } from './secrets';

export type UserRole = 'internal' | 'external';

export function authFile(role: UserRole): string {
  return path.join(process.env.AUTH_DIR || path.join(PROJECT_ROOT, '.auth'), `${currentEnv().name}-${role}.json`);
}

/** sessionStorage of the app (MSAL may keep its tokens there – storageState does not save it). */
export function sessionFile(role: UserRole): string {
  return authFile(role).replace(/\.json$/, '.session.json');
}

/** A saved session younger than AUTH_REUSE_MINUTES (default 30) is reused – saves an OTP per run. */
export function hasFreshSession(role: UserRole): boolean {
  const f = authFile(role);
  if (!fs.existsSync(f)) return false;
  const ageMin = (Date.now() - fs.statSync(f).mtimeMs) / 60_000;
  return ageMin < envNumber('AUTH_REUSE_MINUTES', 30);
}

export function credentialsFor(role: UserRole) {
  const p = role.toUpperCase();
  const username = env(`${p}_USERNAME`);
  const password = passwordFor(role);
  if (!password) throw new Error(`No password for the ${role} user (${currentEnv().name}) in ${passwordStoreName()} or ${p}_PASSWORD – run: bash setup.sh`);
  return { username, password };
}

/** Restores the saved sessionStorage into every page of the context (call before the first goto). */
export async function restoreSessionStorage(context: BrowserContext, role: UserRole): Promise<void> {
  const f = sessionFile(role);
  if (!fs.existsSync(f)) return;
  const saved = JSON.parse(fs.readFileSync(f, 'utf8')) as { origin: string; items: Record<string, string> };
  await context.addInitScript(({ origin, items }) => {
    if (window.location.origin !== origin) return;
    for (const [k, v] of Object.entries(items)) if (window.sessionStorage.getItem(k) === null) window.sessionStorage.setItem(k, v);
  }, saved);
}

// --------------------------------------------------------------------------- sign-in flow

type Step = 'app' | 'error' | 'enterCode' | 'sendCode' | 'verified' | 'signIn' | 'loading';

export interface LoginOptions {
  /**
   * OFFLINE SELF-TESTS ONLY: hands over the code shown by the local replica.
   * Real runs never read any mailbox – the person types the emailed code into the browser.
   */
  otpProvider?: { getOtp(): Promise<string> };
  /** Progress messages (shown in the setup step output) */
  log?: (msg: string) => void;
}

const vis = async (l: Locator) => l.locator('visible=true').first().isVisible().catch(() => false);

/** A sign-in element: by its visible name, or by the standard Azure B2C id. */
function find(page: Page, key: string): Locator {
  const byName = page.locator(selectorFor(`login.${key}`));
  return LOGIN_FALLBACK[key] ? byName.or(page.locator(LOGIN_FALLBACK[key])) : byName;
}

/** What is on the screen – printed when the sign-in does not recognise a page. */
async function describeScreen(page: Page): Promise<string> {
  return page.evaluate(() => {
    const shown = (e: Element) => !!(e as HTMLElement).offsetParent;
    const name = (e: Element) => (e.getAttribute('aria-label') || (e as HTMLInputElement).labels?.[0]?.innerText || (e as HTMLElement).innerText || (e as HTMLInputElement).value || '').trim().replace(/\s+/g, ' ');
    const btns = Array.from(document.querySelectorAll('button, input[type=submit], input[type=button], [role=button]')).filter(shown)
      .map((e) => `"${name(e)}"${e.id ? ` #${e.id}` : ''}`);
    const inputs = Array.from(document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox])')).filter(shown)
      .map((e) => `"${name(e)}" type=${(e as HTMLInputElement).type}${e.id ? ` #${e.id}` : ''}`);
    return `buttons: ${btns.join(', ') || 'none'}\n      fields: ${inputs.join(', ') || 'none'}`;
  }).catch((e) => `could not read the page (${String(e).slice(0, 80)})`);
}

/** Works out which myPBM sign-in screen is showing. */
async function currentStep(page: Page, appOrigin: string): Promise<Step> {
  const url = page.url();
  if (url.startsWith(appOrigin) && !/b2clogin\.com/i.test(url)) {
    // The app first loads, THEN redirects to the myPBM sign-in – so being on the app's
    // address is not enough: only the dashboard's filter bar proves we are signed in.
    const ready = page.locator(selectorFor('shell.dashboardReady')).first();
    return (await ready.isVisible().catch(() => false)) ? 'app' : 'loading';
  }
  const l = (k: string) => find(page, k);
  const err = page.locator(selectorFor('login.error')).locator('visible=true');
  if ((await err.count()) > 0) {
    const text = (await err.allInnerTexts()).map((t) => t.trim()).filter(Boolean).join(' ');
    if (text) return 'error';
  }
  if (await vis(l('codeInput')) && await vis(l('verifyCode'))) return 'enterCode';
  if (await vis(l('getCode'))) return 'sendCode';
  if (await vis(l('continue'))) return 'verified';
  if (await vis(l('signIn'))) return 'signIn';
  // Sign-in form recognised by its fields even if the button is not: an editable email or a password field
  if (await vis(l('password'))) return 'signIn';
  const email = l('email').locator('visible=true').first();
  if (await email.isVisible().catch(() => false) && await email.isEditable().catch(() => false)) return 'signIn';
  return 'loading';
}

/**
 * Signs in to myPBM (Azure AD B2C) and stores the session for the tests:
 *
 *   Email → Sign In → Password → Sign In → "Verification Required"
 *   → Get Code → the person types the emailed code → Verify Code → Continue → myInsights
 *
 * Each pass looks at which screen is showing and does the next action, so the
 * flow still works if B2C skips a screen (e.g. email and password on one page,
 * or no verification step) or shows them in a different order.
 */
export async function login(page: Page, role: UserRole, opts: LoginOptions = {}): Promise<void> {
  const cfg = currentEnv();
  const creds = credentialsFor(role);
  const log = opts.log ?? ((m: string) => console.log(`  [sign-in ${cfg.name}/${role}] ${m}`));
  const url = role === 'internal' ? cfg.internalLoginUrl : cfg.externalLoginUrl;
  if (!url || url.startsWith('TODO')) throw new Error(`Login URL for ${role} users in ${cfg.name} is not set (config/environments.ts)`);
  const appOrigin = new URL(cfg.baseUrl).origin;
  const l = (k: string) => find(page, k).locator('visible=true').first();

  await page.goto(url);

  const deadline = Date.now() + envNumber('LOGIN_TIMEOUT_SECONDS', 300) * 1000;
  const seen: Record<string, number> = {};
  let passwordSent = false;
  let unknownSince = 0;
  let reported = false;

  while (Date.now() < deadline) {
    const step = await currentStep(page, appOrigin);
    if (step === 'app') break;
    if (step === 'loading') {
      // A page that stays unrecognised for 15 s: say what is on it (and save a screenshot) instead of waiting silently
      unknownSince = unknownSince || Date.now();
      if (!reported && Date.now() - unknownSince > 15_000) {
        reported = true;
        const shot = path.join(PROJECT_ROOT, 'test-results', `signin-unrecognised-${cfg.name}-${role}.png`);
        await page.screenshot({ path: shot, fullPage: true }).catch(() => undefined);
        log(`this page is not recognised – still waiting. Please send this to whoever maintains the tests:\n` +
          `      url: ${page.url().split('?')[0]}\n      ${await describeScreen(page)}\n      screenshot: ${shot}`);
      }
      await page.waitForTimeout(500);
      continue;
    }
    unknownSince = 0;

    seen[step] = (seen[step] || 0) + 1;
    if (seen[step] > 6) throw new Error(`Sign-in is stuck on the "${step}" screen (${page.url()})`);

    switch (step) {
      case 'error': {
        const text = (await page.locator(selectorFor('login.error')).locator('visible=true').allInnerTexts()).join(' ').trim();
        throw new Error(`myPBM sign-in error: ${text}`);
      }
      case 'signIn': {
        const email = l('email');
        if (await vis(email) && await email.isEditable() && (await email.inputValue()).trim() !== creds.username) {
          await email.fill(creds.username);
        }
        const pwd = l('password');
        let last: Locator = email;
        if (await vis(pwd)) {
          if (passwordSent) throw new Error('Password screen shown again after signing in – check INTERNAL_/EXTERNAL_PASSWORD');
          await pwd.fill(creds.password);
          passwordSent = true;
          last = pwd;
          log('email + password entered');
        } else {
          log('email entered');
        }
        // Click "Sign In" if it is recognised, otherwise press Enter in the field (submits the form)
        if (await vis(l('signIn'))) await l('signIn').click();
        else await last.press('Enter');
        break;
      }
      case 'sendCode': {
        await l('getCode').click();
        log(`verification code requested – it is emailed to ${creds.username}`);
        break;
      }
      case 'enterCode': {
        if (opts.otpProvider) {          // offline self-test: the replica supplies the code
          await l('codeInput').fill(await opts.otpProvider.getOtp());
          await l('verifyCode').click();
          log('code entered');
          break;
        }
        // The person types the emailed code into the browser (no mailbox is ever read);
        // the script waits until the page moves on. Internal users who are not asked for a code skip this.
        const waitSec = envNumber('OTP_TIMEOUT_SECONDS', 300);
        log(`>>> TYPE THE 6-DIGIT CODE emailed to ${creds.username} INTO THE BROWSER and click "Verify code" (waiting up to ${Math.round(waitSec / 60)} min)`);
        const until = Date.now() + waitSec * 1000;
        let now: Step = step;
        while (Date.now() < until && (now = await currentStep(page, appOrigin)) === 'enterCode') await page.waitForTimeout(1000);
        if (now === 'enterCode') throw new Error('No code was entered in the browser in time – run the sign-in again');
        log('code accepted');
        seen[step]--;
        break;
      }
      case 'verified': {
        await l('continue').click();
        log('email verified – continuing');
        break;
      }
    }
    // let the next screen render
    await page.waitForLoadState('domcontentloaded').catch(() => undefined);
    await page.waitForTimeout(750);
  }

  if ((await currentStep(page, appOrigin)) !== 'app') throw new Error(`Sign-in did not reach ${appOrigin} in time (stopped at ${page.url()})`);

  // Open the Rebates Hub and wait for the filter bar
  if (!page.url().includes(cfg.dashboardPath.split('#')[1] ?? '#')) await page.goto(cfg.baseUrl + cfg.dashboardPath);
  if (isConfigured('shell.dashboardReady')) {
    await page.locator(selectorFor('shell.dashboardReady')).first().waitFor({ state: 'visible', timeout: 90_000 });
  } else {
    await page.waitForLoadState('networkidle');
  }
  log('signed in – dashboard is open');

  fs.mkdirSync(path.dirname(authFile(role)), { recursive: true });
  await page.context().storageState({ path: authFile(role) });
  const items = await page.evaluate(() => {
    const o: Record<string, string> = {};
    for (let i = 0; i < window.sessionStorage.length; i++) {
      const k = window.sessionStorage.key(i)!;
      o[k] = window.sessionStorage.getItem(k) ?? '';
    }
    return o;
  });
  fs.writeFileSync(sessionFile(role), JSON.stringify({ origin: appOrigin, items }));
}