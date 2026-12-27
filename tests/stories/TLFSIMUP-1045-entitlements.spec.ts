import { test } from '../../src/fixtures/test-fixtures';
import { testUsers } from '../../src/engine/scenarios';
import { requireLocators } from '../../src/pages/BasePage';
import { currentEnv } from '../../config/environments';
import { envOptional } from '../../src/utils/env';
import { loadUiExpectations } from '../../src/utils/ui-expectations';
import { loadScenarios } from '../../src/engine/scenarios';

/**
 * TLFSIMUP-1045 / 1041 / 1059 – Entitlements: an external (client) user sees only
 * their own master client(s) and rebate IDs – on screen and in the data service
 * (GET /directline/r3/scope-options/rebate, TLFSIMUP-434).
 * Needs EXTERNAL_USERNAME / EXTERNAL_PASSWORD and EXTERNAL_ALLOWED_CLIENT in .env.<env>.
 */
const S = 'TLFSIMUP-1045';
const ui = loadUiExpectations();
const SCOPE_CALL = /scope-options/i;

test.describe(`${S} · External user sees only their own clients – external user @story-${S} @security`, () => {
  test.use({ role: 'external' });
  test.skip(!testUsers().includes('external'), 'External user not selected for this run (TEST_USERS)');
  const allowed = (envOptional('EXTERNAL_ALLOWED_CLIENT') || '').replace(/\s*\(.*$/, '');
  const others = [...new Set(loadScenarios().map((s) => s.filters.masterClient).filter((c): c is string => !!c && !c.toLowerCase().includes(allowed.toLowerCase())))];
  test.skip(!allowed, 'Set EXTERNAL_ALLOWED_CLIENT in .env.<env> (bash setup.sh asks for the external user)');

  test(`The Master client list and the data service offer only the user's client (AC1, AC2) @story-${S}`, async ({ hub, steps, checks, page }) => {
    requireLocators('shell.dashboardReady', 'filters.masterClient.trigger');
    const bodies: string[] = [];
    page.on('response', async (r) => { if (SCOPE_CALL.test(r.url())) bodies.push(await r.text().catch(() => '')); });

    await steps.run('Open the Rebates Hub as the external user', async () => { await hub.open(); });
    await steps.run(`The Master client list contains only ${allowed}`, async () => {
      const options = await hub.filterOptions('masterClient');
      const foreign = options.filter((o) => !o.toLowerCase().includes(allowed.toLowerCase()));
      checks.assert(options.length > 0 && !foreign.length, { kind: 'security', area: 'Entitlements', label: 'Master client options', expected: `only ${allowed}`, actual: options.join(' | ') || 'no options',
        note: foreign.length ? `Not entitled: ${foreign.join(', ')}` : undefined });
    }, { criteria: [`${S} AC1`], continueOnFailure: true });
    await steps.run('The data service (scope-options) returns only the user\'s client', async () => {
      if (!bodies.length) { checks.record({ kind: 'security', area: 'Entitlements', label: 'scope-options response', status: 'not-run', note: `No request matched ${SCOPE_CALL} while the dashboard loaded` }); return; }
      const all = bodies.join(' ');
      checks.assert(all.toLowerCase().includes(allowed.toLowerCase()), { kind: 'security', area: 'Entitlements', label: 'Service returns the user\'s client', expected: allowed, actual: all.toLowerCase().includes(allowed.toLowerCase()) ? 'present' : 'missing' });
      for (const o of others) {
        const name = o.replace(/\s*\(.*$/, '');
        const leaked = all.toLowerCase().includes(name.toLowerCase());
        checks.assert(!leaked, { kind: 'security', area: 'Entitlements', label: `Service does not return ${name}`, expected: 'absent', actual: leaked ? 'PRESENT' : 'absent' });
      }
    }, { criteria: [`${S} AC2`], continueOnFailure: true });
  });

  test(`The external user cannot open internal-only pages by URL (AC3) @story-${S}`, async ({ steps, checks, page }) => {
    const env = currentEnv();
    for (const p of ui.externalForbiddenPaths) {
      await steps.run(`Open ${p} directly – access is refused`, async () => {
        await page.goto(env.baseUrl + p);
        await page.waitForLoadState('networkidle').catch(() => undefined);
        const url = page.url();
        const target = p.replace(/^\//, '').split('#').pop() || p;
        const stillThere = url.includes(target) && !url.includes('rebate-dashboard');
        const denied = await page.getByText(/access denied|not authori[sz]ed|permission|forbidden|not available/i).first().isVisible().catch(() => false);
        checks.assert(!stillThere || denied, { kind: 'security', area: 'Entitlements', label: `Blocked: ${p}`, expected: 'refused or redirected', actual: denied ? 'access denied message' : url });
      }, { criteria: [`${S} AC3`], continueOnFailure: true });
    }
  });
});
