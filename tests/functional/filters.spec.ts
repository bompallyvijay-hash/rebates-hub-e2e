import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { scenariosForCurrentEnv, testUsers } from '../../src/engine/scenarios';
import { loadUiExpectations } from '../../src/utils/ui-expectations';

const scenario = scenariosForCurrentEnv('internal')[0];
const ui = loadUiExpectations();
const CARD_KEYS = ['cards.totalInvoiced.value', 'cards.totalRebateGuarantee.value', 'cards.collectedRebates.value', 'cards.paidRebates.value'];

test.describe('Filters @functional', () => {
  test.skip(!testUsers().includes('internal'), 'Internal user not selected for this run (Run as)');
  test.skip(!scenario, 'No internal scenario configured for this environment in config/scenarios.yaml');

  test('Dashboard loads with all four summary cards populated @smoke', async ({ hub, checks }) => {
    requireLocators('shell.dashboardReady', ...CARD_KEYS);
    await hub.open();
    for (const key of CARD_KEYS) {
      const text = await hub.readText(key);
      checks.assert(text.length > 0 && !/nan|undefined|error/i.test(text), {
        kind: 'functional', area: 'Summary cards', label: `${key.split('.')[1]} card shows a value`, actualDisplay: text,
      });
    }
  });

  test('Values change only after Apply is clicked', async ({ hub, checks }) => {
    requireLocators('shell.dashboardReady', 'filters.fromQuarter.trigger', 'filters.fromQuarter.option', CARD_KEYS[0]);
    await hub.open();
    await hub.applyFilters(scenario.filters);
    const before = await hub.readText(CARD_KEYS[0]);
    await hub.applyFilters({ fromQuarter: scenario.filters.toQuarter }, false);
    const notApplied = await hub.readText(CARD_KEYS[0]);
    checks.assert(before === notApplied, {
      kind: 'functional', area: 'Filters', label: 'Changing a filter without Apply leaves the data unchanged',
      expected: before, actualDisplay: notApplied,
    });
    await hub.applyFilters({}, true);
    const after = await hub.readText(CARD_KEYS[0]);
    checks.assert(after !== before, {
      kind: 'functional', area: 'Filters', label: 'Apply refreshes the data for the new selection',
      expected: `≠ ${before}`, actualDisplay: after, note: 'If the two periods happen to have equal totals, pick another period',
    });
  });

  test('Clear resets every filter to its default', async ({ hub, checks }) => {
    requireLocators('shell.dashboardReady', 'filters.masterClient.trigger', 'filters.fromQuarter.trigger', 'filters.toQuarter.trigger', 'filters.asOfMonth.trigger');
    await hub.open();
    const defaults = {
      from: await hub.filterText('fromQuarter'), to: await hub.filterText('toQuarter'), asOf: await hub.filterText('asOfMonth'),
    };
    await hub.applyFilters(scenario.filters);
    await hub.clear();
    const now = { from: await hub.filterText('fromQuarter'), to: await hub.filterText('toQuarter'), asOf: await hub.filterText('asOfMonth') };
    for (const k of Object.keys(defaults) as (keyof typeof defaults)[]) {
      checks.assert(defaults[k] === now[k], { kind: 'functional', area: 'Filters', label: `Clear resets ${k}`, expected: defaults[k], actualDisplay: now[k] });
    }
  });

  test('From quarter later than To quarter is blocked or flagged', async ({ hub, checks, page }) => {
    requireLocators('shell.dashboardReady', 'filters.fromQuarter.trigger', 'filters.toQuarter.trigger', 'filters.validationMessage');
    await hub.open();
    await hub.applyFilters({ fromQuarter: scenario.filters.toQuarter, toQuarter: scenario.filters.fromQuarter }, false);
    const apply = page.locator(hub.selector('filters.apply')).first();
    const blocked = (await apply.isDisabled()) || (await page.locator(hub.selector('filters.validationMessage')).first().isVisible());
    checks.assert(blocked, { kind: 'functional', area: 'Filters', label: 'Invalid range: Apply disabled or validation message shown' });
  });

  test('"Data as of" label follows the As-of month filter', async ({ hub, checks }) => {
    requireLocators('shell.dashboardReady', 'filters.asOfMonth.trigger', 'filters.asOfMonth.option');
    await hub.open();
    await hub.applyFilters(scenario.filters);
    const label = await hub.dataAsOfText();
    checks.assert(label.includes(scenario.filters.asOfMonth || ''), {
      kind: 'functional', area: 'Filters', label: '"Data as of" label matches As-of month', expected: scenario.filters.asOfMonth, actualDisplay: label,
    });
  });

  test('Charts show only the selected quarters', async ({ hub, checks }) => {
    requireLocators('shell.dashboardReady', 'charts.invoicedTrend.root');
    await hub.open();
    await hub.applyFilters(scenario.filters);
    await hub.selectTab('invoiced');
    const rows = await hub.readViewData('invoicedTrend');
    const shown = rows.map((r) => Object.values(r)[0]);
    const from = scenario.source.fromQuarter, to = scenario.source.toQuarter;
    const outside = shown.filter((q) => q.replace(/\s/g, '') < from || q.replace(/\s/g, '') > to);
    checks.assert(outside.length === 0, {
      kind: 'functional', area: 'Filters', label: 'No quarter outside the selected range in Invoiced trend',
      expected: `${from}–${to}`, actualDisplay: shown.join(', '),
    });
  });

  test('Quarter with no data shows the designed empty state', async ({ hub, checks, page }) => {
    requireLocators('shell.dashboardReady', 'shell.emptyState', 'filters.fromQuarter.option');
    await hub.open();
    await hub.applyFilters(ui.emptyStateSelection);
    const empty = await page.locator(hub.selector('shell.emptyState')).first().isVisible();
    const body = await page.locator('body').innerText();
    checks.assert(empty, { kind: 'functional', area: 'Filters', label: 'Empty-state message shown for a period with no data' });
    checks.assert(!/NaN|undefined|Infinity|exception/i.test(body), { kind: 'functional', area: 'Filters', label: 'No NaN / undefined / raw errors on the page' });
  });
});
