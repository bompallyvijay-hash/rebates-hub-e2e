import { Locator, Page } from '@playwright/test';
import { isConfigured, selectorFor } from '../BasePage';

export type TableRow = Record<string, string>;

/** Reads any HTML/ARIA table into an array of { header: cellText } rows. */
export class DataTable {
  constructor(private readonly page: Page, private readonly root: Locator) {}

  static byKey(page: Page, tableKey: string): DataTable {
    return new DataTable(page, page.locator(selectorFor(`tables.${tableKey}.root`)).first());
  }

  async headers(): Promise<string[]> {
    await this.root.waitFor({ state: 'visible' });
    const cells = this.root.locator(selectorFor('tableParts.headerCells'));
    return (await cells.allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  }

  /** All rows of the current page; follows pagination when `allPages` is true. */
  async read(allPages = true): Promise<TableRow[]> {
    const headers = await this.headers();
    const out: TableRow[] = [];
    for (let page = 0; page < 50; page++) {
      const rows = this.root.locator(selectorFor('tableParts.rows'));
      const n = await rows.count();
      for (let i = 0; i < n; i++) {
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
