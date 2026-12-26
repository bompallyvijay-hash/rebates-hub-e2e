import { test } from '../../src/fixtures/test-fixtures';
import { isConfigured, requireLocators } from '../../src/pages/BasePage';
import { scenariosForCurrentEnv } from '../../src/engine/scenarios';
import { TabName } from '../../src/pages/RebateHubPage';
import { loadUiExpectations } from '../../src/utils/ui-expectations';
import { compareValues } from '../../src/utils/comparator';
import { parseDisplayValue } from '../../src/utils/value-parser';

const scenario = scenariosForCurrentEnv('internal')[0];
const ui = loadUiExpectations();
const TABS: TabName[] = ['overview', 'invoiced', 'rebateGuarantee', 'collected', 'paid'];
const CARD_KEYS = ['cards.totalInvoiced.value', 'cards.totalRebateGuarantee.value', 'cards.collectedRebates.value', 'cards.paidRebates.value'];

test.describe('Tabs, charts and drill-down @functional', () => {
  test.skip(!scenario, 'No internal scenario configured for this environment');

  test('Every tab loads and the summary cards are identical on all tabs @smoke', async ({ hub, checks }) => {
    requireLocators('shell.dashboardReady', ...CARD_KEYS);
    await hub.open();
    await hub.applyFilters(scenario.filters);
    const baseline = await Promise.all(CARD_KEYS.map((k) => hub.readText(k)));
    for (const tab of TABS) {
      await hub.selectTab(tab);
      const now = await Promise.all(CARD_KEYS.map((k) => hub.readText(k)));
      CARD_KEYS.forEach((k, i) => checks.assert(now[i] === baseline[i], {
        kind: 'functional', area: 'Navigation', label: `${k.split('.')[1]} card unchanged on ${tab} tab`, expected: baseline[i], actualDisplay: now[i],
      }));
    }
  });

  test('Charts render with the agreed title and legend, without overlapping labels', async ({ hub, checks }) => {
    requireLocators('shell.dashboardReady');
    await hub.open();
    await hub.applyFilters(scenario.filters);
    const order: TabName[] = TABS;
    const charts = Object.entries(ui.charts).sort((a, b) => order.indexOf(a[1].tab) - order.indexOf(b[1].tab));
    for (const [key, spec] of charts) {
      if (!isConfigured(`charts.${key}.root`)) {
        checks.record({ kind: 'functional', area: 'Charts', label: `${spec.title} is displayed`, status: 'not-run', note: `Locator charts.${key}.root not configured` });
        continue;
      }
      const chart = hub.chart(key);
      await hub.selectTab(spec.tab);
      const visible = await chart.isVisible();
      checks.assert(visible, { kind: 'functional', area: 'Charts', label: `${spec.title} is displayed` });
      if (!visible) continue;
      const text = await chart.root.innerText();
      checks.assert(text.includes(spec.title), { kind: 'functional', area: 'Charts', label: `${spec.title} – title text`, expected: spec.title });
      for (const item of spec.legend || []) {
        checks.assert(text.toLowerCase().includes(item.toLowerCase()), {
          kind: 'functional', area: 'Charts', label: `${spec.title} – legend shows "${item}"`, expected: item,
        });
      }
      if (isConfigured('chartParts.dataLabel')) {
        const overlap = await chart.labelsOverlap();
        checks.assert(!overlap, { kind: 'functional', area: 'Charts', label: `${spec.title} – data labels do not overlap` });
      }
    }
  });

  test('Drill-down opens, its totals add up, and Back keeps the filters', async ({ hub, checks }) => {
    requireLocators('shell.dashboardReady', 'charts.distributionsByQuarter.root', 'chartParts.bars', 'drill.title', 'drill.back',
      'drill.amountDue', 'drill.earlierPayments', 'drill.thisPayment', 'drill.undistributed', 'filters.fromQuarter.trigger');
    await hub.open();
    await hub.applyFilters(scenario.filters);
    await hub.selectTab('paid');
    const fromBefore = await hub.filterText('fromQuarter');
    await hub.drillIntoBar('distributionsByQuarter', 0);

    const v = async (k: string) => parseDisplayValue(await hub.readText(`drill.${k}`)).value ?? NaN;
    const due = await v('amountDue'), earlier = await v('earlierPayments'), now = await v('thisPayment'), und = await v('undistributed');
    const cmp = compareValues(due - earlier - now, String(und), 0.01);
    checks.record({
      kind: 'data', area: 'Drill-down', label: 'Amount due − Earlier payments − This payment = Undistributed',
      formula: `${due} − ${earlier} − ${now}`, expected: due - earlier - now, actual: und, difference: cmp.difference, format: 'currency', status: cmp.status,
    });

    await hub.drillBack();
    const fromAfter = await hub.filterText('fromQuarter');
    checks.assert(fromAfter === fromBefore, { kind: 'functional', area: 'Drill-down', label: 'Back returns with the same filters', expected: fromBefore, actualDisplay: fromAfter });
  });

  test('Give feedback opens', async ({ hub, checks, page }) => {
    requireLocators('shell.dashboardReady', 'shell.giveFeedback');
    await hub.open();
    const pages = page.context().pages().length;
    await page.locator(hub.selector('shell.giveFeedback')).first().click();
    await page.waitForTimeout(1500);
    const opened = page.context().pages().length > pages || (await page.locator('[role="dialog"]').count()) > 0;
    checks.assert(opened, { kind: 'functional', area: 'Navigation', label: 'Give feedback opens a form or new window' });
  });
});
