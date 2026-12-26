import { test } from '../../src/fixtures/test-fixtures';
import { scenariosForCurrentEnv } from '../../src/engine/scenarios';
import { ScenarioSource, loadScenarioSource } from '../../src/engine/scenario-source';
import { formatAsOf, parseAsOf, sameMonth } from '../../src/engine/as-of';
import { isConfigured } from '../../src/pages/BasePage';
import { ExpectedResult } from '../../src/engine/formula-engine';
import { recordSourceChecks, validateScope } from '../../src/engine/data-validator';
import { ValidationRecorder } from '../../src/engine/validation-recorder';
import { requireLocators } from '../../src/pages/BasePage';

/**
 * DATA VALIDATION – for every scenario in config/scenarios.yaml that runs in
 * this environment:
 *   0. pick the Excel for the scenario's AS-OF MONTH and prove the file is that month
 *   1. read the Rx Navigator Excel and check its rows add up (source integrity)
 *   2. calculate every expected value with config/formulas.yaml
 *   3. read the dashboard (cards, tables, chart "View data") and compare
 */
function stamp(r: ValidationRecorder, id: string, name: string): ValidationRecorder {
  const original = r.record.bind(r);
  r.record = (c) => original({ ...c, scenarioId: id, scenarioName: name });
  return r;
}

for (const scenario of scenariosForCurrentEnv()) {
  const tags = ['@data', ...(scenario.tags || [])].join(' ');

  test.describe(`${scenario.name} ${tags}`, () => {
    test.use({ role: scenario.user });
    test.describe.configure({ mode: 'serial' });

    let expected: ExpectedResult;
    let src: ScenarioSource;

    test.beforeAll(async ({ engine }) => {
      src = await loadScenarioSource(scenario);                 // as-of month → file (+ rows)
      expected = engine.compute(src.data, scenario.source);     // quarters + rebate IDs → values
      if (src.data.warnings.length) console.warn(`[${scenario.id}] source warnings:\n  ${src.data.warnings.join('\n  ')}`);
    });

    test(`Source Excel is internally consistent ${tags}`, async ({ checks }) => {
      const r = stamp(checks, scenario.id, scenario.name);
      r.record({
        kind: 'source', area: 'Source data', scope: 'asOf', metricId: 'AS-OF', label: 'Source file is the selected as-of month',
        expected: formatAsOf(src.asOf), actual: src.asOfStatus === 'unknown' ? 'not stated in file' : src.asOfStatus === 'match' ? formatAsOf(src.asOf) : 'different month',
        status: src.asOfStatus === 'match' ? 'passed' : src.asOfStatus === 'mismatch' ? 'failed' : 'info',
        note: `${src.asOfNote}. Quarters used: ${expected.quarters.join(', ') || 'none'}`,
      });
      recordSourceChecks(expected, r);
    });

    for (const scope of scenario.scopes) {
      const title = { card: 'Summary cards', quarter: 'Values by quarter', rebateId: 'Values by rebate ID' }[scope];
      test(`${title} match the source ${tags}`, async ({ hub, engine, checks }) => {
        test.setTimeout(10 * 60_000);
        requireLocators('shell.dashboardReady', 'filters.masterClient.trigger', 'filters.masterClient.option');
        const r = stamp(checks, scenario.id, scenario.name);
        if (src.asOfStatus === 'mismatch') {
          r.record({ kind: 'data', area: 'Source data', label: 'Values not compared – source file is a different as-of month', status: 'failed', note: src.asOfNote });
          return;
        }
        await hub.open();
        await hub.applyFilters(scenario.filters);
        if (isConfigured('shell.dataAsOf')) {
          const shown = await hub.dataAsOfText();
          r.assert(sameMonth(parseAsOf(shown), src.asOf), {
            kind: 'functional', area: 'Filters', metricId: 'AS-OF-UI', label: '"Data as of" matches the selected as-of month',
            expected: formatAsOf(src.asOf), actual: shown,
          });
        }
        await validateScope(hub, engine, expected, scope, r);
      });
    }
  });
}
