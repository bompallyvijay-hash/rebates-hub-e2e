import { test, expect } from '@playwright/test';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { startMockMyPbm, MockMyPbm } from './helpers/mock-mypbm';
import { authFile, login, restoreSessionStorage, sessionFile } from '../../src/auth/login';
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

test('signs in through Email → Password → Get Code → Verify Code → Continue and saves the session', async ({ page }) => {
  const steps: string[] = [];
  await login(page, 'internal', { otpProvider: fromMock, log: (m) => steps.push(m) });
  expect(steps).toEqual(['email entered', 'email + password entered', `verification code requested – it is emailed to ${EMAIL}`, 'code entered', 'email verified – continuing', 'signed in – dashboard is open']);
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
  await expect(page.locator('#mc')).toHaveValue('CENTRAL STATES H&W FU (1008822)');   // option text has the client number added
  await expect(page.locator('#rid')).toHaveValue('All rebate IDs (3)');                // Select All keeps everything selected
  await expect(page.locator('#asof')).toHaveValue('Nov 2026');
  await expect(page.locator('#from')).toHaveValue('Q1 2026');
  await expect(page.locator('#to')).toHaveValue('Q3 2026');
  expect(await hub.filterText('toQuarter')).toBe('Q3 2026');

  // picking some rebate IDs: Clear All, then tick each one – by its NAME (the list does not show numbers, like CTE)
  const rebateNames = { '131054': 'CENTRAL STATES HEALTH FUND //ACSF', '132681': 'CENTRAL STATES HEALTH FUND //ACSF, TERM' };
  await hub.applyFilters({ rebateIds: ['131054'], rebateNames }, false);
  expect(await page.evaluate(() => (window as unknown as { __state(): { selected: string[] } }).__state().selected)).toEqual(['131054']);   // not "…//ACSF, TERM"
  await hub.applyFilters({ rebateIds: ['131054', '132681'], rebateNames }, false);
  expect(await page.evaluate(() => (window as unknown as { __state(): { selected: string[] } }).__state().selected)).toEqual(['132681', '131054']);
  await expect(hub.applyFilters({ rebateIds: ['999999'], rebateNames }, false)).rejects.toThrow(/not in the Rebate ID list/);
  await page.keyboard.press('Escape');
  await hub.applyFilters({ rebateIds: 'ALL' });
  await expect(page.locator('#rid')).toHaveValue('All rebate IDs (3)');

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

  // table after its heading, and a chart's "View data" table (both on the Invoiced tab)
  await hub.selectTab('invoiced');
  const detail = await hub.readTable('invoicedDetail');
  expect(detail.find((r) => r['Quarter'] === 'Total')?.['Adjusted invoices']).toBe('$333,130,111.83');
  const vd = await hub.readViewData('invoicedTrend');
  expect(vd[0]['Total invoiced']).toBe('$108,104,829.22');

  // canvas drill-down (2nd bar → 2026Q2) and Close
  await hub.drillIntoBar('invoicedTrend', 1);
  await expect(page.locator('#drillTitle')).toHaveText('2026Q2 Invoiced');
  await hub.drillBack();
  await expect(page.locator('#drill')).toBeHidden();
  await expect(page.locator(hub.selector('cards.collectedRebates.root'))).toBeVisible();
  await context.close();
});

test('a sign-in page it does not recognise is described (buttons, fields, screenshot) instead of a silent wait', async ({ page }) => {
  process.env.AUTH_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-'));
  const saved = process.env.BASE_URL;
  process.env.LOGIN_TIMEOUT_SECONDS = '20';
  process.env.BASE_URL = mock.appOrigin;
  const msgs: string[] = [];
  // start on an unknown page by pointing the login URL at it
  await page.goto(mock.b2cOrigin + '/b2c/unknown');
  const orig = page.goto.bind(page);
  page.goto = (async () => null) as typeof page.goto; // stay on the unknown page
  await expect(login(page, 'internal', { otpProvider: fromMock, log: (m) => msgs.push(m) })).rejects.toThrow(/did not reach/);
  page.goto = orig;
  process.env.BASE_URL = saved;
  process.env.LOGIN_TIMEOUT_SECONDS = '60';
  const report = msgs.find((m) => m.includes('not recognised'))!;
  expect(report).toContain('"Next step" #pick');
  expect(report).toContain('"Account number" type=text #x');
  expect(report).toMatch(/screenshot: .*signin-unrecognised/);
});

test('still signs in when the Sign In button cannot be recognised (types the email and presses Enter)', async ({ page }) => {
  process.env.AUTH_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-'));
  await page.goto(mock.appOrigin + '/tuf-client-reporting-ui/');
  await page.evaluate(() => { localStorage.setItem('btn', 'icon'); sessionStorage.clear(); });
  const steps: string[] = [];
  await login(page, 'internal', { otpProvider: fromMock, log: (m) => steps.push(m) });
  expect(steps).toContain('email + password entered');
  expect(steps[steps.length - 1]).toBe('signed in – dashboard is open');
  await page.evaluate(() => localStorage.removeItem('btn'));
});

test('waits while the person types the emailed code into the browser, then continues', async ({ page }) => {
  process.env.AUTH_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-'));
  const steps: string[] = [];
  const signIn = login(page, 'internal', { log: (m) => steps.push(m) });      // real behaviour: the person types the code
  // the "person": waits for the code box, types the emailed code, clicks Verify code
  const box = page.getByRole('textbox', { name: /verification code/i });
  await box.waitFor({ state: 'visible', timeout: 30_000 });
  await page.waitForTimeout(2500);
  await box.fill(mock.lastCode()!);
  await page.getByRole('button', { name: /verify code/i }).click();
  await signIn;
  expect(steps.some((m) => m.includes('TYPE THE 6-DIGIT CODE'))).toBe(true);
  expect(steps).toContain('code accepted');
  expect(steps[steps.length - 1]).toBe('signed in – dashboard is open');
});

test('a wrong code stops with the myPBM error message', async ({ page }) => {
  process.env.AUTH_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'auth-'));
  await expect(login(page, 'internal', { otpProvider: { getOtp: async () => '000000' }, log: () => undefined }))
    .rejects.toThrow(/does not match our records/);
});
