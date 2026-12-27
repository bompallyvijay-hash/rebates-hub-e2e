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
   * Finds the bars on the <canvas> from its pixels: along a row near the bottom of the plot,
   * a bar is a wide run of coloured pixels (lines and text are only a few pixels wide).
   * Returns bar centres in CSS pixels, left to right, or null if the canvas can't be read.
   */
  async findBars(expected?: number): Promise<{ x: number; y: number }[] | null> {
    const canvas = this.root.locator(selectorFor('chartParts.canvas')).first();
    return canvas.evaluate((el, want) => {
      const c = el as HTMLCanvasElement;
      const ctx = c.getContext('2d');
      if (!ctx || !c.width || !c.height) return null;
      let img: ImageData;
      try { img = ctx.getImageData(0, 0, c.width, c.height); } catch { return null; }
      const W = c.width, H = c.height, d = img.data;
      const coloured = (x: number, y: number) => {
        const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
        return a > 100 && (Math.max(r, g, b) - Math.min(r, g, b) > 25 || r + g + b < 360);
      };
      const minRun = Math.max(6, Math.round(W * 0.012));
      let best: { y: number; runs: [number, number][] } | null = null;
      for (let y = Math.round(H * 0.95); y > H * 0.25; y -= Math.max(1, Math.round(H / 120))) {
        const runs: [number, number][] = [];
        let start = -1;
        for (let x = 0; x <= W; x++) {
          const on = x < W && coloured(x, y);
          if (on && start < 0) start = x;
          if (!on && start >= 0) { if (x - start >= minRun && x - start < W * 0.5) runs.push([start, x]); start = -1; }
        }
        if (want ? runs.length === want : runs.length > (best?.runs.length ?? 0)) { best = { y, runs }; if (want) break; }
      }
      if (!best || !best.runs.length) return null;
      const r = c.getBoundingClientRect();
      return best.runs.map(([a, b]) => ({ x: ((a + b) / 2) * r.width / W, y: best!.y * r.height / H }));
    }, expected ?? 0).catch(() => null);
  }

  /**
   * Clicks the n-th bar (0-based) – used for drill-down tests. Uses chartParts.bars if set;
   * otherwise finds the bars on the <canvas> by their pixels, and only as a last resort
   * clicks the middle of the n-th of `barCount` equal slots.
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
    const bars = (await this.findBars(barCount)) ?? (barCount ? await this.findBars() : null);
    if (bars && bars[index]) {
      await canvas.click({ position: bars[index] });
      return;
    }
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