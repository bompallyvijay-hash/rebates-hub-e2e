import { Locator, Page } from '@playwright/test';
import { isConfigured, selectorFor } from '../BasePage';
import { DataTable, TableRow } from './DataTable';

/**
 * A chart card. Values are read from its "View data" table (exact numbers,
 * no pixel reading); bars are used only for click / drill-down tests.
 */
export class ChartPanel {
  readonly root: Locator;

  constructor(private readonly page: Page, readonly chartKey: string) {
    this.root = page.locator(selectorFor(`charts.${chartKey}.root`)).first();
  }

  async isVisible(): Promise<boolean> { return this.root.isVisible(); }

  async openViewData(): Promise<DataTable> {
    await this.root.scrollIntoViewIfNeeded();
    const table = this.root.locator(selectorFor('chartParts.viewDataTable')).first();
    if (!(await table.isVisible())) {
      await this.root.locator(selectorFor('chartParts.viewDataToggle')).first().click();
      await table.waitFor({ state: 'visible' });
    }
    return new DataTable(this.page, table);
  }

  async readViewData(): Promise<TableRow[]> {
    return (await this.openViewData()).read(false);
  }

  async barCount(): Promise<number> {
    return this.root.locator(selectorFor('chartParts.bars')).count();
  }

  /**
   * Clicks the n-th bar (0-based) – used for drill-down tests.
   * CTE charts are drawn on a <canvas> (no bar elements), so the click goes to the
   * middle of the n-th of `barCount` equal slots, low enough to hit the bar.
   */
  async clickBar(index: number, barCount?: number): Promise<void> {
    if (isConfigured('chartParts.bars')) {
      await this.root.locator(selectorFor('chartParts.bars')).nth(index).click();
      return;
    }
    const canvas = this.root.locator(selectorFor('chartParts.canvas')).first();
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    if (!box) throw new Error(`Chart ${this.chartKey}: canvas not visible`);
    const n = Math.max(1, barCount ?? 1);
    const plotLeft = box.width * 0.08, plotWidth = box.width * 0.86;    // leave room for the y-axis labels
    await canvas.click({ position: { x: plotLeft + plotWidth * (index + 0.5) / n, y: box.height * 0.78 } });
  }

  /** Hovers the n-th bar and returns the tooltip text. */
  async tooltipForBar(index: number): Promise<string> {
    await this.root.locator(selectorFor('chartParts.bars')).nth(index).hover();
    const tip = this.page.locator(selectorFor('chartParts.tooltip')).first();
    await tip.waitFor({ state: 'visible' });
    return (await tip.innerText()).trim();
  }

  async legendText(): Promise<string> {
    if (!isConfigured('chartParts.legend')) return '';
    return (await this.root.locator(selectorFor('chartParts.legend')).first().innerText()).trim();
  }

  /** Returns true if any two value labels overlap (layout defect check). */
  async labelsOverlap(): Promise<boolean> {
    const boxes = await this.root.locator(selectorFor('chartParts.dataLabel')).evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })));
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) return true;
    }
    return false;
  }
}