import { Download, Locator, Page } from '@playwright/test';
import { currentEnv } from '../../config/environments';
import { BasePage, isConfigured, selectorFor } from './BasePage';
import { ChartPanel } from './components/ChartPanel';
import { DataTable, TableRow } from './components/DataTable';
import type { UiBinding } from '../engine/formula-engine';

export type TabName = 'overview' | 'invoiced' | 'rebateGuarantee' | 'collected' | 'paid';

export interface DashboardFilters {
  masterClient?: string;
  rebateIds?: string[] | 'ALL';
  asOfMonth?: string;
  fromQuarter?: string;
  toQuarter?: string;
}

export class RebateHubPage extends BasePage {
  private tableCache = new Map<string, TableRow[]>();
  private currentTab: TabName = 'overview';

  constructor(page: Page) { super(page); }

  // ---------------------------------------------------------------- navigation
  async open(): Promise<number> {
    const env = currentEnv();
    const started = Date.now();
    await this.page.goto(env.baseUrl + env.dashboardPath);
    // The app redirects to the myPBM (B2C) sign-in page by script when the session is gone.
    const landed = await Promise.race([
      this.page.waitForURL(/b2clogin\.com/i, { timeout: 90_000 }).then(() => 'signin' as const),
      this.loc('shell.dashboardReady').first().waitFor({ state: 'visible', timeout: 90_000 }).then(() => 'app' as const),
    ]).catch(() => 'app' as const);
    if (landed === 'signin') {
      throw new Error('The saved session has expired (redirected to the myPBM sign-in page). Run again with FORCE_LOGIN=true.');
    }
    await this.waitUntilReady();
    this.currentTab = 'overview';
    return (Date.now() - started) / 1000;
  }

  async waitUntilReady(): Promise<void> {
    await this.waitForIdle();
    if (isConfigured('shell.dashboardReady')) {
      await this.loc('shell.dashboardReady').first().waitFor({ state: 'visible', timeout: 90_000 });
    }
  }

  async selectTab(tab: TabName): Promise<void> {
    if (this.currentTab === tab) return;
    await this.loc(`tabs.${tab}`).first().click();
    await this.waitForIdle();
    this.currentTab = tab;
    this.tableCache.clear();
  }

  // ---------------------------------------------------------------- filters
  /**
   * Picks a dropdown value. CTE (recording 26 Dec 2026): the filter is a text box that
   * opens a list of checkboxes; the option is ticked, then the list is closed.
   * A native <select> also works (no option locator needed).
   */
  private async pick(filter: 'masterClient' | 'asOfMonth' | 'fromQuarter' | 'toQuarter', text: string): Promise<void> {
    const trigger = this.loc(`filters.${filter}.trigger`).first();
    if (await this.isNativeSelect(trigger)) { await trigger.selectOption({ label: text }); return; }
    if ((await trigger.inputValue().catch(() => '')).trim().toLowerCase().startsWith(text.toLowerCase())) return; // already chosen
    await trigger.click();
    const option = this.optionFor(`filters.${filter}.option`, text, false);
    await option.click();
    await this.closeList();
  }

  private async closeList(): Promise<void> {
    await this.page.keyboard.press('Escape');
    if (isConfigured('filters.closeList')) await this.loc('filters.closeList').first().click({ trial: false }).catch(() => undefined);
  }

  private async isNativeSelect(el: Locator): Promise<boolean> {
    return (await el.evaluate((n) => n.tagName).catch(() => '')) === 'SELECT';
  }

  private optionFor(key: string, text: string | RegExp, exact: boolean): Locator {
    if (typeof text === 'string' && key && isConfigured(key)) {
      // 'role=checkbox[name="{text}"]' → that role whose name CONTAINS the text (ignoring case),
      // so "CENTRAL STATES H&W FU" finds "CENTRAL STATES H&W FU (1008822)"
      const m = selectorFor(key).match(/^role=([a-z]+)\[name="\{text\}"\]$/);
      const loc = m ? this.page.getByRole(m[1] as Parameters<Page['getByRole']>[0], { name: text, exact }) : this.loc(key, { text });
      return loc.locator('visible=true').first();
    }
    const p = this.page;
    return p.getByRole('checkbox', { name: text, exact })
      .or(p.getByRole('option', { name: text, exact }))
      .or(p.getByRole('menuitemcheckbox', { name: text, exact }))
      .locator('visible=true').first();
  }

  /**
   * Rebate ID list (recording): one button per ID plus "Select All"; the box shows
   * "All rebate IDs (6)" when everything is selected.
   * ALL      → nothing to do if already "All rebate IDs", otherwise click Select All.
   * Some IDs → if all are selected, click Select All once to clear, then click each ID.
   * (Assumes Select All toggles – check the first run's screenshot.)
   */
  private async pickRebateIds(ids: string[] | 'ALL'): Promise<void> {
    const trigger = this.loc('filters.rebateId.trigger').first();
    if (await this.isNativeSelect(trigger)) {
      if (ids === 'ALL') await trigger.selectOption({ index: 0 });
      else await trigger.selectOption(ids.map((label) => ({ label })));
      return;
    }
    const isAll = async () => /^\s*all rebate ids/i.test(await trigger.inputValue().catch(async () => trigger.innerText()));
    if (ids === 'ALL' && await isAll()) return;
    await trigger.click();
    const selectAll = isConfigured('filters.rebateId.allOption')
      ? this.loc('filters.rebateId.allOption').locator('visible=true').first()
      : this.optionFor('', /^\s*(select all|all rebate ids)/i, false);
    if (ids === 'ALL') {
      await selectAll.click();
    } else {
      if (await isAll()) await selectAll.click();       // clear the selection first
      for (const id of ids) await this.optionFor('filters.rebateId.option', id, false).click();
    }
    await this.closeList();
  }

