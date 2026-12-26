import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { scenariosForCurrentEnv } from '../../src/engine/scenarios';
import { envNumber } from '../../src/utils/env';
import { TabName } from '../../src/pages/RebateHubPage';

const scenario = scenariosForCurrentEnv('internal')[0];
const RUNS = envNumber('PERF_RUNS', 3);

function avg(xs: number[]): number { return xs.reduce((a, b) => a + b, 0) / xs.length; }

/** Timings are the average of PERF_RUNS runs (default 3) against the SLA in .env. */
test.describe('Performance against SLA @perf', () => {
  test.skip(!scenario, 'No internal scenario configured for this environment');
  test.describe.configure({ mode: 'serial' });

  test('Dashboard load, filter apply and tab switch', async ({ hub, checks }) => {
    test.setTimeout(15 * 60_000);
    requireLocators('shell.dashboardReady', 'filters.masterClient.trigger');
    const load: number[] = [], apply: number[] = [], tab: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      load.push(await hub.open());
      apply.push(await hub.applyFilters(scenario.filters));
      const t = Date.now();
      await hub.selectTab('paid' as TabName);
      await hub.waitUntilReady();
      tab.push((Date.now() - t) / 1000);
    }
    const sla = (name: string, v: number[], limitEnv: string, fallback: number) => {
      const limit = envNumber(limitEnv, fallback);
      checks.record({
        kind: 'performance', area: 'Performance', label: `${name} (avg of ${RUNS})`, expected: limit, actual: avg(v),
        actualDisplay: v.map((x) => x.toFixed(2)).join(' s, ') + ' s', format: 'seconds',
        status: avg(v) <= limit ? 'passed' : 'failed', note: `SLA ≤ ${limit} s`,
      });
    };
    sla('Dashboard load', load, 'SLA_DASHBOARD_LOAD', 10);
    sla('Apply filters', apply, 'SLA_FILTER_APPLY', 3);
    sla('Switch tab', tab, 'SLA_FILTER_APPLY', 3);
  });

  test('Drill-down and export', async ({ hub, checks }) => {
    test.setTimeout(15 * 60_000);
    requireLocators('shell.dashboardReady', 'charts.distributionsByQuarter.root', 'chartParts.bars', 'drill.title', 'drill.back', 'exportMenu.pdf');
    const drill: number[] = [], exp: number[] = [];
    await hub.open();
    await hub.applyFilters(scenario.filters);
    for (let i = 0; i < RUNS; i++) {
      await hub.selectTab('paid');
      drill.push(await hub.drillIntoBar('distributionsByQuarter', 0));
      await hub.drillBack();
      exp.push((await hub.export('pdf')).seconds);
    }
    const d = envNumber('SLA_DRILLDOWN', 3), e = envNumber('SLA_EXPORT', 10);
    checks.record({ kind: 'performance', area: 'Performance', label: `Drill-down (avg of ${RUNS})`, expected: d, actual: avg(drill), format: 'seconds', status: avg(drill) <= d ? 'passed' : 'failed', note: `SLA ≤ ${d} s` });
    checks.record({ kind: 'performance', area: 'Performance', label: `PDF export (avg of ${RUNS})`, expected: e, actual: avg(exp), format: 'seconds', status: avg(exp) <= e ? 'passed' : 'failed', note: `SLA ≤ ${e} s` });
  });
});
