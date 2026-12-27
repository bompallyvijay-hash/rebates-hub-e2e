import { Download, Locator, Page } from '@playwright/test';
import { currentEnv } from '../../config/environments';
import { BasePage, isConfigured, selectorFor } from './BasePage';
import { ChartPanel } from './components/ChartPanel';
import { DataTable, TableRow } from './components/DataTable';
import type { UiBinding } from '../engine/formula-engine';
import { parseAsOf, sameMonth } from '../engine/as-of';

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
  private currentTab: TabName | undefined = 'overview';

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

  /** Forget which tab is open (after something else, e.g. a KPI tile, switched it). */
  forgetTab(): void { this.currentTab = undefined; this.tableCache.clear(); }

  /** Tab names in screen order, and the one that is selected. */
  async tabs(): Promise<{ names: string[]; selected?: string }> {
    const tabs = this.page.getByRole('tab').locator('visible=true');
    const names = (await tabs.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    let selected: string | undefined;
    for (let i = 0; i < await tabs.count(); i++) {
      if ((await tabs.nth(i).getAttribute('aria-selected')) === 'true') selected = (await tabs.nth(i).innerText()).trim();
    }
    return { names, selected };
  }

  /** A KPI tile (cards.<key>.root) and whether it looks highlighted (aria-pressed/selected/current or an active/selected class). */
  tile(cardKey: string): Locator { return this.loc(`cards.${cardKey}.root`).first(); }
  async isTileHighlighted(cardKey: string): Promise<boolean> {
    return this.tile(cardKey).evaluate((el) => {
      const on = (v: string | null) => v === 'true' || v === 'page' || v === 'step';
      if (on(el.getAttribute('aria-pressed')) || on(el.getAttribute('aria-selected')) || on(el.getAttribute('aria-current'))) return true;
      const cls = (n: Element | null) => (n?.getAttribute('class') || '');
      return /\b(active|selected|highlight\w*|is-selected|is-active)\b/i.test(cls(el) + ' ' + cls(el.firstElementChild));
    });
  }

  /** Visible options of a filter's list (opens it, reads, closes it). */
  async filterOptions(filter: 'masterClient' | 'rebateId' | 'asOfMonth' | 'fromQuarter' | 'toQuarter'): Promise<string[]> {
    const trigger = this.loc(`filters.${filter}.trigger`).first();
    if (await this.isNativeSelect(trigger)) return (await trigger.locator('option').allInnerTexts()).map((t) => t.trim());
    await trigger.click();
    const p = this.page;
    const role = filter === 'rebateId' ? 'button' : 'checkbox';
    await p.getByRole(role).locator('visible=true').first().waitFor({ timeout: 15_000 }).catch(() => undefined);
    const items = p.getByRole(role).locator('visible=true');
    const names: string[] = [];
    for (let i = 0; i < await items.count(); i++) {
      const n = ((await items.nth(i).getAttribute('aria-label')) || (await items.nth(i).evaluate((e) => (e.closest('label') || e).textContent || ''))).trim();
      if (n && !/^(select all|apply|clear|close|export|give feedback)$/i.test(n)) names.push(n.replace(/\s+/g, ' '));
    }
    await this.closeList();
    return [...new Set(names)];
  }

  /** The visible error message, if any (shell.errorBanner, or any alert / error-looking text). */
  errorMessage(): Locator {
    const own = isConfigured('shell.errorBanner') ? this.loc('shell.errorBanner') : this.page.getByRole('alert');
    return own.or(this.page.getByText(/something went wrong|unable to (load|retrieve)|could not (load|be)|error (loading|occurred)|try again/i)).locator('visible=true').first();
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
    // The previous "Data as of …" stays on screen while new data loads, so wait until it shows the selected month
    const wantMonth = parseAsOf(f.asOfMonth ?? (await this.filterText('asOfMonth').catch(() => '')));
    const t = Date.now();
    await this.loc('filters.apply').first().click();
    await this.waitUntilReady();
    if (isConfigured('shell.dataLoaded')) await this.loc('shell.dataLoaded').first().waitFor({ state: 'visible', timeout: 90_000 });
    if (wantMonth && isConfigured('shell.dataAsOf')) {
      const until = Date.now() + 90_000;
      while (Date.now() < until && !sameMonth(parseAsOf(await this.dataAsOfText().catch(() => '')), wantMonth)) await this.page.waitForTimeout(250);
    }
    await this.waitForIdle();
    this.tableCache.clear();
    this.currentTab = undefined;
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
  /** The Export menu option for a format: exportMenu.pdf / .ppt, or any visible menu item / button / option named PDF or PowerPoint. */
  exportOption(kind: 'pdf' | 'ppt'): Locator {
    if (isConfigured(`exportMenu.${kind}`)) return this.loc(`exportMenu.${kind}`).locator('visible=true').first();
    const name = kind === 'pdf' ? /\bpdf\b/i : /power\s*point|\bpptx?\b/i;
    const p = this.page;
    return p.getByRole('menuitem', { name }).or(p.getByRole('menuitemradio', { name })).or(p.getByRole('option', { name }))
      .or(p.getByRole('radio', { name })).or(p.getByRole('button', { name })).or(p.getByRole('link', { name })).locator('visible=true').first();
  }

  async openExportMenu(): Promise<void> {
    await this.loc('exportMenu.button').first().click();
  }

  async export(kind: 'pdf' | 'ppt'): Promise<{ download: Download; seconds: number }> {
    await this.openExportMenu();
    const t = Date.now();
    const [download] = await Promise.all([
      this.page.waitForEvent('download', { timeout: 120_000 }),
      this.exportOption(kind).click(),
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

  /** The open drill-down: drill.panel if configured, else the nearest container of the drill-down title that also holds Close. */
  drillPanel(): Locator {
    if (isConfigured('drill.panel')) return this.loc('drill.panel').first();
    const dialog = this.page.getByRole('dialog').locator('visible=true');
    const around = this.loc('drill.title').first().locator('xpath=ancestor::*[.//button[normalize-space()="Close" or @aria-label="Close"]][1]');
    return dialog.or(around).first();
  }

  async drillBack(): Promise<void> {
    await this.loc('drill.back').first().click();
    await this.waitUntilReady();
  }

  url(): string { return this.page.url(); }

  selector(key: string): string { return selectorFor(key); }
}