  /** Sets the filters (only those provided) and, unless told not to, clicks Apply. Returns seconds taken after Apply. */
  async applyFilters(f: DashboardFilters, clickApply = true): Promise<number> {
    if (f.masterClient) await this.pick('masterClient', f.masterClient);
    if (f.rebateIds) await this.pickRebateIds(f.rebateIds);
    if (f.asOfMonth) await this.pick('asOfMonth', f.asOfMonth);
    if (f.fromQuarter) await this.pick('fromQuarter', f.fromQuarter);
    if (f.toQuarter) await this.pick('toQuarter', f.toQuarter);
    if (!clickApply) return 0;
    const t = Date.now();
    await this.loc('filters.apply').first().click();
    await this.waitUntilReady();
    if (isConfigured('shell.dataLoaded')) await this.loc('shell.dataLoaded').first().waitFor({ state: 'visible', timeout: 90_000 });
    this.tableCache.clear();
    return (Date.now() - t) / 1000;
  }

  async clear(): Promise<void> {
    await this.loc('filters.clear').first().click();
    await this.waitForIdle();
  }

  async filterText(filter: 'masterClient' | 'asOfMonth' | 'fromQuarter' | 'toQuarter'): Promise<string> {
    const el = this.loc(`filters.${filter}.trigger`).first();
    return ((await el.inputValue().catch(() => '')) || (await el.innerText())).trim();   // text boxes keep the choice in their value
  }

  async dataAsOfText(): Promise<string> { return this.textOf('shell.dataAsOf'); }

  // ---------------------------------------------------------------- reading values
  async readText(locatorKey: string): Promise<string> { return this.textOf(locatorKey); }

  async readTable(tableKey: string): Promise<TableRow[]> {
    const k = `table:${tableKey}`;
    if (!this.tableCache.has(k)) this.tableCache.set(k, await DataTable.byKey(this.page, tableKey).read());
    return this.tableCache.get(k)!;
  }

  chart(chartKey: string): ChartPanel { return new ChartPanel(this.page, chartKey); }

  async readViewData(chartKey: string): Promise<TableRow[]> {
    const k = `chart:${chartKey}`;
    if (!this.tableCache.has(k)) this.tableCache.set(k, await this.chart(chartKey).readViewData());
    return this.tableCache.get(k)!;
  }

  /** Locator keys a binding depends on – used to decide "Not configured". */
  static locatorKeysFor(b: UiBinding): string[] {
    if (b.type === 'text') return [b.locator!];
    if (b.type === 'table') return [`tables.${b.table}.root`];
    return [`charts.${b.chart}.root`];
  }

  /** Reads one value for a formulas.yaml UI binding. `rowLabel` replaces row: auto. */
  async readBinding(b: UiBinding, rowLabel?: string): Promise<string | undefined> {
    if (b.tab) await this.selectTab(b.tab as TabName);
    if (b.type === 'text') return this.readText(b.locator!);
    const rows = b.type === 'table' ? await this.readTable(b.table!) : await this.readViewData(b.chart!);
    const label = !b.row || b.row === 'auto' ? rowLabel : b.row;
    if (!label) throw new Error('Binding needs a row label');
    return DataTable.pick(rows, label, b.column!);
  }

  // ---------------------------------------------------------------- export & drill
  async export(kind: 'pdf' | 'ppt'): Promise<{ download: Download; seconds: number }> {
    await this.loc('exportMenu.button').first().click();
    const t = Date.now();
    const [download] = await Promise.all([
      this.page.waitForEvent('download', { timeout: 120_000 }),
      this.loc(`exportMenu.${kind}`).first().click(),
    ]);
    await download.path();
    return { download, seconds: (Date.now() - t) / 1000 };
  }

  async drillIntoBar(chartKey: string, barIndex: number): Promise<number> {
    const t = Date.now();
    const chart = this.chart(chartKey);
    const bars = isConfigured('chartParts.bars') ? undefined : (await this.readViewData(chartKey)).filter((r) => !/^total$/i.test(Object.values(r)[0] ?? '')).length;
    await chart.clickBar(barIndex, bars);
    await this.loc('drill.title').first().waitFor({ state: 'visible' });
    await this.waitForIdle();
    return (Date.now() - t) / 1000;
  }

  async drillBack(): Promise<void> {
    await this.loc('drill.back').first().click();
    await this.waitUntilReady();
  }

  url(): string { return this.page.url(); }

  selector(key: string): string { return selectorFor(key); }
}