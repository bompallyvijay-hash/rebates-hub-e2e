# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: data/dashboard-vs-source.spec.ts >> Sharp Health Plan (internal pilot) – all rebate IDs – 2025Q4 @data >> Source Excel is internally consistent @data
- Location: tests/data/dashboard-vs-source.spec.ts:41:5

# Error details

```
Error: No source Excel for as-of Nov 2026 in /Users/bompa/Downloads/rebates-hub-e2e/data/source matching "Sharp {asOf} Rebates Distribution Summary by Rebate ID - Excel Format - Historical Data.xlsx". Put the Rx Navigator export for Nov 2026 there (its name must contain e.g. "nov2026").
```

# Test source

```ts
  1   | import ExcelJS from 'exceljs';
  2   | import * as fs from 'fs';
  3   | import * as path from 'path';
  4   | import { PROJECT_ROOT, envOptional } from '../utils/env';
  5   | import type { ColumnMapping, SourceDataset } from './excel-source';
  6   | 
  7   | /**
  8   |  * AS-OF MONTH
  9   |  *
  10  |  * The dashboard's "As-of month" picks which monthly snapshot is shown
  11  |  * ("Data as of Nov 2026"). Rx Navigator exports one file per snapshot
  12  |  * ("Central States Nov2026 Rebates Distribution Summary … .xlsx"), so the
  13  |  * as-of month decides WHICH FILE (or which rows, if one file holds several
  14  |  * snapshots) the expected values come from. This module:
  15  |  *
  16  |  *   1. finds the file for a scenario's as-of month   (resolveSourceForAsOf)
  17  |  *   2. proves the file really is that month           (detectWorkbookAsOf)
  18  |  *   3. keeps only that month's rows when the file has an as-of column (filterRowsToAsOf)
  19  |  */
  20  | 
  21  | export interface YearMonth { year: number; month: number } // month 1–12
  22  | 
  23  | const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  24  | 
  25  | /** "Nov 2026", "Nov2026", "November 2026", "2026-11", "11/2026", "11/30/2026", "202611", Date → {2026, 11} */
  26  | export function parseAsOf(input: unknown): YearMonth | null {
  27  |   if (input === null || input === undefined || input === '') return null;
  28  |   if (input instanceof Date) return { year: input.getUTCFullYear(), month: input.getUTCMonth() + 1 };
  29  |   if (typeof input === 'number' && input > 20000 && input < 80000) { // Excel serial date
  30  |     const d = new Date(Math.round((input - 25569) * 86400 * 1000));
  31  |     return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1 };
  32  |   }
  33  |   const s = String(input).trim().toLowerCase();
  34  |   let m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?[\s_-]*'?(\d{4})\b/);
  35  |   if (m) return { year: +m[2], month: MONTHS.indexOf(m[1]) + 1 };
  36  |   m = s.match(/\b(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?\b/);
  37  |   if (m && +m[2] >= 1 && +m[2] <= 12) return { year: +m[1], month: +m[2] };
  38  |   m = s.match(/\b(\d{1,2})[-/.](?:\d{1,2}[-/.])?(\d{4})\b/);
  39  |   if (m && +m[1] >= 1 && +m[1] <= 12) return { year: +m[2], month: +m[1] };
  40  |   m = s.match(/(?:^|[^\d])(20\d{2})(0[1-9]|1[0-2])(?:[^\d]|$)/);
  41  |   if (m) return { year: +m[1], month: +m[2] };
  42  |   return null;
  43  | }
  44  | 
  45  | export const sameMonth = (a: YearMonth | null, b: YearMonth | null) => !!a && !!b && a.year === b.year && a.month === b.month;
  46  | export const formatAsOf = (a: YearMonth) => `${MONTHS[a.month - 1][0].toUpperCase()}${MONTHS[a.month - 1].slice(1)} ${a.year}`;
  47  | 
  48  | /** Ways the month is written in Rx Navigator file names */
  49  | function fileTokens(a: YearMonth): string[] {
  50  |   const mon = MONTHS[a.month - 1];
  51  |   const mm = String(a.month).padStart(2, '0');
  52  |   return [`${mon}${a.year}`, `${mon} ${a.year}`, `${mon}_${a.year}`, `${mon}-${a.year}`, `${a.year}-${mm}`, `${a.year}${mm}`, `${a.year}_${mm}`];
  53  | }
  54  | 
  55  | function sourceDir(): string {
  56  |   return path.resolve(PROJECT_ROOT, envOptional('SOURCE_DATA_DIR') || 'data/source');
  57  | }
  58  | 
  59  | /**
  60  |  * Chooses the source file for the scenario's as-of month.
  61  |  *  - file contains {asOf}  → "{asOf}" is replaced by the month in every usual spelling (Nov2026, Nov 2026, 2026-11 …)
  62  |  *  - file given as-is      → used as-is (its month is still verified afterwards)
  63  |  *  - no file               → newest .xlsx in SOURCE_DATA_DIR whose name has the month and `fileMatch` (e.g. "Central States")
  64  |  */
  65  | export function resolveSourceForAsOf(source: { file?: string; fileMatch?: string }, asOf: YearMonth): string {
  66  |   const dir = sourceDir();
  67  |   const abs = (f: string) => (path.isAbsolute(f) ? f : path.join(dir, f));
  68  |   if (source.file && !source.file.includes('{asOf}')) return abs(source.file);
  69  | 
  70  |   const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.xlsx$/i.test(f) && !f.startsWith('~$')) : [];
  71  |   const norm = (s: string) => s.toLowerCase();
  72  |   const tokens = fileTokens(asOf).map(norm);
  73  | 
  74  |   let candidates: string[];
  75  |   if (source.file) {
  76  |     const wanted = tokens.map((t) => norm(source.file!.replace('{asOf}', t)));
  77  |     candidates = files.filter((f) => wanted.includes(norm(f)));
  78  |     if (!candidates.length) {
  79  |       // fuzzy: same name apart from the month part
  80  |       const [pre, post] = source.file.split('{asOf}').map(norm);
  81  |       candidates = files.filter((f) => norm(f).startsWith(pre.trim()) && norm(f).endsWith(post.trim()) && tokens.some((t) => norm(f).includes(t)));
  82  |     }
  83  |   } else {
  84  |     candidates = files.filter((f) => tokens.some((t) => norm(f).includes(t)) && (!source.fileMatch || norm(f).includes(norm(source.fileMatch))));
  85  |   }
  86  |   if (!candidates.length) {
> 87  |     throw new Error(`No source Excel for as-of ${formatAsOf(asOf)} in ${dir}` +
      |           ^ Error: No source Excel for as-of Nov 2026 in /Users/bompa/Downloads/rebates-hub-e2e/data/source matching "Sharp {asOf} Rebates Distribution Summary by Rebate ID - Excel Format - Historical Data.xlsx". Put the Rx Navigator export for Nov 2026 there (its name must contain e.g. "nov2026").
  88  |       `${source.file ? ` matching "${source.file}"` : source.fileMatch ? ` containing "${source.fileMatch}"` : ''}. ` +
  89  |       `Put the Rx Navigator export for ${formatAsOf(asOf)} there (its name must contain e.g. "${fileTokens(asOf)[0]}").`);
  90  |   }
  91  |   candidates.sort((a, b) => fs.statSync(path.join(dir, b)).mtimeMs - fs.statSync(path.join(dir, a)).mtimeMs);
  92  |   return path.join(dir, candidates[0]);
  93  | }
  94  | 
  95  | export interface AsOfEvidence {
  96  |   fromFileName: YearMonth | null;
  97  |   /** month found in the title / header area of the sheets, with where */
  98  |   fromContent: { value: YearMonth; where: string } | null;
  99  | }
  100 | 
  101 | // Only an explicit as-of label counts. "Report Date: 12/11/2026" (run date) and
  102 | // "Collection Period: 08/01/26 Thru 10/31/26" in the Rx Navigator title rows are NOT the as-of month.
  103 | const AS_OF_LABEL = /\b(as[\s-]*of|snapshot)\b/i;
  104 | 
  105 | /** Reads the as-of month from the file name and from the title rows above each sheet's header row. */
  106 | export async function detectWorkbookAsOf(file: string, mapping: ColumnMapping): Promise<AsOfEvidence> {
  107 |   const evidence: AsOfEvidence = { fromFileName: parseAsOf(path.basename(file).replace(/historical/i, '')), fromContent: null };
  108 |   const wb = new ExcelJS.Workbook();
  109 |   await wb.xlsx.readFile(file);
  110 |   for (const def of Object.values(mapping.sources)) {
  111 |     const ws = wb.getWorksheet(def.sheet);
  112 |     if (!ws) continue;
  113 |     const marker = new RegExp(def.headerRowMarker, 'i');
  114 |     for (let r = 1; r <= Math.min(ws.rowCount, 25); r++) {
  115 |       const row = ws.getRow(r);
  116 |       const texts: unknown[] = [];
  117 |       row.eachCell((c) => texts.push((c.value as { result?: unknown })?.result ?? c.value));
  118 |       if (texts.some((t) => marker.test(String(t)))) break; // reached the column headers
  119 |       const line = texts.map((t) => (t instanceof Date ? t.toISOString() : String(t))).join(' ');
  120 |       if (!AS_OF_LABEL.test(line)) continue;
  121 |       // value in the cell after the label, or in the same text
  122 |       const parsed = texts.map((t) => parseAsOf(t)).find(Boolean) ?? parseAsOf(line);
  123 |       if (parsed) { evidence.fromContent = { value: parsed, where: `${def.sheet} row ${r}: "${line.slice(0, 80)}"` }; return evidence; }
  124 |     }
  125 |   }
  126 |   return evidence;
  127 | }
  128 | 
  129 | /**
  130 |  * If column-mapping.yaml maps an as-of column (filterColumns.asOfMonth), keep only
  131 |  * rows of the selected month – for workbooks that hold several monthly snapshots.
  132 |  * Returns how many rows were dropped.
  133 |  */
  134 | export function filterRowsToAsOf(data: SourceDataset, mapping: ColumnMapping, asOf: YearMonth): number {
  135 |   const col = (mapping.filterColumns as { asOfMonth?: string }).asOfMonth;
  136 |   if (!col) return 0;
  137 |   let dropped = 0;
  138 |   for (const [key, rows] of Object.entries(data.sources)) {
  139 |     if (!rows.length || !(col in rows[0])) continue;
  140 |     const kept = rows.filter((r) => sameMonth(parseAsOf(r[col]), asOf));
  141 |     dropped += rows.length - kept.length;
  142 |     data.sources[key] = kept;
  143 |   }
  144 |   return dropped;
  145 | }
  146 | 
```