import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { PROJECT_ROOT, envOptional } from '../utils/env';

export type CellValue = string | number | null;
export type SourceRow = Record<string, CellValue> & { __row: number; __sheet: string };

interface ColumnDef {
  header?: string;
  occurrence?: number;
  letter?: string;
  type?: 'number' | 'text' | 'percent';
}
interface SourceDef {
  sheet: string;
  headerRowMarker: string;
  columns: Record<string, ColumnDef>;
}
export interface ColumnMapping {
  sources: Record<string, SourceDef>;
  filterColumns: { rebateId: string; quarter: string; client?: string };
}

export interface SourceDataset {
  file: string;
  sources: Record<string, SourceRow[]>;
  /** column key → where it was found, e.g. "K (Adjusted Invoice)"; shown in the report */
  columnInfo: Record<string, Record<string, string>>;
  warnings: string[];
}

export function loadColumnMapping(file = path.join(PROJECT_ROOT, 'config', 'column-mapping.yaml')): ColumnMapping {
  return yaml.load(fs.readFileSync(file, 'utf8')) as ColumnMapping;
}

export function resolveSourceFile(file: string): string {
  if (path.isAbsolute(file)) return file;
  const dir = envOptional('SOURCE_DATA_DIR') || 'data/source';
  return path.resolve(PROJECT_ROOT, dir, file);
}

function letterToIndex(letter: string): number {
  let n = 0;
  for (const ch of letter.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}
function indexToLetter(i: number): string {
  let s = '';
  while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
  return s;
}

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value as unknown;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('result' in o) return o.result === undefined || o.result === null ? '' : String(o.result);
    if ('richText' in o) return (o.richText as { text: string }[]).map((t) => t.text).join('');
    if ('text' in o) return String(o.text);
    if (v instanceof Date) return v.toISOString();
  }
  return String(v).trim();
}

function cellRaw(cell: ExcelJS.Cell): unknown {
  const v = cell.value as unknown;
  if (v && typeof v === 'object' && 'result' in (v as object)) return (v as { result: unknown }).result;
  return v;
}

/** "(1,844.70)", "$1,844.70", "-1844.7", 1844.7 → number */
export function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v;
  let s = String(v).trim().replace(/\u00a0/g, '');
  if (s === '' || s === '-' || s === '—') return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  s = s.replace(/[$,\s]/g, '');
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1); }
  const pct = s.endsWith('%');
  if (pct) s = s.slice(0, -1);
  const n = Number(s);
  if (Number.isNaN(n)) return null;
  const out = pct ? n / 100 : n;
  return neg ? -out : out;
}

function convert(cell: ExcelJS.Cell, type: ColumnDef['type']): CellValue {
  if (type === 'text') {
    const t = cellText(cell).replace(/^'/, '');
    return t === '' ? null : t;
  }
  const raw = cellRaw(cell);
  const n = toNumber(raw);
  if (type === 'percent' && n !== null && typeof raw === 'string' && !raw.includes('%') && n > 1) return n / 100;
  return n;
}

/** Reads every configured source sheet from the workbook. */
export async function readSourceWorkbook(file: string, mapping = loadColumnMapping()): Promise<SourceDataset> {
  const full = resolveSourceFile(file);
  if (!fs.existsSync(full)) {
    throw new Error(`Source Excel not found: ${full}\nPut the Rx Navigator export in ${path.dirname(full)} or set SOURCE_DATA_DIR.`);
  }
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(full);

  const dataset: SourceDataset = { file: full, sources: {}, columnInfo: {}, warnings: [] };

  for (const [sourceKey, def] of Object.entries(mapping.sources)) {
    const ws = wb.worksheets.find((w) => w.name.trim().toLowerCase() === def.sheet.toLowerCase());
    if (!ws) { dataset.warnings.push(`Sheet "${def.sheet}" not found – source "${sourceKey}" skipped`); continue; }

    // 1. find the header row
    const marker = new RegExp(def.headerRowMarker, 'i');
    let headerRow = -1;
    for (let r = 1; r <= Math.min(ws.rowCount, 60) && headerRow < 0; r++) {
      ws.getRow(r).eachCell({ includeEmpty: false }, (c) => { if (headerRow < 0 && marker.test(cellText(c))) headerRow = r; });
    }
    if (headerRow < 0) { dataset.warnings.push(`Header row not found in "${def.sheet}"`); continue; }

    const headers: { col: number; text: string }[] = [];
    ws.getRow(headerRow).eachCell({ includeEmpty: false }, (c, col) => headers.push({ col, text: cellText(c) }));

    // 2. resolve each column key to a column index
    const colIndex: Record<string, number> = {};
    dataset.columnInfo[sourceKey] = {};
    for (const [key, cd] of Object.entries(def.columns)) {
      let idx = -1;
      if (cd.header) {
        const re = new RegExp(cd.header, 'i');
        const hits = headers.filter((h) => re.test(h.text));
        const hit = hits[(cd.occurrence || 1) - 1];
        if (hit) idx = hit.col;
      }
      if (idx < 0 && cd.letter) {
        idx = letterToIndex(cd.letter);
        if (cd.header) dataset.warnings.push(`${def.sheet}: header /${cd.header}/ not found for "${key}", using column ${cd.letter}`);
      }
      if (idx < 0) { dataset.warnings.push(`${def.sheet}: column "${key}" not found`); continue; }
      colIndex[key] = idx;
      const h = headers.find((x) => x.col === idx);
      dataset.columnInfo[sourceKey][key] = `${indexToLetter(idx)}${h ? ` (${h.text})` : ''}`;
    }

    // 3. read data rows until 5 blank rows in a row
    const rows: SourceRow[] = [];
    let blanks = 0;
    const idKey = mapping.filterColumns.rebateId;
    for (let r = headerRow + 1; r <= ws.rowCount && blanks < 5; r++) {
      const row = ws.getRow(r);
      const out = { __row: r, __sheet: def.sheet } as SourceRow;
      for (const [key, idx] of Object.entries(colIndex)) out[key] = convert(row.getCell(idx), def.columns[key].type);
      if (out[idKey] === null || out[idKey] === undefined) { blanks++; continue; }
      blanks = 0;
      // skip repeated header or total lines
      if (marker.test(String(out[idKey])) || /^total/i.test(String(out[idKey]))) continue;
      rows.push(out);
    }
    dataset.sources[sourceKey] = rows;
  }
  return dataset;
}
