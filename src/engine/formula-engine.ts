import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { Parser } from 'expr-eval';
import { PROJECT_ROOT } from '../utils/env';
import { ColumnMapping, SourceDataset, SourceRow, loadColumnMapping } from './excel-source';

// ---------------------------------------------------------------- types
export type Scope = 'card' | 'quarter' | 'rebateId';
export type AggFn = 'sum' | 'count' | 'countDistinct' | 'min' | 'max' | 'avg';

export interface Aggregate {
  fn: AggFn;
  column: string;
  source?: string;
  where?: Record<string, string | number | (string | number)[]>;
}

export interface UiBinding {
  type: 'text' | 'table' | 'viewData';
  locator?: string;
  table?: string;
  chart?: string;
  column?: string;
  row?: string;
  tab?: string;
}

export interface MetricDef {
  id: string;
  label: string;
  area: string;
  scope: Scope;
  aggregate?: Aggregate;
  expression?: string;
  format: 'currency' | 'percent' | 'count' | 'ratio';
  tolerance: number;
  ui: UiBinding[];
  helper: boolean;
  enabled: boolean;
  ref?: string;
}

export interface RowCheckDef { id: string; label: string; source: string; expression: string; tolerance?: number; enabled?: boolean }
export interface CrossCheckDef { id: string; label: string; left: Aggregate; right: Aggregate; tolerance?: number; enabled?: boolean }

export interface FormulaBook {
  metrics: MetricDef[];
  rowChecks: RowCheckDef[];
  crossChecks: CrossCheckDef[];
}

export interface SourceSelection {
  rebateIds: string[] | 'ALL';
  fromQuarter: string;
  toQuarter: string;
  client?: string;
}

export interface ExpectedValue {
  metricId: string;
  value: number | null;
  /** Human-readable working, e.g. "Σ Client Invoice [M] over 4 rows = 53,330,826.85" */
  working: string;
}

export interface RowCheckResult {
  id: string;
  label: string;
  sheet: string;
  row: number;
  rebateId: string;
  quarter: string;
  difference: number | null;
  status: 'passed' | 'failed' | 'not-run';
}

export interface ExpectedResult {
  quarters: string[];
  rebateIds: string[];
  card: Record<string, ExpectedValue>;
  quarter: Record<string, Record<string, ExpectedValue>>;
  rebateId: Record<string, Record<string, ExpectedValue>>;
  rowChecks: RowCheckResult[];
  crossChecks: { id: string; label: string; left: number | null; right: number | null; status: 'passed' | 'failed' }[];
  rowCounts: Record<string, number>;
}

// ---------------------------------------------------------------- loading
export function loadFormulaBook(file = path.join(PROJECT_ROOT, 'config', 'formulas.yaml')): FormulaBook {
  const doc = yaml.load(fs.readFileSync(file, 'utf8')) as {
    metrics: Record<string, Partial<MetricDef> & { ui?: UiBinding | UiBinding[] }>;
    rowChecks?: RowCheckDef[];
    crossChecks?: CrossCheckDef[];
  };
  const metrics: MetricDef[] = Object.entries(doc.metrics || {}).map(([id, m]) => {
    if (!m.aggregate && !m.expression) throw new Error(`formulas.yaml: metric "${id}" needs "aggregate" or "expression"`);
    const ui = m.ui === undefined ? [] : Array.isArray(m.ui) ? m.ui : [m.ui];
    return {
      id,
      label: m.label || id,
      area: m.area || 'General',
      scope: (m.scope as Scope) || 'card',
      aggregate: m.aggregate,
      expression: m.expression,
      format: (m.format as MetricDef['format']) || 'currency',
      tolerance: m.tolerance ?? (m.format === 'percent' || m.format === 'ratio' ? 0.0001 : m.format === 'count' ? 0 : 0.01),
      ui,
      helper: !!m.helper,
      enabled: m.enabled !== false,
      ref: m.ref,
    };
  });
  return { metrics, rowChecks: doc.rowChecks || [], crossChecks: doc.crossChecks || [] };
}

// ---------------------------------------------------------------- quarter helpers
/** "2026Q2" | "Q2 2026" | "2026 Q2" → 2026*4+1 (sortable index) */
export function quarterIndex(q: string): number {
  const s = String(q).toUpperCase().replace(/\s+/g, '');
  let m = s.match(/^(\d{4})Q([1-4])$/) || s.match(/^Q([1-4])(\d{4})$/);
  if (!m) throw new Error(`Unrecognised quarter "${q}" – use 2026Q2 or Q2 2026`);
  const [year, qn] = s.startsWith('Q') ? [Number(m[2]), Number(m[1])] : [Number(m[1]), Number(m[2])];
  return year * 4 + (qn - 1);
}
export function quarterLabel(idx: number): string {
  return `${Math.floor(idx / 4)}Q${(idx % 4) + 1}`;
}
export function normalizeQuarter(q: string): string { return quarterLabel(quarterIndex(q)); }

