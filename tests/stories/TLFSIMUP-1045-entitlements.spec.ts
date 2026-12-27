import { test } from '../../src/fixtures/test-fixtures';
import { testUsers } from '../../src/engine/scenarios';
import { requireLocators } from '../../src/pages/BasePage';
import { currentEnv } from '../../config/environments';
import { externalClients, mappedClientFor, mentions, clientName } from '../../src/utils/external-clients';
import { loadUiExpectations } from '../../src/utils/ui-expectations';
import { loadScenarios } from '../../src/engine/scenarios';

/**
 * TLFSIMUP-1045 / 1041 / 1059 – Entitlements: an external (client) user sees only
 * the master clients mapped to them (all of them, and no others) and their rebate IDs – on screen and in the data service
 * (GET /directline/r3/scope-options/rebate, TLFSIMUP-434).
 * Needs EXTERNAL_USERNAME and EXTERNAL_CLIENTS (the mapped clients, separated by ;) in .env.<env>.
 */
const S = 'TLFSIMUP-1045';
const ui = loadUiExpectations();
const SCOPE_CALL = /scope-options/i;

test.describe(`${S} · External user sees exactly the clients mapped to them – external user @story-${S} @security`, () => {
  test.use({ role: 'external' });
  test.skip(!testUsers().includes('external'), 'External user not selected for this run (TEST_USERS)');
  const mapped = externalClients();
  const list = mapped.join(', ');
  // clients from the scenarios that are NOT mapped to this user – they must never appear
  const others = [...new Set(loadScenarios().map((s) => s.filters.masterClient).filter((c): c is string => !!c && !mappedClientFor(c, mapped)).map(clientName))];
  test.skip(!mapped.length, 'Set EXTERNAL_CLIENTS in .env.<env> – the clients mapped to the external user (bash setup.sh asks)');

  test(`The Master client list and the data service offer exactly the user's mapped clients (AC1, AC2) @story-${S}`, async ({ hub, steps, checks, page }) => {
    requireLocators('shell.dashboardReady', 'filters.masterClient.trigger');
    const bodies: string[] = [];
    page.on('response', async (r) => { if (SCOPE_CALL.test(r.url())) bodies.push(await r.text().catch(() => '')); });

    await steps.run('Open the Rebates Hub as the external user', async () => { await hub.open(); });
    await steps.run(`The Master client list shows the ${mapped.length} mapped client${mapped.length > 1 ? 's' : ''} and no others`, async () => {
      const options = await hub.filterOptions('masterClient');
      const extra = options.filter((o) => !mappedClientFor(o, mapped));
      const missing = mapped.filter((c) => !options.some((o) => mappedClientFor(o, [c])));
      checks.assert(options.length > 0 && !extra.length, { kind: 'security', area: 'Entitlements', label: 'No client that is not mapped to the user', expected: `only ${list}`, actual: options.join(' | ') || 'no options',
        note: extra.length ? `Not mapped: ${extra.join(', ')}` : undefined });
      checks.assert(!missing.length, { kind: 'security', area: 'Entitlements', label: 'Every mapped client is offered', expected: list, actual: options.join(' | ') || 'no options',
        note: missing.length ? `Missing: ${missing.join(', ')}` : undefined });
    }, { criteria: [`${S} AC1`], continueOnFailure: true });
    await steps.run('The data service (scope-options) returns the mapped clients only', async () => {
      if (!bodies.length) { checks.record({ kind: 'security', area: 'Entitlements', label: 'scope-options response', status: 'not-run', note: `No request matched ${SCOPE_CALL} while the dashboard loaded` }); return; }
      const all = bodies.join(' ');
      for (const c of mapped) checks.assert(mentions(all, c), { kind: 'security', area: 'Entitlements', label: `Service returns ${c}`, expected: 'present', actual: mentions(all, c) ? 'present' : 'missing' });
      for (const o of others) {
        const leaked = mentions(all, o);
        checks.assert(!leaked, { kind: 'security', area: 'Entitlements', label: `Service does not return ${o}`, expected: 'absent', actual: leaked ? 'PRESENT' : 'absent' });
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
