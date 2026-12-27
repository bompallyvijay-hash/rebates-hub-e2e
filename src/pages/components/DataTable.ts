import { Locator, Page } from '@playwright/test';
import { isConfigured, selectorFor } from '../BasePage';

export type TableRow = Record<string, string>;

/** Reads any HTML/ARIA table into an array of { header: cellText } rows. */
export class DataTable {
  constructor(private readonly page: Page, private readonly root: Locator) {}

  static byKey(page: Page, tableKey: string): DataTable {
    return new DataTable(page, page.locator(selectorFor(`tables.${tableKey}.root`)).first());
  }

  /** true when the header came from the first row (no <thead>/columnheader) – that row is then skipped */
  private headerFromFirstRow = false;

  async headers(): Promise<string[]> {
    await this.root.waitFor({ state: 'visible' });
    const clean = (a: string[]) => a.map((t) => t.replace(/\s+/g, ' ').trim());
    const cells = clean(await this.root.locator(selectorFor('tableParts.headerCells')).allInnerTexts());
    if (cells.some(Boolean)) return cells;
    // no <thead>: use the cells of the first row (th or td) as the header
    const first = clean(await this.root.locator('tr, [role="row"]').first().locator('th, td, [role="columnheader"], [role="cell"]').allInnerTexts());
    this.headerFromFirstRow = first.some(Boolean);
    return first;
  }

  /** All rows of the current page; follows pagination when `allPages` is true. */
  async read(allPages = true): Promise<TableRow[]> {
    const headers = await this.headers();
    const out: TableRow[] = [];
    for (let page = 0; page < 50; page++) {
      const rows = this.headerFromFirstRow ? this.root.locator('tr, [role="row"]') : this.root.locator(selectorFor('tableParts.rows'));
      const n = await rows.count();
      for (let i = this.headerFromFirstRow ? 1 : 0; i < n; i++) {
        const cells = (await rows.nth(i).locator(selectorFor('tableParts.cells')).allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
        if (!cells.length || cells.every((c) => c === '')) continue;
        const rec: TableRow = {};
        headers.forEach((h, idx) => { rec[h] = cells[idx] ?? ''; });
        out.push(rec);
      }
      if (!allPages || !isConfigured('tableParts.nextPage')) break;
      const next = this.page.locator(selectorFor('tableParts.nextPage')).first();
      if (!(await next.isVisible()) || !(await next.isEnabled())) break;
      await next.click();
      await this.page.waitForTimeout(300);
    }
    return out;
  }

  /**
   * Finds the row whose first column (or `keyColumn`) equals / starts with `rowLabel`,
   * then returns the text in `column`. Header and row matching are case/space-insensitive.
   */
  static pick(rows: TableRow[], rowLabel: string, column: string, keyColumn?: string): string | undefined {
    const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
    const sample = rows[0] || {};
    const headers = Object.keys(sample);
    const key = keyColumn ? headers.find((h) => norm(h) === norm(keyColumn)) : headers[0];
    const col = headers.find((h) => norm(h) === norm(column)) || headers.find((h) => norm(h).startsWith(norm(column)));
    if (!key || !col) return undefined;
    const want = norm(rowLabel).replace(/\s/g, '');
    const row = rows.find((r) => norm(r[key]).replace(/\s/g, '') === want) ||
      rows.find((r) => norm(r[key]).replace(/\s/g, '').startsWith(want));
    return row?.[col];
  }
}
