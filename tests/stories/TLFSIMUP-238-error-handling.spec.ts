import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { storyScenario, testUsers } from '../../src/engine/story-context';
import { describeFilters } from '../../src/utils/describe';

/**
 * TLFSIMUP-238 – Technical error handling. The dashboard's data calls
 * (TLFSIMUP-434: POST /directline/r3/query and /query/stream) are made to fail;
 * the user must see a clear message and be able to carry on.
 */
const S = 'TLFSIMUP-238';
const DATA_CALL = /\/directline\/r3\/query(\/stream)?\b|\/api\/v1\/query\b/i;

for (const user of testUsers()) {
  const scenario = storyScenario(user);
  test.describe(`${S} · Error handling when data cannot be loaded – ${user} user @story-${S} @${user}`, () => {
    test.use({ role: user });
    test.skip(!scenario, `No ${user} scenario runs in this environment (config/scenarios.yaml)`);

    test(`A failed data request shows a clear message and the dashboard recovers (AC1, AC2) @story-${S}`, async ({ hub, steps, checks, page }) => {
      test.setTimeout(10 * 60_000);
      requireLocators('shell.dashboardReady');
      let blocked = 0;
      await steps.run('Open the Rebates Hub', async () => { await hub.open(); });
      await steps.run(`Make the data requests fail, then select ${describeFilters(scenario!.filters)} and click Apply`, async () => {
        await page.route(DATA_CALL, (route) => { blocked++; return route.abort('failed'); });
        await hub.applyFilters(scenario!.filters, false);
        await hub.loc('filters.apply').first().click();
      });
      await steps.run('A clear error message is shown – not a blank or broken page', async () => {
        if (!blocked) { checks.record({ kind: 'functional', area: 'Errors', label: 'Error message on failed data', status: 'not-run', note: `No request matched ${DATA_CALL} – update DATA_CALL in this test to the dashboard's data address` }); return; }
        const msg = hub.errorMessage();
        const shown = await msg.waitFor({ state: 'visible', timeout: 90_000 }).then(() => true).catch(() => false);
        checks.assert(shown, { kind: 'functional', area: 'Errors', label: 'Error message shown', expected: 'a clear message', actual: shown ? (await msg.innerText()).slice(0, 140) : 'no message' });
        const filtersVisible = await hub.loc('filters.apply').first().isVisible().catch(() => false);
        checks.assert(filtersVisible, { kind: 'functional', area: 'Errors', label: 'Page still usable (filters shown)', expected: 'visible', actual: filtersVisible ? 'visible' : 'blank page' });
      }, { criteria: [`${S} AC1`], continueOnFailure: true });
      await steps.run('Let the requests through and click Apply again – the data loads and the selections are kept', async () => {
        await page.unroute(DATA_CALL);
        const sel = { from: await hub.filterText('fromQuarter'), to: await hub.filterText('toQuarter') };
        await hub.applyFilters({});
        const tile = await hub.tile('totalInvoiced').isVisible().catch(() => false);
        checks.assert(tile, { kind: 'functional', area: 'Errors', label: 'Dashboard loads after the failure', expected: 'KPI tiles shown', actual: tile ? 'shown' : 'not shown' });
        checks.assert(sel.from === scenario!.filters.fromQuarter && sel.to === scenario!.filters.toQuarter, { kind: 'functional', area: 'Errors', label: 'Selections kept', expected: `${scenario!.filters.fromQuarter} – ${scenario!.filters.toQuarter}`, actual: `${sel.from} – ${sel.to}` });
      }, { criteria: [`${S} AC2`] });
    });
  });
}
