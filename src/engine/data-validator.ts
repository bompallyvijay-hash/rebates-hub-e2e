import { compareValues } from '../utils/comparator';
import { formatValue, parseDisplayValue } from '../utils/value-parser';
import { isConfigured } from '../pages/BasePage';
import { RebateHubPage } from '../pages/RebateHubPage';
import { ExpectedResult, ExpectedValue, FormulaEngine, MetricDef, Scope, UiBinding } from './formula-engine';
import { ValidationRecorder } from './validation-recorder';

const words = (k: string) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase()).replace(/\bPct\b/, '%');

/** "cards.totalInvoiced.netAdjustments" → "Total Invoiced card › Net Adjustments" */
function describeBinding(b: UiBinding, rowLabel?: string): string {
  const tab = b.tab ? `${words(b.tab)} tab › ` : '';
  if (b.type === 'text') {
    const [group, card, field] = (b.locator || '').split('.');
    if (group === 'cards' && card) return `${tab}${words(card)} card${field && field !== 'value' ? ` › ${words(field)}` : ''}`;
    return `${tab}${b.locator}`;
  }
  const row = !b.row || b.row === 'auto' ? rowLabel : b.row;
  return `${tab}${words(b.table || b.chart || '')} ${b.type === 'table' ? 'table' : 'chart (View data)'} › row "${row}" › "${b.column}"`;
}

/**
 * Compares every UI binding of every metric in the given scope with the
 * expected value from the formula engine, and records one check per binding.
 */
/** Where a binding is shown: its tab, or 'tiles' for the KPI tiles above every tab. */
export const tabOf = (b: UiBinding): string => b.tab || 'tiles';

export async function validateScope(
  hub: RebateHubPage,
  engine: FormulaEngine,
  expected: ExpectedResult,
  scope: Scope,
  recorder: ValidationRecorder,
  /** only check values shown on this tab ('tiles', 'overview', 'invoiced', …) */
  onlyTab?: string,
): Promise<number> {
  const metrics = engine.metrics.filter((m) => m.enabled && !m.helper && m.scope === scope && m.ui.length);

  const units: { metric: MetricDef; rowLabel?: string; exp: ExpectedValue }[] = [];
  if (scope === 'card') for (const m of metrics) units.push({ metric: m, exp: expected.card[m.id] });
  if (scope === 'quarter') for (const q of expected.quarters) for (const m of metrics) units.push({ metric: m, rowLabel: q, exp: expected.quarter[q][m.id] });
  if (scope === 'rebateId') for (const r of expected.rebateIds) for (const m of metrics) units.push({ metric: m, rowLabel: r, exp: expected.rebateId[r][m.id] });

  // group by tab so we switch tabs as little as possible
  const order = ['overview', 'invoiced', 'rebateGuarantee', 'collected', 'paid'];
  const work = units.flatMap((u) => u.metric.ui.map((b) => ({ ...u, b })))
    .filter((w) => !onlyTab || tabOf(w.b) === onlyTab)
    .sort((a, z) => order.indexOf(a.b.tab || 'overview') - order.indexOf(z.b.tab || 'overview'));

  for (const { metric, rowLabel, exp, b } of work) {
    const base = {
      kind: 'data' as const, area: metric.area, scope, metricId: metric.id, label: metric.label, rowLabel, tab: tabOf(b),
      uiSource: describeBinding(b, rowLabel), formula: exp?.working, ref: metric.ref, format: metric.format,
      expected: exp?.value ?? null, tolerance: metric.tolerance,
    };
    const keys = RebateHubPage.locatorKeysFor(b);
    const missing = keys.filter((k) => !isConfigured(k));
    if (missing.length) {
      recorder.record({ ...base, status: 'not-run', note: `Locator not configured: ${missing.join(', ')}` });
      continue;
    }
    try {
      const shown = await hub.readBinding(b, rowLabel);
      if (shown === undefined) {
        recorder.record({ ...base, status: 'failed', note: `Row or column not found on the dashboard – ${await hub.whatTableShows(b)}` });
        continue;
      }
      const parsed = parseDisplayValue(shown);
      const cmp = compareValues(exp?.value ?? null, parsed, metric.tolerance);
      recorder.record({
        ...base, actual: cmp.actual, actualDisplay: shown, difference: cmp.difference,
        status: cmp.status, note: cmp.note ?? (cmp.status === 'failed' ? `Allowed ± ${formatValue(cmp.allowed, metric.format)}` : undefined),
      });
    } catch (e) {
      recorder.record({ ...base, status: 'failed', note: `Could not read value: ${(e as Error).message.split('\n')[0]}` });
    }
  }
  return work.length;
}

/** Records the source-file integrity checks (no browser needed). */
export function recordSourceChecks(expected: ExpectedResult, recorder: ValidationRecorder): void {
  // one report line per rule; failing rows are listed in the note
  const byRule = new Map<string, typeof expected.rowChecks>();
  for (const rc of expected.rowChecks) byRule.set(rc.id, [...(byRule.get(rc.id) || []), rc]);
  for (const [id, list] of byRule) {
    const failed = list.filter((r) => r.status === 'failed');
    const run = list.filter((r) => r.status !== 'not-run');
    const worst = failed.reduce((m, r) => Math.max(m, Math.abs(r.difference || 0)), 0);
    recorder.record({
      kind: 'source', area: 'Source data', scope: 'row', metricId: id, label: list[0].label,
      rowLabel: `${run.length} row(s) checked`, expected: 0, actual: failed.length ? worst : 0, difference: failed.length ? worst : 0,
      format: 'currency', status: !run.length ? 'not-run' : failed.length ? 'failed' : 'passed',
      note: failed.length
        ? `Rows that do not add up: ${failed.slice(0, 10).map((r) => `${r.sheet} row ${r.row} (${r.rebateId} ${r.quarter}, diff ${r.difference})`).join('; ')}${failed.length > 10 ? ` … +${failed.length - 10} more` : ''}`
        : list.length > run.length ? `${list.length - run.length} row(s) skipped – value missing` : undefined,
    });
  }
  for (const xc of expected.crossChecks) {
    recorder.record({
      kind: 'source', area: 'Source data', scope: 'cross', metricId: xc.id, label: xc.label,
      expected: xc.right, actual: xc.left, difference: xc.left !== null && xc.right !== null ? xc.left - xc.right : null,
      format: 'currency', status: xc.status,
    });
  }
}
