/**
 * Setup checker – run before the first test run in an environment:
 *
 *   TEST_ENV=cte npm run doctor
 *
 * Prints ✓ / ✗ for everything a run needs and, for each ✗, the exact fix.
 * Never prints passwords.
 */
import * as fs from 'fs';
import * as path from 'path';
import { PROJECT_ROOT, envOptional, loadEnvFiles } from '../src/utils/env';
import { ENVIRONMENTS, EnvName } from '../config/environments';
import { loadScenarios } from '../src/engine/scenarios';
import { parseAsOf, resolveSourceForAsOf } from '../src/engine/as-of';
import { L, TODO_PREFIX } from '../src/locators/rebate-hub.locators';

const envName = (process.env.TEST_ENV || 'qa1').toLowerCase() as EnvName;
let problems = 0;
const ok = (msg: string) => console.log(`  \x1b[32m✓\x1b[0m ${msg}`);
const bad = (msg: string, fix: string) => { problems++; console.log(`  \x1b[31m✗\x1b[0m ${msg}\n      → ${fix}`); };
const note = (msg: string) => console.log(`  \x1b[33m•\x1b[0m ${msg}`);
const section = (t: string) => console.log(`\n\x1b[1m${t}\x1b[0m`);
const placeholder = (v?: string) => !v || /^(CHANGE_ME|your\.|TODO)/i.test(v);

console.log(`\nRebates Hub – setup check for TEST_ENV=${envName}`);

section('1. Tools');
const major = Number(process.versions.node.split('.')[0]);
major >= 18 ? ok(`Node.js ${process.versions.node}`) : bad(`Node.js ${process.versions.node} is too old`, 'bash setup.sh   (or install the LTS from https://nodejs.org)');
fs.existsSync(path.join(PROJECT_ROOT, 'node_modules', '@playwright', 'test'))
  ? ok('packages installed (node_modules)')
  : bad('packages not installed', 'bash setup.sh');

section('2. Environment');
if (!(envName in ENVIRONMENTS)) {
  bad(`TEST_ENV "${envName}" is not known`, `use one of: ${Object.keys(ENVIRONMENTS).join(', ')}`);
  finish();
}
const cfg = ENVIRONMENTS[envName];
const envFile = path.join(PROJECT_ROOT, `.env.${envName}`);
const lookalikes = fs.readdirSync(PROJECT_ROOT).filter((f) => f.startsWith(`.env.${envName}.`));
if (fs.existsSync(envFile)) ok(`settings file .env.${envName} found`);
else if (lookalikes.length) bad(`.env.${envName} not found, but ${lookalikes.join(', ')} is (an editor added an extension)`, `mv "${lookalikes[0]}" .env.${envName}`);
else bad(`settings file .env.${envName} is missing – nothing (users, passwords, browser) is configured`, `bash setup.sh   (choose ${envName}) – it asks for the users and writes the file`);
loadEnvFiles();
ok(`app: ${cfg.baseUrl}`);

section('3. Browser');
const browsers = (process.env.BROWSERS || '').split(',').map((b) => b.trim()).filter(Boolean);
const apps: Record<string, string> = { chrome: '/Applications/Google Chrome.app', msedge: '/Applications/Microsoft Edge.app' };
if (!browsers.length) note('BROWSERS not set – the config picks Edge if installed, otherwise Chrome');
for (const b of browsers.length ? browsers : []) {
  if (process.platform === 'darwin' && apps[b] && !fs.existsSync(apps[b])) bad(`BROWSERS=${b} but ${apps[b]} is not installed`, `set BROWSERS=${b === 'msedge' ? 'chrome' : 'msedge'} in .env.${envName}, or install it`);
  else ok(`browser: ${b}  (run with --project=${b})`);
}

