import ExcelJS from 'exceljs';

/**
 * Builds a SYNTHETIC workbook with the same layout as the Rx Navigator
 * "Rebate Distribution Summary by Rebate ID" export (made-up numbers).
 * Used by the unit tests and as a template showing the expected structure.
 */
export interface SampleRow {
  rebateId: string; quarter: string; orig: number; adj: number; collected: number;
  tiers: { rate: number; count: number; credit: number; type: string }[];
  prior: number; distribution: number;
}

export const SAMPLE_ROWS: SampleRow[] = [
  { rebateId: '900001', quarter: '2025Q2', orig: 1_000_000, adj: -10_000, collected: 950_000, prior: 900_000, distribution: 0, tiers: [{ rate: 500, count: 1_200, credit: -20_000, type: 'Retail' }, { rate: 1_200, count: 300, credit: 0, type: 'Specialty' }] },
  { rebateId: '900001', quarter: '2025Q3', orig: 1_100_000, adj: -5_000, collected: 1_000_000, prior: 950_000, distribution: 0, tiers: [{ rate: 500, count: 1_250, credit: -15_000, type: 'Retail' }, { rate: 1_200, count: 320, credit: 0, type: 'Specialty' }] },
  { rebateId: '900001', quarter: '2026Q1', orig: 1_150_000, adj: -7_500.5, collected: 1_050_000, prior: 1_000_000, distribution: 1_200.75, tiers: [{ rate: 500, count: 1_300, credit: -10_000, type: 'Retail' }, { rate: 1_200, count: 330, credit: -2_500, type: 'Specialty' }] },
  { rebateId: '900001', quarter: '2026Q2', orig: 1_210_000.25, adj: -12_345.67, collected: 1_100_000.1, prior: 1_040_000, distribution: -1_500.4, tiers: [{ rate: 500, count: 1_310, credit: -9_000, type: 'Retail' }, { rate: 1_200, count: 335, credit: 0, type: 'Specialty' }, { rate: 0, count: 50, credit: -3_000, type: '' }] },
  { rebateId: '900001', quarter: '2026Q3', orig: 1_250_500.5, adj: 0, collected: 200_000, prior: 0, distribution: 1_050_000, tiers: [{ rate: 500, count: 1_320, credit: -8_000, type: 'Retail' }, { rate: 1_200, count: 340, credit: 0, type: 'Specialty' }] },
  { rebateId: '900002', quarter: '2025Q2', orig: 40_000, adj: 0, collected: 39_000, prior: 30_000, distribution: 0, tiers: [{ rate: 300, count: 100, credit: 0, type: 'Retail' }] },
  { rebateId: '900002', quarter: '2025Q3', orig: 42_000, adj: -500, collected: 40_000, prior: 30_500, distribution: 0, tiers: [{ rate: 300, count: 102, credit: 0, type: 'Retail' }] },
  { rebateId: '900002', quarter: '2026Q1', orig: 43_000, adj: 0, collected: 41_000, prior: 31_000, distribution: 0, tiers: [{ rate: 300, count: 104, credit: -200, type: 'Retail' }] },
  { rebateId: '900002', quarter: '2026Q2', orig: 44_444.44, adj: -444.44, collected: 30_000, prior: 31_500, distribution: -50.6, tiers: [{ rate: 300, count: 105, credit: 0, type: 'Retail' }] },
  { rebateId: '900002', quarter: '2026Q3', orig: 45_000, adj: -1_000, collected: 0, prior: 0, distribution: 31_800, tiers: [{ rate: 300, count: 106, credit: 0, type: 'Retail' }] },
];

const r2 = (n: number) => Math.round(n * 100) / 100;

export function derive(row: SampleRow) {
  const adjusted = r2(row.orig + row.adj);
  const guarantee = r2(row.tiers.reduce((s, t) => s + t.rate * t.count, 0));
  const credit = r2(row.tiers.reduce((s, t) => s + t.credit, 0));
  const total = r2(guarantee + credit);
  const undistributed = r2(total - row.prior - row.distribution);
  return { adjusted, guarantee, credit, total, undistributed };
}

export async function buildSampleWorkbook(file: string): Promise<void> {
  const wb = new ExcelJS.Workbook();

  const rs = wb.addWorksheet('Report Summary');
  rs.getCell('E2').value = 'Rebate Distribution Summary';
  rs.getCell('E3').value = 'SAMPLE CLIENT (synthetic data)';
  rs.getCell('E5').value = 'Collection Period: 08/01/26 Thru 10/31/26';
  rs.getCell('E7').value = 'Report Date: 12/11/2026';
  const rsHeaders = ['Rebate ID', 'Client Name', 'Company', '', 'Vendor', 'Inv Qtr', 'Orig Invoice', '', '', 'Adjustment', 'Adjusted Invoice', 'Share', 'Invoice', 'Collected to Date', 'Share', 'Collection', 'Guarantee', 'Rebate Credit', 'Total Guarantee', 'Amount Due', 'Prior Distribution', 'Distribution', 'Undistributed'];
  rs.getRow(8).values = rsHeaders;
  let r = 9;
  for (const row of SAMPLE_ROWS) {
    const d = derive(row);
    rs.getRow(r++).values = [row.rebateId, 'SAMPLE CLIENT', '301', '', '909138', row.quarter, row.orig, '', '', row.adj, d.adjusted, '100%', d.adjusted, row.collected, '100%', row.collected, d.guarantee, d.credit, d.total, d.total, row.prior, row.distribution, d.undistributed];
  }

  const gs = wb.addWorksheet('Guarantee Summary');
  gs.getCell('E2').value = 'Rebate Distribution Summary';
  gs.getRow(8).values = ['Rebate ID', 'Client Name', 'Company', '', 'Vendor', 'Inv Qtr', 'Type', 'Basis', '', 'rate', 'Tier', '', 'Count', 'Guarantee', 'Rebate Credit', 'Total Guarantee'];
  r = 9;
  for (const row of SAMPLE_ROWS) for (const t of row.tiers) {
    const g = r2(t.rate * t.count);
    gs.getRow(r++).values = [row.rebateId, 'SAMPLE CLIENT', '301', '', '909138', row.quarter, t.type, 'SUBMITTED', '', t.rate, 'LCM3', '', t.count, g, t.credit, r2(g + t.credit)];
  }
  await wb.xlsx.writeFile(file);
}
