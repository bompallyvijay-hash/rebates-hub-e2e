import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators, selectorFor } from '../../src/pages/BasePage';
import { currentEnv } from '../../config/environments';
import { envOptional } from '../../src/utils/env';
import { loadUiExpectations } from '../../src/utils/ui-expectations';

const ui = loadUiExpectations();

/**
 * SECURITY – run as the external (client) user.
 * Needs EXTERNAL_USERNAME / EXTERNAL_PASSWORD and EXTERNAL_ALLOWED_CLIENT.
 * Optional: OTHER_CLIENT_ID + CLIENT_ID_PARAM for the API tampering test.
 */
test.describe('External user access @security', () => {
  test.use({ role: 'external' });

  test('External user sees only their own client in the Master client filter', async ({ hub, checks, page }) => {
    requireLocators('shell.dashboardReady', 'filters.masterClient.trigger');
    const allowed = envOptional('EXTERNAL_ALLOWED_CLIENT') || '';
    await hub.open();
    await page.locator(selectorFor('filters.masterClient.trigger')).first().click();
    const options = (await page.locator('[role="option"]').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    await page.keyboard.press('Escape');
    checks.assert(options.length <= 1 && (options.length === 0 || options[0].includes(allowed)), {
      kind: 'security', area: 'Client isolation', label: 'Only the authorised client is offered', expected: allowed, actualDisplay: options.join(' | '),
    });
  });

  test('External user cannot open other myInsights pages', async ({ page, checks }) => {
    const env = currentEnv();
    for (const p of ui.externalForbiddenPaths) {
      await page.goto(env.baseUrl + p);
      await page.waitForLoadState('networkidle').catch(() => undefined);
      const url = page.url();
      const stillThere = url.includes(p.replace(/^\//, '').split('#').pop() || p) && !url.includes('rebate-dashboard');
      checks.assert(!stillThere, { kind: 'security', area: 'Role-based access', label: `Blocked: ${p}`, actualDisplay: url });
    }
  });

  test('API refuses data for another client (parameter tampering)', async ({ hub, page, request, checks }) => {
    const other = envOptional('OTHER_CLIENT_ID');
    const param = envOptional('CLIENT_ID_PARAM');
    test.skip(!other || !param, 'Set OTHER_CLIENT_ID and CLIENT_ID_PARAM in .env to run this test');
    const calls: string[] = [];
    page.on('request', (r) => { if (r.url().includes(`${param}=`)) calls.push(r.url()); });
    await hub.open();
    test.skip(!calls.length, `No API call with "${param}=" seen while loading the dashboard`);
    const tampered = calls[0].replace(new RegExp(`${param}=[^&]*`), `${param}=${other}`);
    const cookies = await page.context().cookies();
    const res = await request.get(tampered, { headers: { cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') } });
    const body = await res.text();
    const refused = [401, 403, 404].includes(res.status()) || body.trim() === '' || body.trim() === '[]' || body.trim() === '{}';
    checks.assert(refused, { kind: 'security', area: 'API authorisation', label: 'Tampered client ID is refused', actualDisplay: `HTTP ${res.status()}` });
  });

  test('Logout ends the session', async ({ hub, page, checks }) => {
    requireLocators('shell.dashboardReady', 'login.userMenu', 'login.logout');
    await hub.open();
    await page.locator(selectorFor('login.userMenu')).first().click();
    await page.locator(selectorFor('login.logout')).first().click();
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.goto(currentEnv().baseUrl + currentEnv().dashboardPath);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const dashboardShown = await page.locator(selectorFor('shell.dashboardReady')).first().isVisible().catch(() => false);
    checks.assert(!dashboardShown, { kind: 'security', area: 'Session', label: 'Dashboard not reachable after logout', actualDisplay: page.url() });
  });
});

test.describe('Unauthenticated access @security', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('Dashboard URL without a session redirects to sign-in', async ({ page, checks }) => {
    await page.goto(currentEnv().baseUrl + currentEnv().dashboardPath);
    await page.waitForLoadState('networkidle').catch(() => undefined);
    const url = page.url();
    checks.assert(!url.includes('rebate-dashboard') || /login|signin|auth/i.test(url), {
      kind: 'security', area: 'Session', label: 'No dashboard without signing in', actualDisplay: url,
    });
  });
});
