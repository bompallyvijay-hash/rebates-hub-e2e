import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import { PROJECT_ROOT, envOptional } from '../utils/env';
import type { ColumnMapping, SourceDataset } from './excel-source';

/**
 * AS-OF MONTH
 *
 * The dashboard's "As-of month" picks which monthly snapshot is shown
 * ("Data as of Nov 2026"). Rx Navigator exports one file per snapshot
 * ("Central States Nov2026 Rebates Distribution Summary … .xlsx"), so the
 * as-of month decides WHICH FILE (or which rows, if one file holds several
 * snapshots) the expected values come from. This module:
 *
 *   1. finds the file for a scenario's as-of month   (resolveSourceForAsOf)
 *   2. proves the file really is that month           (detectWorkbookAsOf)
 *   3. keeps only that month's rows when the file has an as-of column (filterRowsToAsOf)
 */

export interface YearMonth { year: number; month: number } // month 1–12

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** "Nov 2026", "Nov2026", "November 2026", "2026-11", "11/2026", "11/30/2026", "202611", Date → {2026, 11} */
export function parseAsOf(input: unknown): YearMonth | null {
  if (input === null || input === undefined || input === '') return null;
  if (input instanceof Date) return { year: input.getUTCFullYear(), month: input.getUTCMonth() + 1 };
  if (typeof input === 'number' && input > 20000 && input < 80000) { // Excel serial date
    const d = new Date(Math.round((input - 25569) * 86400 * 1000));
    return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
  }
  const s = String(input).trim().toLowerCase();
  let m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?[\s_-]*'?(\d{4})\b/);
  if (m) return { year: +m[2], month: MONTHS.indexOf(m[1]) + 1 };
  m = s.match(/\b(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?\b/);
  if (m && +m[2] >= 1 && +m[2] <= 12) return { year: +m[1], month: +m[2] };
  m = s.match(/\b(\d{1,2})[-/.](?:\d{1,2}[-/.])?(\d{4})\b/);
  if (m && +m[1] >= 1 && +m[1] <= 12) return { year: +m[2], month: +m[1] };
  m = s.match(/(?:^|[^\d])(20\d{2})(0[1-9]|1[0-2])(?:[^\d]|$)/);
  if (m) return { year: +m[1], month: +m[2] };
  return null;
}

export const sameMonth = (a: YearMonth | null, b: YearMonth | null) => !!a && !!b && a.year === b.year && a.month === b.month;
export const formatAsOf = (a: YearMonth) => `${MONTHS[a.month - 1][0].toUpperCase()}${MONTHS[a.month - 1].slice(1)} ${a.year}`;

/** Ways the month is written in Rx Navigator file names */
function fileTokens(a: YearMonth): string[] {
  const mon = MONTHS[a.month - 1];
  const mm = String(a.month).padStart(2, '0');
  return [`${mon}${a.year}`, `${mon} ${a.year}`, `${mon}_${a.year}`, `${mon}-${a.year}`, `${a.year}-${mm}`, `${a.year}${mm}`, `${a.year}_${mm}`];
}

function sourceDir(): string {
  return path.resolve(PROJECT_ROOT, envOptional('SOURCE_DATA_DIR') || 'data/source');
}

/**
 * Chooses the source file for the scenario's as-of month.
 *  - file contains {asOf}  → "{asOf}" is replaced by the month in every usual spelling (Nov2026, Nov 2026, 2026-11 …)
 *  - file given as-is      → used as-is (its month is still verified afterwards)
 *  - no file               → newest .xlsx in SOURCE_DATA_DIR whose name has the month and `fileMatch` (e.g. "Central States")
 */
export function resolveSourceForAsOf(source: { file?: string; fileMatch?: string }, asOf: YearMonth): string {
  const dir = sourceDir();
  const abs = (f: string) => (path.isAbsolute(f) ? f : path.join(dir, f));
  if (source.file && !source.file.includes('{asOf}')) return abs(source.file);

  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.xlsx$/i.test(f) && !f.startsWith('~$')) : [];
  const norm = (s: string) => s.toLowerCase();
  const tokens = fileTokens(asOf).map(norm);

  let candidates: string[];
  if (source.file) {
    const wanted = tokens.map((t) => norm(source.file!.replace('{asOf}', t)));
    candidates = files.filter((f) => wanted.includes(norm(f)));
    if (!candidates.length) {
      // fuzzy: same name apart from the month part
      const [pre, post] = source.file.split('{asOf}').map(norm);
      candidates = files.filter((f) => norm(f).startsWith(pre.trim()) && norm(f).endsWith(post.trim()) && tokens.some((t) => norm(f).includes(t)));
    }
  } else {
    candidates = files.filter((f) => tokens.some((t) => norm(f).includes(t)) && (!source.fileMatch || norm(f).includes(norm(source.fileMatch))));
  }
  if (!candidates.length) {
    throw new Error(`No source Excel for as-of ${formatAsOf(asOf)} in ${dir}` +
      `${source.file ? ` matching "${source.file}"` : source.fileMatch ? ` containing "${source.fileMatch}"` : ''}. ` +
      `Put the Rx Navigator export for ${formatAsOf(asOf)} there (its name must contain e.g. "${fileTokens(asOf)[0]}").`);
  }
  candidates.sort((a, b) => fs.statSync(path.join(dir, b)).mtimeMs - fs.statSync(path.join(dir, a)).mtimeMs);
  return path.join(dir, candidates[0]);
}

