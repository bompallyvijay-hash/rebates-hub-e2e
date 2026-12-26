import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { startMockMyPbm, MockMyPbm } from './helpers/mock-mypbm';
import { authFile, login, restoreSessionStorage, sessionFile } from '../../src/auth/login';
import { extractOtp } from '../../src/auth/otp-provider';
import { RebateHubPage } from '../../src/pages/RebateHubPage';
import { parseDisplayValue } from '../../src/utils/value-parser';

/**
 * Offline self-test of the sign-in flow and the screenshot-based locators,
 * against a local replica of the myPBM screens (tests/unit/helpers/mock-mypbm.ts).
 * No real environment, mailbox or password is used.
 */
const EMAIL = 'qa.user@example.com';
const PASSWORD = 'not-a-real-password';
let mock: MockMyPbm;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  mock = await startMockMyPbm({ email: EMAIL, password: PASSWORD });
  process.env.BASE_URL = mock.appOrigin;
  process.env.AUTH_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-'));
  process.env.INTERNAL_USERNAME = EMAIL;
  process.env.INTERNAL_PASSWORD = PASSWORD;
  process.env.LOGIN_TIMEOUT_SECONDS = '60';
});
test.afterAll(async () => { await mock?.close(); delete process.env.BASE_URL; });

const fromMock = { getOtp: async () => { for (let i = 0; i < 50 && !mock.lastCode(); i++) await new Promise((r) => setTimeout(r, 100)); return mock.lastCode()!; } };

test('OTP is read from the myPBM email body, not from colour codes in its HTML', () => {
  const html = `<style>.h{color:#990000}</style><div style="background:#cc0000">Verify your email address</div>
    <p>Thanks for verifying your someone@gmail.com account!</p><p><b>Your code is: 557564</b></p><p>Sincerely,</p>`;
  expect(extractOtp(html, /Your code is:?\s*(\d{6})/i)).toBe('557564');
  expect(extractOtp('Your code is 123456', /Your code is:?\s*(\d{6})/i)).toBe('123456');
});

test('signs in through Email → Password → Get Code → Verify Code → Continue and saves the session', async ({ page }) => {
  const steps: string[] = [];
  await login(page, 'internal', { otpProvider: fromMock, log: (m) => steps.push(m) });
  expect(steps).toEqual(['email entered', 'email + password entered', `verification code requested for ${EMAIL}`, 'code entered', 'email verified – continuing', 'signed in – dashboard is open']);
  expect(fs.existsSync(authFile('internal'))).toBe(true);
  const saved = JSON.parse(fs.readFileSync(sessionFile('internal'), 'utf8'));
  expect(Object.keys(saved.items)).toContain('msal.token');
  expect(mock.codesSent()).toBe(1);
});

test('a saved session opens the dashboard without signing in again (sessionStorage restored)', async ({ browser }) => {
  const context = await browser.newContext({ storageState: authFile('internal') });
  await restoreSessionStorage(context, 'internal');
  const page = await context.newPage();
  const hub = new RebateHubPage(page);
  await hub.open();
  expect(page.url()).toContain(mock.appOrigin);
  expect(mock.codesSent()).toBe(1); // no new code

  // filters: custom dropdowns (Master client, Rebate ID) and native selects (month, quarters)
  await hub.applyFilters({ masterClient: 'CENTRAL STATES H&W FU', rebateIds: 'ALL', asOfMonth: 'Nov 2026', fromQuarter: 'Q1 2026', toQuarter: 'Q3 2026' });
  await expect(page.locator('#mc')).toHaveText('CENTRAL STATES H&W FU');
  await expect(page.locator('#rid')).toHaveText('All rebate IDs (6)');
  await expect(page.locator('#to')).toHaveValue('Q3 2026');

  // screenshot-based card locators read the right numbers
  const read = async (k: string) => parseDisplayValue(await hub.readText(k)).value;
  expect(await read('cards.totalInvoiced.value')).toBeCloseTo(333e6, -5);
  expect(await read('cards.totalInvoiced.rebateIds')).toBe(6);
  expect(await read('cards.totalInvoiced.netAdjustments')).toBeCloseTo(-5.22e6, -3);
  expect(await read('cards.totalRebateGuarantee.value')).toBeCloseTo(332e6, -5);
  expect(await read('cards.totalRebateGuarantee.guaranteeCollectionVariance')).toBeCloseTo(-107e6, -5);
  expect(await read('cards.collectedRebates.pctOfInvoiced')).toBeCloseTo(0.67, 3);
  expect(await read('cards.paidRebates.pctCollected')).toBeCloseTo(1.478, 3);
  expect(await read('cards.paidRebates.dueNotYetDistributed')).toBeCloseTo(746e3, -2);

  // table after its heading, and a chart's "View data" table
  const detail = await hub.readTable('invoicedDetail');
  expect(detail.find((r) => r['Quarter'] === 'Total')?.['Adjusted invoices']).toBe('$333,130,111.83');
  const vd = await hub.readViewData('invoicedTrend');
  expect(vd[0]['Total invoiced']).toBe('$108,104,829.22');
  await context.close();
});

test('a wrong code stops with the myPBM error message', async ({ page }) => {
  process.env.AUTH_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-'));
  await expect(login(page, 'internal', { otpProvider: { getOtp: async () => '000000' }, log: () => undefined }))
    .rejects.toThrow(/does not match our records/);
});