// ---------------------------------------------------------------- engine
const parser = new Parser({ operators: { conditional: true, comparison: true, logical: true } });
const NUM = (v: unknown): number => (v === null || v === undefined || v === '' ? NaN : Number(v));
parser.functions.safeDiv = (a: number, b: number) => (Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? a / b : NaN);
parser.functions.round = (x: number, n = 0) => Math.round(x * Math.pow(10, n)) / Math.pow(10, n);
parser.functions.abs = Math.abs;
parser.functions.nz = (x: number, d = 0) => (Number.isFinite(x) ? x : d);

function fmt(n: number | null): string {
  if (n === null || !Number.isFinite(n)) return '—';
  return Math.abs(n) >= 1000 || Number.isInteger(n)
    ? n.toLocaleString('en-US', { maximumFractionDigits: 2 })
    : n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

export class FormulaEngine {
  constructor(
    private readonly book: FormulaBook = loadFormulaBook(),
    private readonly mapping: ColumnMapping = loadColumnMapping(),
  ) {}

  get metrics(): MetricDef[] { return this.book.metrics; }

  compute(dataset: SourceDataset, selection: SourceSelection): ExpectedResult {
    const fc = this.mapping.filterColumns;
    const from = quarterIndex(selection.fromQuarter);
    const to = quarterIndex(selection.toQuarter);
    const wantIds = selection.rebateIds === 'ALL' ? null : new Set(selection.rebateIds.map(String));

    const byId: Record<string, SourceRow[]> = {};
    const inRange: Record<string, SourceRow[]> = {};
    const rowCounts: Record<string, number> = {};
    for (const [src, rows] of Object.entries(dataset.sources)) {
      byId[src] = rows.filter((r) =>
        (!wantIds || wantIds.has(String(r[fc.rebateId]))) &&
        (!selection.client || !fc.client || String(r[fc.client] ?? '').toUpperCase().includes(selection.client.toUpperCase())));
      inRange[src] = byId[src].filter((r) => {
        const q = r[fc.quarter];
        if (q === null) return false;
        const i = quarterIndex(String(q));
        return i >= from && i <= to;
      });
      rowCounts[src] = inRange[src].length;
    }

    const main = inRange.reportSummary || Object.values(inRange)[0] || [];
    const quarters = [...new Set(main.map((r) => normalizeQuarter(String(r[fc.quarter]))))].sort((a, b) => quarterIndex(a) - quarterIndex(b));
    const rebateIds = [...new Set(main.map((r) => String(r[fc.rebateId])))].sort();

    const enabled = this.book.metrics.filter((m) => m.enabled);
    const result: ExpectedResult = {
      quarters, rebateIds, card: {}, quarter: {}, rebateId: {}, rowChecks: [], crossChecks: [], rowCounts,
    };

    // card scope
    const cardCtx = this.makeContext('card', enabled, (src) => inRange[src] || [], dataset, null);
    for (const m of enabled.filter((x) => x.scope === 'card')) result.card[m.id] = cardCtx.get(m.id);

    // quarter scope (all quarters known for the rebate IDs, so prev_/ly_ references work)
    const allQuarterIdx = new Set<number>();
    for (const rows of Object.values(byId)) for (const r of rows) if (r[fc.quarter] !== null) allQuarterIdx.add(quarterIndex(String(r[fc.quarter])));
    const quarterCtx: Record<number, ReturnType<FormulaEngine['makeContext']>> = {};
    const getQuarterCtx = (qi: number) => {
      if (!quarterCtx[qi]) {
        quarterCtx[qi] = this.makeContext(
          'quarter', enabled,
          (src) => (allQuarterIdx.has(qi) ? (byId[src] || []).filter((r) => r[fc.quarter] !== null && quarterIndex(String(r[fc.quarter])) === qi) : []),
          dataset, cardCtx, (prefix, id) => getQuarterCtx(prefix === 'prev' ? qi - 1 : qi - 4).get(id).value,
        );
      }
      return quarterCtx[qi];
    };
    for (const q of quarters) {
      const ctx = getQuarterCtx(quarterIndex(q));
      result.quarter[q] = {};
      for (const m of enabled.filter((x) => x.scope === 'quarter')) result.quarter[q][m.id] = ctx.get(m.id);
    }

    // rebate ID scope
    for (const rid of rebateIds) {
      const ctx = this.makeContext('rebateId', enabled, (src) => (inRange[src] || []).filter((r) => String(r[fc.rebateId]) === rid), dataset, cardCtx);
      result.rebateId[rid] = {};
      for (const m of enabled.filter((x) => x.scope === 'rebateId')) result.rebateId[rid][m.id] = ctx.get(m.id);
    }

    result.rowChecks = this.runRowChecks(inRange);
    result.crossChecks = this.book.crossChecks.filter((c) => c.enabled !== false).map((c) => {
      const l = this.aggregate(c.left, inRange[c.left.source || 'reportSummary'] || []).value;
      const r = this.aggregate(c.right, inRange[c.right.source || 'reportSummary'] || []).value;
      const ok = l !== null && r !== null && Math.abs(l - r) <= (c.tolerance ?? 0.01);
      return { id: c.id, label: c.label, left: l, right: r, status: ok ? 'passed' as const : 'failed' as const };
    });
    return result;
  }

  // ------------------------------------------------------------ internals
  private makeContext(
    scope: Scope,
    metrics: MetricDef[],
    rowsFor: (source: string) => SourceRow[],
    dataset: SourceDataset,
    cardCtx: { get(id: string): ExpectedValue } | null,
    timeRef?: (prefix: 'prev' | 'ly', id: string) => number | null,
  ) {
    const cache: Record<string, ExpectedValue> = {};
    const stack: string[] = [];
    const byId = Object.fromEntries(metrics.filter((m) => m.scope === scope).map((m) => [m.id, m]));

    const get = (id: string): ExpectedValue => {
      if (cache[id]) return cache[id];
      const m = byId[id];
      if (!m) throw new Error(`Metric "${id}" is not defined for scope "${scope}" in formulas.yaml`);
      if (stack.includes(id)) throw new Error(`Circular formula: ${[...stack, id].join(' → ')}`);
      stack.push(id);
      let out: ExpectedValue;
      if (m.aggregate) {
        const src = m.aggregate.source || 'reportSummary';
        const agg = this.aggregate(m.aggregate, rowsFor(src));
        const col = dataset.columnInfo[src]?.[m.aggregate.column] || m.aggregate.column;
        const verb = { sum: 'Σ', count: 'count', countDistinct: 'distinct count of', min: 'min', max: 'max', avg: 'average of' }[m.aggregate.fn];
        out = { metricId: id, value: agg.value, working: `${verb} ${m.aggregate.column} [${col}] over ${agg.rows} row(s) = ${fmt(agg.value)}` };
      } else {
        const expr = parser.parse(m.expression!);
        const vars: Record<string, number> = {};
        const parts: string[] = [];
        for (const v of expr.variables({ withMembers: false })) {
          let val: number | null;
          const tm = v.match(/^(prev|ly)_(.+)$/);
          if (tm && timeRef) val = timeRef(tm[1] as 'prev' | 'ly', tm[2]);
          else if (v.startsWith('card_') && cardCtx) val = cardCtx.get(v.slice(5)).value;
          else if (byId[v]) val = get(v).value;
          else if (cardCtx) val = cardCtx.get(v).value;
          else throw new Error(`Unknown name "${v}" in formula of "${id}"`);
          vars[v] = NUM(val);
          parts.push(`${v} = ${fmt(val)}`);
        }
        const r = Number(expr.evaluate(vars));
        const value = Number.isFinite(r) ? r : null;
        out = { metricId: id, value, working: `${m.expression}  where ${parts.join(', ')}  → ${fmt(value)}` };
      }
      stack.pop();
      cache[id] = out;
      return out;
    };
    return { get };
  }

  private aggregate(a: Aggregate, rows: SourceRow[]): { value: number | null; rows: number } {
    let use = rows;
    if (a.where) {
      use = rows.filter((r) => Object.entries(a.where!).every(([k, v]) =>
        (Array.isArray(v) ? v.map(String) : [String(v)]).includes(String(r[k]))));
    }
    const vals = use.map((r) => r[a.column]);
    const nums = vals.map((v) => (typeof v === 'number' ? v : v === null ? NaN : Number(v))).filter((n) => Number.isFinite(n));
    let value: number | null;
    switch (a.fn) {
      case 'sum': value = use.length ? round2(nums.reduce((s, n) => s + n, 0)) : null; break;
      case 'count': value = use.length; break;
      case 'countDistinct': value = new Set(vals.filter((v) => v !== null).map(String)).size; break;
      case 'min': value = nums.length ? Math.min(...nums) : null; break;
      case 'max': value = nums.length ? Math.max(...nums) : null; break;
      case 'avg': value = nums.length ? nums.reduce((s, n) => s + n, 0) / nums.length : null; break;
      default: throw new Error(`Unknown aggregate fn "${a.fn}"`);
    }
    return { value, rows: use.length };
  }

  private runRowChecks(inRange: Record<string, SourceRow[]>): RowCheckResult[] {
    const fc = this.mapping.filterColumns;
    const out: RowCheckResult[] = [];
    for (const rc of this.book.rowChecks.filter((c) => c.enabled !== false)) {
      const expr = parser.parse(rc.expression);
      const names = expr.variables({ withMembers: false });
      for (const row of inRange[rc.source] || []) {
        const vars: Record<string, number> = {};
        let missing = false;
        for (const n of names) {
          const v = row[n];
          if (v === null || v === undefined || typeof v !== 'number') missing = true;
          vars[n] = NUM(v);
        }
        const d = missing ? null : Number(expr.evaluate(vars));
        out.push({
          id: rc.id, label: rc.label, sheet: row.__sheet, row: row.__row,
          rebateId: String(row[fc.rebateId]), quarter: String(row[fc.quarter]),
          difference: d === null ? null : round2(d),
          status: d === null ? 'not-run' : Math.abs(d) <= (rc.tolerance ?? 0.01) ? 'passed' : 'failed',
        });
      }
    }
    return out;
  }
}

function round2(n: number): number { return Math.round(n * 100) / 100; }
