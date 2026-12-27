import type { DashboardFilters } from '../pages/RebateHubPage';

/** "CENTRAL STATES H&W FU · all rebate IDs · as of Nov 2026 · Q1 2026 – Q3 2026" for step titles */
export function describeFilters(f: DashboardFilters): string {
  const parts: string[] = [];
  if (f.masterClient) parts.push(f.masterClient);
  if (f.rebateIds) parts.push(f.rebateIds === 'ALL' ? 'all rebate IDs' : `rebate ID${f.rebateIds.length > 1 ? 's' : ''} ${f.rebateIds.join(', ')}`);
  if (f.asOfMonth) parts.push(`as of ${f.asOfMonth}`);
  if (f.fromQuarter || f.toQuarter) parts.push(`${f.fromQuarter ?? '…'} – ${f.toQuarter ?? '…'}`);
  return parts.join(' · ') || 'the default filters';
}