section('4. Users');
for (const role of ['INTERNAL', 'EXTERNAL'] as const) {
  const u = envOptional(`${role}_USERNAME`);
  const p = envOptional(`${role}_PASSWORD`);
  if (placeholder(u) || placeholder(p)) {
    (role === 'INTERNAL' ? bad : (m: string, f: string) => note(`${m} – ${f}`))(
      `${role.toLowerCase()} user not set – its tests are skipped`,
      `bash setup.sh   (choose ${envName}, answer No to "keep them")`);
    continue;
  }
  ok(`${role.toLowerCase()} user: ${u}  (password set)`);
  const url = role === 'INTERNAL' ? cfg.internalLoginUrl : (envOptional('EXTERNAL_LOGIN_URL') || cfg.externalLoginUrl || cfg.internalLoginUrl);
  if (url.startsWith('TODO')) bad(`${role.toLowerCase()} login URL for ${envName} is still a placeholder`, `config/environments.ts → ${envName}: set ${role === 'INTERNAL' ? 'internalLoginUrl' : 'externalLoginUrl'} (same myPBM sign-in as internal users? use '${cfg.baseUrl}${cfg.dashboardPath}')`);
  else ok(`${role.toLowerCase()} login URL: ${url}`);
}

section('5. Verification code (OTP)');
const provider = (envOptional('OTP_PROVIDER') || 'gmail-api').toLowerCase();
if (provider === 'manual') ok('OTP_PROVIDER=manual – you type the emailed code into the browser during sign-in');
else if (provider === 'imap') {
  placeholder(envOptional('IMAP_USER')) || placeholder(envOptional('IMAP_APP_PASSWORD'))
    ? bad('OTP_PROVIDER=imap but IMAP_USER / IMAP_APP_PASSWORD are not set', 'create a Gmail App Password (myaccount.google.com/apppasswords) and fill both in, or use OTP_PROVIDER=manual')
    : ok(`IMAP mailbox: ${envOptional('IMAP_USER')}`);
} else if (provider === 'gmail-api') {
  ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN'].some((k) => placeholder(envOptional(k)))
    ? bad('OTP_PROVIDER=gmail-api but GMAIL_CLIENT_ID / SECRET / REFRESH_TOKEN are not all set', 'easiest: OTP_PROVIDER=manual (or imap with an App Password) in .env.' + envName)
    : ok('Gmail API credentials set');
} else bad(`OTP_PROVIDER=${provider} is not known`, 'use manual, imap or gmail-api');

section('6. Source Excel (data/source)');
const scenarios = loadScenarios().filter((s) => s.envs.includes(envName));
if (!scenarios.length) note(`no scenarios run in ${envName} (config/scenarios.yaml → envs)`);
for (const s of scenarios) {
  const asOf = parseAsOf(s.source.asOfMonth ?? s.filters.asOfMonth);
  try {
    const f = resolveSourceForAsOf(s.source, asOf!);
    if (!fs.existsSync(f)) throw new Error(`file not found: ${path.basename(f)}`);
    ok(`${s.id} (${s.user}): ${path.basename(f)}`);
  } catch (e) {
    note(`${s.id} (${s.user}): no Excel yet – this scenario's data checks will fail until you drag its Rx Navigator export into data/source (Finder).  ${(e as Error).message.split('. Put')[0]}`);
  }
}

section('7. Locators');
let todo = 0, total = 0;
const walk = (o: unknown) => { for (const v of Object.values(o as object)) typeof v === 'string' ? (total++, v.startsWith(TODO_PREFIX) && todo++) : walk(v); };
walk(L);
note(`${total - todo} of ${total} locators filled; tests needing the other ${todo} show as "Not configured" (not failures)`);

section('8. Saved sign-in');
for (const role of ['internal', 'external']) {
  const f = path.join(process.env.AUTH_DIR || path.join(PROJECT_ROOT, '.auth'), `${envName}-${role}.json`);
  if (!fs.existsSync(f)) note(`${role}: not signed in yet → bash run.sh, then ${role === 'internal' ? 1 : 2}`);
  else note(`${role}: session saved ${Math.round((Date.now() - fs.statSync(f).mtimeMs) / 60000)} min ago (reused if under ${envOptional('AUTH_REUSE_MINUTES') || 30} min)`);
}

finish();

function finish(): never {
  console.log(problems
    ? `\n\x1b[31m${problems} thing(s) to fix before running.\x1b[0m\n`
    : `\n\x1b[32mReady.\x1b[0m  Next:  bash run.sh   (1 = sign in, then 3 = run all tests)\n`);
  process.exit(problems ? 1 : 0);
}
