/**
 * Runs the user-story tests and the per-tab data checks end to end against the
 * OFFLINE REPLICA of the dashboard (tests/unit/helpers) – no real environment,
 * account or mailbox. Proves the tests, the steps and the business report work.
 *
 *   npm run selftest:stories
 *
 * The report lands in reports/business/ as usual (marked "Replica" in the title).
 */
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { chromium } from '@playwright/test';
import { startMockMyPbm } from '../tests/unit/helpers/mock-mypbm';
import { login } from '../src/auth/login';

(async () => {
  const internal = { email: 'qa.internal@example.com', password: 'replica-pass-1' };
  const external = { email: 'qa.ext.client@example.com', password: 'replica-pass-2' };
  const mock = await startMockMyPbm({ ...internal, users: [external] });
  const authDir = fs.mkdtempSync(path.join(os.tmpdir(), 'replica-auth-'));
  const env: Record<string, string> = {
    TEST_ENV: process.env.TEST_ENV || 'cte',
    BASE_URL: mock.appOrigin,
    AUTH_DIR: authDir,
    BROWSERS: 'chromium',
    HEADLESS: 'true',
    INTERNAL_USERNAME: internal.email, INTERNAL_PASSWORD: internal.password,
    EXTERNAL_USERNAME: external.email, EXTERNAL_PASSWORD: external.password,
    EXTERNAL_CLIENTS: 'CENTRAL STATES H&W FU; HUNTINGTON INGALLS INDUSTRIES INC; SHARP HEALTH PLAN',
    INTERNAL_ROLE: 'MIS_REBATE_REPORTING_ARCHITECT',
    EXTERNAL_ROLE: 'MIS_CLIENT_REBATE_VIEWER',
    TABS: process.env.TABS || 'tiles',
    REPORT_TITLE_SUFFIX: '(offline replica)',
    VIDEO: process.env.VIDEO || 'on',
  };
  Object.assign(process.env, env);

  // sign both users in once (codes come straight from the replica)
  const browser = await chromium.launch({ executablePath: process.env.LOCAL_CHROME_PATH || undefined });
  const fromMock = { getOtp: async () => { for (let i = 0; i < 50 && !mock.lastCode(); i++) await new Promise((r) => setTimeout(r, 100)); return mock.lastCode()!; } };
  for (const role of ['internal', 'external'] as const) {
    const page = await (await browser.newContext()).newPage();
    await login(page, role, { otpProvider: fromMock, log: (m) => console.log(`  [replica sign-in ${role}] ${m}`) });
    await page.context().close();
  }
  await browser.close();

  // The replica shows the CTE "all rebate IDs, Q1–Q3 2026" figures, so only that data scenario is expected to match
  const grep = process.argv[2] || '@story-';
  const skip = '@a11y|2 rebate IDs|Sharp Health Plan|external user – Q2';
  // not spawnSync: the replica server runs in this process and must keep answering
  const code = await new Promise<number>((resolve) => {
    const child = spawn('npx', ['playwright', 'test', '--project=chromium', '--grep', grep, '--grep-invert', skip, ...process.argv.slice(3)], { stdio: 'inherit', env: { ...process.env, ...env } });
    child.on('exit', (c) => resolve(c ?? 1));
  });
  await mock.close();
  process.exit(code);
})().catch((e) => { console.error(e); process.exit(1); });
