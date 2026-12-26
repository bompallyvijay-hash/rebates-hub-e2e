/**
 * Prints the expected dashboard values for a scenario – no browser needed.
 * Handy for checking a new formula before running the UI tests.
 *
 *   npm run expected                      → first scenario of the current TEST_ENV
 *   npm run expected -- CS-2IDS-2026Q2Q3  → a specific scenario
 *   npm run expected -- --sample          → the synthetic sample workbook
 */
import * as path from 'path';
import { loadScenarios } from '../src/engine/scenarios';
import { readSourceWorkbook } from '../src/engine/excel-source';
import { loadScenarioSource } from '../src/engine/scenario-source';
import { FormulaEngine } from '../src/engine/formula-engine';
import { formatValue } from '../src/utils/value-parser';
import { buildSampleWorkbook } from '../src/utils/sample-workbook';
import { PROJECT_ROOT } from '../src/utils/env';

(async () => {
  const arg = process.argv[2];
  let file: string, selection;
  if (arg === '--sample') {
    file = path.join(PROJECT_ROOT, 'data', 'sample', 'sample-rebate-report.xlsx');
    await buildSampleWorkbook(file);
    selection = { rebateIds: 'ALL' as const, fromQuarter: '2026Q2', toQuarter: '2026Q3' };
  } else {
    const all = loadScenarios();
    const sc = arg ? all.find((s) => s.id === arg) : all[0];
    if (!sc) throw new Error(`Scenario ${arg} not found. Known: ${all.map((s) => s.id).join(', ')}`);
    console.log(`\nScenario: ${sc.name}`);
    const src = await loadScenarioSource(sc);
    console.log(`As-of: ${src.asOfStatus.toUpperCase()} – ${src.asOfNote}`);
    file = src.file;
    selection = sc.source;
  }
  const engine = new FormulaEngine();
  const data = await readSourceWorkbook(file);
  data.warnings.forEach((w) => console.warn('  ! ' + w));
  const res = engine.compute(data, selection);
  const fmtOf = (id: string) => engine.metrics.find((m) => m.id === id)?.format;

  console.log(`Source: ${data.file}\nRows used: ${JSON.stringify(res.rowCounts)}  Quarters: ${res.quarters.join(', ')}  Rebate IDs: ${res.rebateIds.join(', ')}\n`);
  console.log('CARDS');
  for (const [id, v] of Object.entries(res.card)) console.log(`  ${id.padEnd(30)} ${formatValue(v.value, fmtOf(id)).padStart(20)}   ${v.working}`);
  for (const q of res.quarters) {
    console.log(`\nQUARTER ${q}`);
    for (const [id, v] of Object.entries(res.quarter[q])) console.log(`  ${id.padEnd(30)} ${formatValue(v.value, fmtOf(id)).padStart(20)}`);
  }
  for (const r of res.rebateIds) {
    console.log(`\nREBATE ID ${r}`);
    for (const [id, v] of Object.entries(res.rebateId[r])) console.log(`  ${id.padEnd(30)} ${formatValue(v.value, fmtOf(id)).padStart(20)}`);
  }
  const bad = res.rowChecks.filter((x) => x.status === 'failed');
  console.log(`\nSOURCE ROW CHECKS: ${res.rowChecks.length - bad.length} passed, ${bad.length} failed`);
  bad.forEach((b) => console.log(`  ✗ ${b.id} ${b.label} – ${b.sheet} row ${b.row} (${b.rebateId} ${b.quarter}) diff ${b.difference}`));
  res.crossChecks.forEach((x) => console.log(`  ${x.status === 'passed' ? '✓' : '✗'} ${x.id} ${x.label}: ${x.left} vs ${x.right}`));
})().catch((e) => { console.error(e.message); process.exit(1); });
