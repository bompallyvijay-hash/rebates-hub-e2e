import * as path from 'path';
import { loadColumnMapping, readSourceWorkbook, SourceDataset } from './excel-source';
import { AsOfEvidence, YearMonth, detectWorkbookAsOf, filterRowsToAsOf, formatAsOf, parseAsOf, resolveSourceForAsOf, sameMonth } from './as-of';
import type { Scenario } from './scenarios';

export interface ScenarioSource {
  data: SourceDataset;
  file: string;
  asOf: YearMonth;
  evidence: AsOfEvidence;
  /** rows removed because they belong to another as-of month (only with an as-of column) */
  droppedOtherMonths: number;
  /** 'match' | 'mismatch' | 'unknown' – does the file really hold the selected as-of month? */
  asOfStatus: 'match' | 'mismatch' | 'unknown';
  asOfNote: string;
}

/**
 * Loads the Excel for a scenario: picks the file for its as-of month, checks the
 * month inside the file, and keeps only that month's rows. Quarter and rebate ID
 * filtering happens afterwards in the formula engine (scenario.source.fromQuarter/toQuarter/rebateIds).
 */
export async function loadScenarioSource(scenario: Scenario): Promise<ScenarioSource> {
  const asOfText = scenario.source.asOfMonth ?? scenario.filters.asOfMonth;
  const asOf = parseAsOf(asOfText);
  if (!asOf) throw new Error(`[${scenario.id}] as-of month "${asOfText ?? ''}" is missing or unreadable – use e.g. "Nov 2026"`);

  const mapping = loadColumnMapping();
  const file = resolveSourceForAsOf(scenario.source, asOf);
  const data = await readSourceWorkbook(file, mapping);
  const evidence = await detectWorkbookAsOf(file, mapping);
  const dropped = filterRowsToAsOf(data, mapping, asOf);

  const name = path.basename(file);
  const found: { where: string; value: YearMonth }[] = [];
  if (evidence.fromFileName) found.push({ where: `file name "${name}"`, value: evidence.fromFileName });
  if (evidence.fromContent) found.push({ where: evidence.fromContent.where, value: evidence.fromContent.value });
  const wrong = found.filter((f) => !sameMonth(f.value, asOf));

  let asOfStatus: ScenarioSource['asOfStatus'];
  let asOfNote: string;
  if (found.length === 0 && filterRowsHadColumn(mapping)) {
    asOfStatus = 'unknown';
    asOfNote = `No month found in the file name or title rows; rows were filtered by the as-of column instead`;
  } else if (found.length === 0) {
    asOfStatus = 'unknown';
    asOfNote = `Could not read the month from "${name}" (name or title rows) – make sure it is the ${formatAsOf(asOf)} export`;
  } else if (wrong.length) {
    asOfStatus = 'mismatch';
    asOfNote = `Dashboard is set to ${formatAsOf(asOf)} but ${wrong.map((w) => `${w.where} says ${formatAsOf(w.value)}`).join('; ')}`;
  } else {
    asOfStatus = 'match';
    asOfNote = `${formatAsOf(asOf)} confirmed by ${found.map((f) => f.where).join(' and ')}`;
  }
  if (dropped) asOfNote += `; ${dropped} row(s) from other as-of months left out`;
  return { data, file, asOf, evidence, droppedOtherMonths: dropped, asOfStatus, asOfNote };
}

function filterRowsHadColumn(mapping: ReturnType<typeof loadColumnMapping>): boolean {
  return !!(mapping.filterColumns as { asOfMonth?: string }).asOfMonth;
}
