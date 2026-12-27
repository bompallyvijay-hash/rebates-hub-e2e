import { test } from '../../src/fixtures/test-fixtures';
import { scenariosForCurrentEnv, testUsers } from '../../src/engine/scenarios';
import { ScenarioSource, loadScenarioSource } from '../../src/engine/scenario-source';
import { formatAsOf, parseAsOf, sameMonth } from '../../src/engine/as-of';
import { isConfigured, requireLocators } from '../../src/pages/BasePage';
import { ExpectedResult } from '../../src/engine/formula-engine';
import { recordSourceChecks, validateScope } from '../../src/engine/data-validator';
import { ValidationRecorder } from '../../src/engine/validation-recorder';
import { TabName } from '../../src/pages/RebateHubPage';
import { describeFilters } from '../../src/utils/describe';

/**
 * DASHBOARD VALUES vs THE RX NAVIGATOR EXPORT – tab by tab
 *
 * For every scenario in config/scenarios.yaml that runs in this environment:
 *   1. pick the Excel for the scenario's as-of month and prove it is that month
 *   2. check the Excel's own rows add up
 *   3. open the dashboard once, apply the filters, then check each tab:
 *      KPI tiles, Overview, Invoiced, Rebate Guarantee, Collected, Paid
 *
 * Choose tabs with TABS (default: all), e.g.  TABS=paid  or  TABS=tiles,collected
 * (bash run.sh → "Data checks – pick tabs" asks for them).
 */
const TABS: { key: string; label: string; criterion: string }[] = [
  { key: 'tiles', label: 'KPI tiles', criterion: 'TLFSIMUP-427-431 TILES' },
  { key: 'overview', label: 'Overview tab', criterion: 'TLFSIMUP-427-431 OVERVIEW' },
  { key: 'invoiced', label: 'Invoiced tab', criterion: 'TLFSIMUP-427-431 INVOICED' },
  { key: 'rebateGuarantee', label: 'Rebate Guarantee tab', criterion: 'TLFSIMUP-427-431 GUARANTEE' },
  { key: 'collected', label: 'Collected tab', criterion: 'TLFSIMUP-427-431 COLLECTED' },
  { key: 'paid', label: 'Paid tab', criterion: 'TLFSIMUP-427-431 PAID' },
];
const wanted = (process.env.TABS || 'all').toLowerCase().split(/[\s,]+/).filter(Boolean);
const alias = (k: string) => k.toLowerCase().replace(/[^a-z]/g, '').replace(/^(guarantee|rebateguarantee)$/, 'rebateguarantee');
const selectedTabs = wanted.includes('all') ? TABS : TABS.filter((t) => wanted.some((w) => alias(w) === alias(t.key) || alias(w) === alias(t.label.replace(/ tab$/i, ''))));

function stamp(r: ValidationRecorder, id: string, name: string): ValidationRecorder {
  const original = r.record.bind(r);
  r.record = (c) => original({ ...c, scenarioId: id, scenarioName: name });
  return r;
}

for (const scenario of scenariosForCurrentEnv()) for (const user of scenario.users.filter((u) => testUsers().includes(u))) {
  const tags = ['@data', '@story-TLFSIMUP-427-431', `@${user}`, ...(scenario.tags || [])].join(' ');

  test.describe(`${scenario.name} – ${user} user ${tags}`, () => {
    test.use({ role: user });
    test.describe.configure({ mode: 'serial' });

    let expected: ExpectedResult;
    let src: ScenarioSource;

    test.beforeAll(async ({ engine }) => {
      src = await loadScenarioSource(scenario);
      expected = engine.compute(src.data, scenario.source);
      if (src.data.warnings.length) console.warn(`[${scenario.id}] source warnings:\n  ${src.data.warnings.join('\n  ')}`);
    });

    test(`The Rx Navigator export is complete and consistent ${tags}`, async ({ checks, steps }) => {
      const r = stamp(checks, scenario.id, scenario.name);
      await steps.run(`Use the Rx Navigator export for ${formatAsOf(src.asOf)}`, async () => {
        r.record({
          kind: 'source', area: 'Source data', scope: 'asOf', metricId: 'AS-OF', label: 'Source file is the selected as-of month',
          expected: formatAsOf(src.asOf), actual: src.asOfStatus === 'unknown' ? 'not stated in file' : src.asOfStatus === 'match' ? formatAsOf(src.asOf) : 'different month',
          status: src.asOfStatus === 'match' ? 'passed' : src.asOfStatus === 'mismatch' ? 'failed' : 'info',
          note: `${src.asOfNote}. Quarters used: ${expected.quarters.join(', ') || 'none'}`,
        });
      }, { continueOnFailure: true });
      await steps.run('Check that every row of the export adds up (Original + Adjustment = Adjusted, Guarantee + Credit = Total, …)', async () => {
        recordSourceChecks(expected, r);
      }, { continueOnFailure: true });
    });

    test(`Dashboard values match the Rx Navigator export ${tags}`, async ({ hub, engine, checks, steps }) => {
      test.setTimeout(15 * 60_000);
      requireLocators('shell.dashboardReady', 'filters.masterClient.trigger');
      const r = stamp(checks, scenario.id, scenario.name);
      if (src.asOfStatus === 'mismatch') {
        await steps.run('Check the export is the selected as-of month', async () => {
          r.record({ kind: 'data', area: 'Source data', label: 'Values not compared – source file is a different as-of month', status: 'failed', note: src.asOfNote });
        });
        return;
      }
      await steps.run('Open the Rebates Hub', () => hub.open().then(() => undefined));
      await steps.run(`Select ${describeFilters(scenario.filters)} and click Apply`, async () => {
        // the Rebate ID list shows names – give it the names from the export's Client Name column
        const rebateNames: Record<string, string> = {};
        for (const rows of Object.values(src.data.sources)) for (const row of rows) {
          const id = String(row.rebateId ?? '').trim(), name = String(row.clientName ?? '').trim();
          if (id && name && !rebateNames[id]) rebateNames[id] = name;
        }
        await hub.applyFilters({ ...scenario.filters, rebateNames });
        if (isConfigured('shell.dataAsOf')) {
          const shown = await hub.dataAsOfText();
          r.assert(sameMonth(parseAsOf(shown), src.asOf), {
            kind: 'functional', area: 'Filters', metricId: 'AS-OF-UI', label: '"Data as of" matches the selected as-of month',
            expected: formatAsOf(src.asOf), actual: shown,
          });
        }
      });
      for (const tab of selectedTabs) {
        await steps.run(`Check the ${tab.label} values against the export`, async () => {
          if (tab.key !== 'tiles') await hub.selectTab(tab.key as TabName);
          let n = 0;
          for (const scope of scenario.scopes) n += await validateScope(hub, engine, expected, scope, r, tab.key);
          if (!n) r.record({ kind: 'data', area: tab.label, label: `No values configured for the ${tab.label} in this scenario`, status: 'info', note: 'See config/formulas.yaml (ui → tab) and the scenario scopes' });
        }, { tab: tab.key, criteria: tab.key === 'tiles' ? [tab.criterion] : [tab.criterion, 'TLFSIMUP-234 AC4'], continueOnFailure: true });
      }
    });
  });
}
