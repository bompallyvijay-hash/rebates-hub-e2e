import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { TabName } from '../../src/pages/RebateHubPage';
import { dataAsOfRegex, loadUiExpectations } from '../../src/utils/ui-expectations';
import { formatAsOf, parseAsOf } from '../../src/engine/as-of';
import { openAndSelect, storyScenario, testUsers } from '../../src/engine/story-context';
import { quarterIndex, normalizeQuarter } from '../../src/engine/formula-engine';

/**
 * TLFSIMUP-222 – "Data as of" indicator and 17 quarters of history.
 * TLFSIMUP-223 – Main KPIs use the selected month.
 */
const ui = loadUiExpectations();
const S = 'TLFSIMUP-222';
const TAB_KEYS: TabName[] = ['overview', 'invoiced', 'rebateGuarantee', 'collected', 'paid'];

for (const user of testUsers()) {
  const scenario = storyScenario(user);
  test.describe(`${S} · "Data as of" indicator and history – ${user} user @story-${S} @story-TLFSIMUP-223 @${user}`, () => {
    test.use({ role: user });
    test.skip(!scenario, `No ${user} scenario runs in this environment (config/scenarios.yaml)`);

    test(`"Data as of" shows the selected month on every tab and in drill-downs (AC6, AC7) @story-${S}`, async ({ hub, steps, checks }) => {
      requireLocators('shell.dashboardReady', 'shell.dataAsOf');
      await openAndSelect(hub, steps, scenario!);
      const month = parseAsOf(scenario!.filters.asOfMonth);
      test.skip(!month, 'The scenario has no as-of month');
      const re = dataAsOfRegex(ui.dataAsOf.pattern, month!);

      for (const tab of TAB_KEYS) {
        await steps.run(`On the ${ui.tabs[TAB_KEYS.indexOf(tab)]} tab, "Data as of" shows ${formatAsOf(month!)}`, async () => {
          await hub.selectTab(tab);
          const text = await hub.dataAsOfText().catch(() => '');
          checks.assert(re.test(text), { kind: 'functional', area: 'Data as of', label: '"Data as of" indicator', rowLabel: `${tab} tab`, expected: ui.dataAsOf.pattern.replace('{month}', formatAsOf(month!)), actual: text || 'not shown' });
          if (ui.dataAsOf.requireLastRefreshed) {
            const lr = await hub.page.getByText(new RegExp(ui.dataAsOf.lastRefreshedPattern)).first().isVisible().catch(() => false);
            checks.assert(lr, { kind: 'functional', area: 'Data as of', label: '"Last refreshed" date shown', rowLabel: `${tab} tab`, expected: 'Last refreshed: Mon DD, YYYY', actual: lr ? 'shown' : 'not shown' });
          }
        }, { criteria: [`${S} AC6`, `${S} AC7`], tab, continueOnFailure: true });
      }

      await steps.run('In a drill-down (Invoiced trend, first quarter), "Data as of" still shows the same month', async () => {
        await hub.selectTab('invoiced');
        await hub.drillIntoBar('invoicedTrend', 0);
        const text = await hub.dataAsOfText().catch(() => '');
        checks.assert(re.test(text), { kind: 'functional', area: 'Data as of', label: '"Data as of" in the drill-down', expected: formatAsOf(month!), actual: text || 'not shown' });
        await hub.drillBack();
      }, { criteria: [`${S} AC6`, `${S} AC7`], continueOnFailure: true });
    });

    test(`Only complete months are offered and the history is ${ui.historyQuarters} quarters (AC4, AC5) @story-${S}`, async ({ hub, steps, checks }) => {
      requireLocators('shell.dashboardReady', 'filters.asOfMonth.trigger', 'filters.fromQuarter.trigger');
      await steps.run('Open the Rebates Hub', async () => { await hub.open(); });

      let latest: { year: number; month: number } | null = null;
      await steps.run('The As-of month list has no current or future month', async () => {
        const months = (await hub.filterOptions('asOfMonth')).map(parseAsOf).filter(Boolean) as { year: number; month: number }[];
        const now = new Date();
        const thisMonth = now.getFullYear() * 12 + now.getMonth() + 1;
        latest = months.sort((a, b) => (b.year * 12 + b.month) - (a.year * 12 + a.month))[0] ?? null;
        const bad = months.filter((m) => m.year * 12 + m.month >= thisMonth);
        checks.assert(months.length > 0 && !bad.length, { kind: 'functional', area: 'Data as of', label: 'Only complete months offered', expected: `latest before ${formatAsOf({ year: now.getFullYear(), month: now.getMonth() + 1 })}`,
          actual: months.length ? `latest ${formatAsOf(latest!)}${bad.length ? `; not complete: ${bad.map(formatAsOf).join(', ')}` : ''}` : 'no months found' });
      }, { criteria: [`${S} AC5`], continueOnFailure: true });

      await steps.run(`The quarter lists hold ${ui.historyQuarters} consecutive quarters ending with the latest month's quarter`, async () => {
        for (const f of ['fromQuarter', 'toQuarter'] as const) {
          const qs = (await hub.filterOptions(f)).map((q) => { try { return normalizeQuarter(q); } catch { return ''; } }).filter(Boolean);
          const idx = [...new Set(qs)].map(quarterIndex).sort((a, b) => a - b);
          const consecutive = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
          checks.assert(idx.length === ui.historyQuarters, { kind: 'functional', area: 'History', label: `${f === 'fromQuarter' ? 'From' : 'To'} list: number of quarters`, expected: ui.historyQuarters, actual: idx.length });
          checks.assert(consecutive, { kind: 'functional', area: 'History', label: `${f === 'fromQuarter' ? 'From' : 'To'} list: no gaps`, expected: 'consecutive', actual: consecutive ? 'consecutive' : 'gaps' });
          if (latest) {
            const want = latest.year * 4 + Math.ceil(latest.month / 3) - 1;
            const last = idx[idx.length - 1];
            checks.assert(last === want, { kind: 'functional', area: 'History', label: `${f === 'fromQuarter' ? 'From' : 'To'} list: newest quarter`, expected: `quarter of ${formatAsOf(latest)}`, actual: qs.sort().slice(-1)[0] ?? 'none' });
          }
        }
      }, { criteria: [`${S} AC4`], continueOnFailure: true });
    });

    test(`Changing the As-of month updates the KPIs and the indicator (TLFSIMUP-223) @story-TLFSIMUP-223`, async ({ hub, steps, checks }) => {
      requireLocators('shell.dashboardReady', 'shell.dataAsOf', 'filters.asOfMonth.trigger', 'cards.totalInvoiced.value');
      await openAndSelect(hub, steps, scenario!);
      const before = await hub.readText('cards.totalInvoiced.value').catch(() => '');
      const months = (await hub.filterOptions('asOfMonth')).map((m) => ({ text: m, ym: parseAsOf(m) })).filter((m) => m.ym);
      const current = parseAsOf(scenario!.filters.asOfMonth);
      const other = months.find((m) => current && (m.ym!.year * 12 + m.ym!.month) === (current.year * 12 + current.month - 1));
      test.skip(!other, 'The previous month is not in the As-of list');
      await steps.run(`Select As-of month ${other!.text} and click Apply`, async () => {
        await hub.applyFilters({ asOfMonth: other!.text.replace(/\s*\(.*$/, '') });
      });
      await steps.run(`"Data as of" now shows ${formatAsOf(other!.ym!)}`, async () => {
        const text = await hub.dataAsOfText();
        checks.assert(dataAsOfRegex(ui.dataAsOf.pattern, other!.ym!).test(text), { kind: 'functional', area: 'Data as of', label: '"Data as of" follows the As-of month', expected: formatAsOf(other!.ym!), actual: text });
      }, { criteria: ['TLFSIMUP-223 AC1'], continueOnFailure: true });
      steps.info('Total invoiced before and after the change', `${formatAsOf(current!)}: ${before} → ${formatAsOf(other!.ym!)}: ${await hub.readText('cards.totalInvoiced.value').catch(() => '?')} (the totals may legitimately be equal if nothing changed between the months)`, ['TLFSIMUP-223 AC1']);
    });
  });
}
