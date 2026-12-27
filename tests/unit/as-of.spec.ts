import { test, expect } from '@playwright/test';
import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { formatAsOf, parseAsOf, resolveSourceForAsOf } from '../../src/engine/as-of';
import { loadScenarioSource } from '../../src/engine/scenario-source';
import { buildSampleWorkbook } from '../../src/utils/sample-workbook';
import { FormulaEngine } from '../../src/engine/formula-engine';
import type { Scenario } from '../../src/engine/scenarios';

/** As-of month: picks the right monthly export and proves the file is that month. @unit */
test.describe('As-of month @unit', () => {
  let dir: string;

  /** sample workbook saved under `name`, with an optional title row above the headers */
  async function makeFile(name: string, title?: string) {
    const f = path.join(dir, name);
    await buildSampleWorkbook(f);
    if (title) {
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.readFile(f);
      wb.getWorksheet('Report Summary')!.spliceRows(1, 0, [title]);
      await wb.xlsx.writeFile(f);
    }
    return f;
  }

  const scenario = (asOfMonth: string, file?: string): Scenario => ({
    id: 'T', name: 'T', envs: ['qa'], user: 'internal', users: ['internal'], scopes: ['card'],
    filters: { asOfMonth },
    source: { rebateIds: 'ALL', fromQuarter: '2026Q2', toQuarter: '2026Q3', file, fileMatch: file ? undefined : 'Central States' },
  });

  test.beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asof-'));
    process.env.SOURCE_DATA_DIR = dir;
    await makeFile('Central States Oct2026 Rebates Distribution Summary by Rebate ID - Excel Format - Historical Data.xlsx', 'Rebate Distribution Summary – As of: Oct 2026');
    await makeFile('Central States Nov2026 Rebates Distribution Summary by Rebate ID - Excel Format - Historical Data.xlsx', 'Rebate Distribution Summary – As of: Nov 2026');
    await makeFile('Sharp Nov2026 Rebates Distribution Summary.xlsx');
    await makeFile('Mislabelled Nov2026 Summary.xlsx', 'Data as of 10/31/2026');
  });

  test('reads the month in the usual spellings', () => {
    for (const s of ['Nov 2026', 'Nov2026', 'November 2026', '2026-11', '11/2026', '11/30/2026', 'Data as of Nov 2026', 'Central States Nov2026 Rebates … Historical Data.xlsx'])
      expect(formatAsOf(parseAsOf(s)!), s).toBe('Nov 2026');
    expect(parseAsOf('Q3 2026')).toBeNull();
  });

  test('picks the file for the selected month ({asOf} pattern or client name)', () => {
    const pattern = 'Central States {asOf} Rebates Distribution Summary by Rebate ID - Excel Format - Historical Data.xlsx';
    expect(path.basename(resolveSourceForAsOf({ file: pattern }, parseAsOf('Oct 2026')!))).toContain('Oct2026');
    expect(path.basename(resolveSourceForAsOf({ file: pattern }, parseAsOf('Nov 2026')!))).toContain('Nov2026');
    expect(path.basename(resolveSourceForAsOf({ fileMatch: 'Central States' }, parseAsOf('Nov 2026')!))).toMatch(/^Central States Nov2026/);
    expect(() => resolveSourceForAsOf({ fileMatch: 'Central States' }, parseAsOf('Dec 2026')!)).toThrow(/No source Excel for as-of Dec 2026/);
  });

  test('confirms the month from the file name and the title row, then filters by quarter', async () => {
    const src = await loadScenarioSource(scenario('Nov 2026'));
    expect(src.asOfStatus).toBe('match');
    expect(src.asOfNote).toMatch(/file name .* and Report Summary row 1/);
    const res = new FormulaEngine().compute(src.data, { rebateIds: 'ALL', fromQuarter: '2026Q2', toQuarter: '2026Q3' });
    expect(res.quarters).toEqual(['2026Q2', '2026Q3']);
  });

  test('flags a file whose contents are a different month than its name', async () => {
    const src = await loadScenarioSource(scenario('Nov 2026', 'Mislabelled Nov2026 Summary.xlsx'));
    expect(src.asOfStatus).toBe('mismatch');
    expect(src.asOfNote).toMatch(/says Oct 2026/);
  });

  test('ignores the run date and collection period in the Rx Navigator title rows', async () => {
    // the sample workbook carries "Collection Period: 08/01/26 Thru 10/31/26" and "Report Date: 12/11/2026"
    const src = await loadScenarioSource(scenario('Nov 2026', 'Sharp Nov2026 Rebates Distribution Summary.xlsx'));
    expect(src.asOfStatus).toBe('match');
    expect(src.asOfNote).not.toMatch(/Dec 2026|Oct 2026/);
  });

  test('flags a configured file that is not the selected month', async () => {
    const src = await loadScenarioSource(scenario('Nov 2026', 'Central States Oct2026 Rebates Distribution Summary by Rebate ID - Excel Format - Historical Data.xlsx'));
    expect(src.asOfStatus).toBe('mismatch');
  });
});
