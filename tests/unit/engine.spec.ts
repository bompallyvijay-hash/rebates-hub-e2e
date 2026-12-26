import { test, expect } from '@playwright/test';
import * as path from 'path';
import { buildSampleWorkbook, derive, SAMPLE_ROWS } from '../../src/utils/sample-workbook';
import { readSourceWorkbook } from '../../src/engine/excel-source';
import { ExpectedResult, FormulaEngine } from '../../src/engine/formula-engine';
import { parseDisplayValue } from '../../src/utils/value-parser';
import { compareValues } from '../../src/utils/comparator';
import { recordSourceChecks } from '../../src/engine/data-validator';
import { ValidationRecorder } from '../../src/engine/validation-recorder';

/**
 * Offline checks of the framework itself (no browser, no login):
 * Excel reading, every formula in config/formulas.yaml, display parsing.
 * Run with:  npm run test:unit
 */
const file = path.resolve(__dirname, '..', '..', 'data', 'sample', 'sample-rebate-report.xlsx');
const sel = { rebateIds: ['900001', '900002'], fromQuarter: '2026Q2', toQuarter: '2026Q3' };
const inSel = SAMPLE_ROWS.filter((r) => r.quarter >= sel.fromQuarter && r.quarter <= sel.toQuarter);
const sum = (f: (r: typeof SAMPLE_ROWS[number]) => number, rows = inSel) => Math.round(rows.reduce((s, r) => s + f(r), 0) * 100) / 100;

let expected: ExpectedResult;

test.beforeAll(async () => {
  await buildSampleWorkbook(file);
  const data = await readSourceWorkbook(file);
  expect(data.warnings.filter((w) => !w.includes('not found –'))).toEqual([]);
  expected = new FormulaEngine().compute(data, sel);
});

