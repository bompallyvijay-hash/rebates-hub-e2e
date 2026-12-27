import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { DataTable } from '../../src/pages/components/DataTable';
import { parseDisplayValue } from '../../src/utils/value-parser';
import { formatValue } from '../../src/utils/value-parser';
import { openAndSelect, storyScenario, testUsers } from '../../src/engine/story-context';

/**
 * TLFSIMUP-224 – Drill-downs: from a quarter of Total Invoiced to its rebate IDs.
 * AC4 (RAC type) is planned for later (UX pending).
 */
const S = 'TLFSIMUP-224';

for (const user of testUsers()) {
  const scenario = storyScenario(user);
  test.describe(`${S} · Drill-down from Total Invoiced to rebate IDs – ${user} user @story-${S} @${user}`, () => {
    test.use({ role: user });
    test.skip(!scenario, `No ${user} scenario runs in this environment (config/scenarios.yaml)`);

    test(`Clicking a quarter in "Invoiced trend" opens that quarter's rebate IDs, adding up to the bar (AC1–AC3) @story-${S}`, async ({ hub, steps, checks }) => {
      requireLocators('shell.dashboardReady', 'charts.invoicedTrend.root');
      await openAndSelect(hub, steps, scenario!);
      const before = { from: await hub.filterText('fromQuarter'), to: await hub.filterText('toQuarter'), mc: await hub.filterText('masterClient') };

      let quarter = '';
      let barValue: number | null = null;
      await steps.run('Open the Invoiced tab and read the "Invoiced trend" values (View data)', async () => {
        await hub.selectTab('invoiced');
        const rows = (await hub.readViewData('invoicedTrend')).filter((r) => !/^total$/i.test(Object.values(r)[0] ?? ''));
        if (!rows.length) throw new Error('"Invoiced trend" View data has no rows');
        const first = rows[0];
        quarter = Object.values(first)[0];
        barValue = parseDisplayValue(Object.values(first)[1] ?? '').value;
      });

      await steps.run(`Click the ${quarter || 'first'} bar – a drill-down for ${quarter || 'that quarter'} opens`, async () => {
        await hub.drillIntoBar('invoicedTrend', 0);
        const title = (await hub.loc('drill.title').first().innerText()).trim();
        checks.assert(title.includes(quarter), { kind: 'functional', area: 'Drill-down', label: 'Drill-down title names the quarter clicked', expected: quarter, actual: title });
      }, { criteria: [`${S} AC1`] });

      await steps.run('The drill-down lists rebate IDs and its total equals the bar', async () => {
        const panel = hub.drillPanel();
        const text = (await panel.innerText()).replace(/\s+/g, ' ');
        const ids = [...new Set(text.match(/\b\d{5,8}\b/g) || [])].filter((x) => !/^20\d{2}$/.test(x));
        checks.assert(ids.length > 0, { kind: 'functional', area: 'Drill-down', label: 'Rebate IDs listed', expected: 'at least one', actual: ids.length ? `${ids.length}: ${ids.slice(0, 6).join(', ')}${ids.length > 6 ? '…' : ''}` : 'none' });
        const table = panel.locator('table, [role="table"], [role="grid"]').first();
        if (!(await table.isVisible().catch(() => false)) || barValue === null) {
          checks.record({ kind: 'functional', area: 'Drill-down', label: 'Drill-down total equals the bar', status: 'not-run', note: 'No table in the drill-down to add up' });
          return;
        }
        const rows = await new DataTable(hub.page, table).read();
        // the bar is adjusted invoices: prefer the "Adjusted" / "Invoiced" column, else the first $ column
        const moneyCols = Object.keys(rows[0] || {}).filter((c) => rows.some((r) => /\$/.test(r[c] ?? '')));
        const money = moneyCols.find((c) => /^\s*adjusted\b/i.test(c)) || moneyCols.find((c) => /invoiced/i.test(c)) || moneyCols[0];
        const sum = rows.filter((r) => !/^total$/i.test(Object.values(r)[0] ?? '')).reduce((s, r) => s + (parseDisplayValue(r[money!] ?? '').value ?? 0), 0);
        const diff = Math.abs(sum - barValue);
        checks.record({ kind: 'functional', area: 'Drill-down', label: 'Drill-down total equals the bar', format: 'currency', expected: barValue, actual: sum, difference: sum - barValue,
          status: diff <= 1 ? 'passed' : 'failed', note: `Added up column "${money}" over ${rows.length} row(s); allowed difference ${formatValue(1, 'currency')}` });
      }, { criteria: [`${S} AC2`], continueOnFailure: true });

      await steps.run('Close the drill-down – the dashboard is back with the same selections', async () => {
        await hub.drillBack();
        const after = { from: await hub.filterText('fromQuarter'), to: await hub.filterText('toQuarter'), mc: await hub.filterText('masterClient') };
        for (const k of Object.keys(before) as (keyof typeof before)[]) {
          checks.assert(before[k] === after[k], { kind: 'functional', area: 'Drill-down', label: `Filter "${k}" unchanged`, expected: before[k], actual: after[k] });
        }
        const chart = await hub.loc('charts.invoicedTrend.root').first().isVisible().catch(() => false);
        checks.assert(chart, { kind: 'functional', area: 'Drill-down', label: 'Invoiced trend visible again', expected: 'visible', actual: chart ? 'visible' : 'not visible' });
      }, { criteria: [`${S} AC3`] });
    });
  });
}