export interface AsOfEvidence {
  fromFileName: YearMonth | null;
  /** month found in the title / header area of the sheets, with where */
  fromContent: { value: YearMonth; where: string } | null;
}

// Only an explicit as-of label counts. "Report Date: 12/11/2026" (run date) and
// "Collection Period: 08/01/26 Thru 10/31/26" in the Rx Navigator title rows are NOT the as-of month.
const AS_OF_LABEL = /\b(as[\s-]*of|snapshot)\b/i;

/** Reads the as-of month from the file name and from the title rows above each sheet's header row. */
export async function detectWorkbookAsOf(file: string, mapping: ColumnMapping): Promise<AsOfEvidence> {
  const evidence: AsOfEvidence = { fromFileName: parseAsOf(path.basename(file).replace(/historical/i, '')), fromContent: null };
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  for (const def of Object.values(mapping.sources)) {
    const ws = wb.getWorksheet(def.sheet);
    if (!ws) continue;
    const marker = new RegExp(def.headerRowMarker, 'i');
    for (let r = 1; r <= Math.min(ws.rowCount, 25); r++) {
      const row = ws.getRow(r);
      const texts: unknown[] = [];
      row.eachCell((c) => texts.push((c.value as { result?: unknown })?.result ?? c.value));
      if (texts.some((t) => marker.test(String(t)))) break; // reached the column headers
      const line = texts.map((t) => (t instanceof Date ? t.toISOString() : String(t))).join(' ');
      if (!AS_OF_LABEL.test(line)) continue;
      // value in the cell after the label, or in the same text
      const parsed = texts.map((t) => parseAsOf(t)).find(Boolean) ?? parseAsOf(line);
      if (parsed) { evidence.fromContent = { value: parsed, where: `${def.sheet} row ${r}: "${line.slice(0, 80)}"` }; return evidence; }
    }
  }
  return evidence;
}

/**
 * If column-mapping.yaml maps an as-of column (filterColumns.asOfMonth), keep only
 * rows of the selected month – for workbooks that hold several monthly snapshots.
 * Returns how many rows were dropped.
 */
export function filterRowsToAsOf(data: SourceDataset, mapping: ColumnMapping, asOf: YearMonth): number {
  const col = (mapping.filterColumns as { asOfMonth?: string }).asOfMonth;
  if (!col) return 0;
  let dropped = 0;
  for (const [key, rows] of Object.entries(data.sources)) {
    if (!rows.length || !(col in rows[0])) continue;
    const kept = rows.filter((r) => sameMonth(parseAsOf(r[col]), asOf));
    dropped += rows.length - kept.length;
    data.sources[key] = kept;
  }
  return dropped;
}