test.describe('Formula engine @unit', () => {
  test('selection: quarters and rebate IDs', () => {
    expect(expected.quarters).toEqual(['2026Q2', '2026Q3']);
    expect(expected.rebateIds).toEqual(['900001', '900002']);
    expect(expected.rowCounts.reportSummary).toBe(4);
  });

  test('card metrics equal hand-calculated values', () => {
    const inv = sum((r) => derive(r).adjusted);
    const trg = sum((r) => derive(r).total);
    const col = sum((r) => r.collected);
    const paid = sum((r) => r.prior + r.distribution);
    const c = (id: string) => expected.card[id].value!;
    expect(c('totalInvoiced')).toBeCloseTo(inv, 2);
    expect(c('rebateIdCount')).toBe(2);
    expect(c('netAdjustments')).toBeCloseTo(sum((r) => r.adj), 2);
    expect(c('averagePerQuarter')).toBeCloseTo(inv / 2, 2);
    expect(c('totalRebateGuarantee')).toBeCloseTo(trg, 2);
    expect(c('invoicedToGuaranteeRatio')).toBeCloseTo(inv / trg, 8);
    expect(c('guaranteeVariance')).toBeCloseTo(inv - trg, 2);
    expect(c('collectedRebates')).toBeCloseTo(col, 2);
    expect(c('pctOfInvoiced')).toBeCloseTo(col / inv, 8);
    expect(c('pctOfGuaranteed')).toBeCloseTo(col / trg, 8);
    expect(c('remainingRebates')).toBeCloseTo(inv - col, 2);
    expect(c('guaranteeCollectionVariance')).toBeCloseTo(col - trg, 2);
    expect(c('paidRebates')).toBeCloseTo(paid, 2);
    expect(c('pctCollected')).toBeCloseTo(paid / col, 8);
    expect(c('dueNotYetDistributed')).toBeCloseTo(trg - paid, 2);
  });

  test('quarter metrics, including quarter-over-quarter and year-over-year', () => {
    const q = (qtr: string) => SAMPLE_ROWS.filter((r) => r.quarter === qtr);
    const adj = (qtr: string) => sum((r) => derive(r).adjusted, q(qtr));
    expect(expected.quarter['2026Q2'].q_adjustedInvoices.value).toBeCloseTo(adj('2026Q2'), 2);
    expect(expected.quarter['2026Q3'].q_collectionVariance.value).toBeCloseTo(sum((r) => r.collected - derive(r).total, q('2026Q3')), 2);
    expect(expected.quarter['2026Q2'].q_quarterOverQuarter.value).toBeCloseTo(adj('2026Q2') / adj('2026Q1') - 1, 8);
    expect(expected.quarter['2026Q3'].q_yearOverYear.value).toBeCloseTo(adj('2026Q3') / adj('2025Q3') - 1, 8);
    expect(expected.quarter['2026Q2'].q_undistributed.value).toBeCloseTo(sum((r) => derive(r).undistributed, q('2026Q2')), 2);
  });

  test('rebate ID metrics', () => {
    const rows = inSel.filter((r) => r.rebateId === '900002');
    expect(expected.rebateId['900002'].r_invoiced.value).toBeCloseTo(sum((r) => derive(r).adjusted, rows), 2);
    expect(expected.rebateId['900002'].r_collectedToGuaranteeRatio.value)
      .toBeCloseTo(sum((r) => r.collected, rows) / sum((r) => derive(r).total, rows), 8);
  });

  test('source integrity: all row checks and cross checks pass on a consistent file', () => {
    const failed = expected.rowChecks.filter((r) => r.status === 'failed');
    expect(failed).toEqual([]);
    expect(expected.crossChecks.every((x) => x.status === 'passed')).toBe(true);
  });

  test('every formula carries a readable working for the report', () => {
    expect(expected.card.totalInvoiced.working).toMatch(/Σ clientInvoice \[M \(Invoice\)\] over 4 row/);
    expect(expected.card.averagePerQuarter.working).toContain('safeDiv(totalInvoiced, quarterCount)');
  });

  test('recorder turns row checks into report lines', async ({}, testInfo) => {
    const rec = new ValidationRecorder(testInfo);
    recordSourceChecks(expected, rec);
    expect(rec.checks.length).toBeGreaterThanOrEqual(7);
    expect(rec.checks.every((c) => c.status === "passed")).toBe(true);
    await rec.flush();
  });
});

test.describe('Dashboard value parsing and comparison @unit', () => {
  const cases: [string, number | null, number][] = [
    ['$53.3M', 53_300_000, 100_000], ['-$657K', -657_000, 1_000], ['($584,308.43)', -584_308.43, 0.01],
    ['$24,956,221', 24_956_221, 1], ['107%', 1.07, 0.01], ['177.8%', 1.778, 0.001], ['2', 2, 1],
    ['-$11.8K', -11_800, 100], ['$1.00M', 1_000_000, 10_000], ['—', null, 0],
  ];
  for (const [txt, value, res] of cases) {
    test(`parses ${txt}`, () => {
      const p = parseDisplayValue(txt);
      if (value === null) expect(p.value).toBeNull(); else expect(p.value).toBeCloseTo(value, 6);
      expect(p.resolution).toBeCloseTo(res, 9);
    });
  }

  test('rounded card values pass when the exact value rounds to them', () => {
    expect(compareValues(53_330_826.85, '$53.3M').status).toBe('passed');
    expect(compareValues(1.0683058, '107%', 0).status).toBe('passed');
    expect(compareValues(1.7779, '177.8%', 0).status).toBe('passed');
    expect(compareValues(-11_757.16, '-$11.8K').status).toBe('passed');
    expect(compareValues(26_377_522.98, '$26,377,522.98').status).toBe('passed');
  });

  test('real differences fail', () => {
    expect(compareValues(53_330_826.85, '$53.4M').status).toBe('failed');
    expect(compareValues(26_377_522.98, '$26,377,522.97', 0).status).toBe('failed');
    expect(compareValues(null, '$0.00').status).toBe('failed');
    expect(compareValues(null, '—').status).toBe('passed');
  });
});
