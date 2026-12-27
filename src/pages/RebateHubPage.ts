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
  /** rebate ID → name shown in the list (the export's Client Name column); the CTE list shows names, not numbers */
  rebateNames?: Record<string, string>;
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
    const role = 'checkbox';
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
   * Rebate ID list (CTE screenshots, 27 Dec 2026): "Select All" / "Clear All" links and one
   * checkbox per rebate ID, labelled with its name. Closed, the box reads "All rebate IDs (6)".
   * ALL      → Select All (it only selects – it does not toggle).
   * Some IDs → Clear All, then tick each ID: by number if the label has it, else by its name
   *            from the export (exact match, because "…//ACSF" is also the start of "…//ACSF, TERM").
   * Afterwards the box text is checked, so a wrong selection stops the test instead of
   * comparing the wrong numbers.
   */
  private async pickRebateIds(ids: string[] | 'ALL', names: Record<string, string> = {}): Promise<void> {
    const trigger = this.loc('filters.rebateId.trigger').first();
    if (await this.isNativeSelect(trigger)) {
      if (ids === 'ALL') await trigger.selectOption({ index: 0 });
      else await trigger.selectOption(ids.map((label) => ({ label })));
      return;
    }
    const boxText = async () => ((await trigger.inputValue().catch(() => '')) || (await trigger.getAttribute('placeholder').catch(() => '')) || (await trigger.innerText().catch(() => ''))).trim();
    const link = (key: string, re: RegExp) => (isConfigured(key) ? this.loc(key) : this.page.getByRole('button', { name: re }).or(this.page.getByRole('link', { name: re })).or(this.page.getByText(re))).locator('visible=true').first();
    await trigger.click();
    if (ids === 'ALL') {
      await link('filters.rebateId.allOption', /^\s*select all\s*$/i).click();
    } else {
      await link('filters.rebateId.clearOption', /^\s*clear all\s*$/i).click();
      for (const id of ids) {
        const p = this.page;
        const byId = p.getByRole('checkbox', { name: id }).or(p.getByRole('button', { name: id })).locator('visible=true').first();
        const name = names[id];
        const byName = name ? p.getByRole('checkbox', { name, exact: true }).or(p.getByText(name, { exact: true })).locator('visible=true').first() : undefined;
        if (await byId.isVisible().catch(() => false)) await byId.click();
        else if (byName && await byName.isVisible().catch(() => false)) await byName.click();
        else throw new Error(`Rebate ID ${id}${name ? ` ("${name}")` : ''} is not in the Rebate ID list – the list shows names, so give the scenario's export (Client Name column) or check the ID`);
      }
    }
    await this.closeList();
    const shown = await boxText();
    if (ids === 'ALL' && shown && !/all rebate ids/i.test(shown)) throw new Error(`Rebate ID box shows "${shown}" after Select All – expected "All rebate IDs (…)"`);
    if (ids !== 'ALL' && /all rebate ids/i.test(shown)) throw new Error(`Rebate ID box still shows "${shown}" – the ${ids.length} rebate ID(s) were not selected`);
  }

  /** Waits until the Total invoiced tile stops changing (new data has replaced the old). */
  private async waitForStableTiles(timeoutMs = 30_000): Promise<void> {
    if (!isConfigured('cards.totalInvoiced.value')) return;
    const read = () => this.loc('cards.totalInvoiced.value').first().innerText({ timeout: 5_000 }).catch(() => '');
    const until = Date.now() + timeoutMs;
    let last = await read();
    while (Date.now() < until) {
      await this.page.waitForTimeout(1_000);
      const now = await read();
      if (now && now === last) return;
      last = now;
    }
  }

  /** Sets the filters (only those provided) and, unless told not to, clicks Apply. Returns seconds taken after Apply. */
  async applyFilters(f: DashboardFilters, clickApply = true): Promise<number> {
    if (f.masterClient) await this.pick('masterClient', f.masterClient);
    if (f.rebateIds) await this.pickRebateIds(f.rebateIds, f.rebateNames);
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
    await this.waitForStableTiles();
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

  /** For a "not found" table / View data value: which columns and rows the table actually has. */
  async whatTableShows(b: UiBinding): Promise<string> {
    if (b.type === 'text') return '';
    try {
      const rows = b.type === 'table' ? await this.readTable(b.table!) : await this.readViewData(b.chart!);
      if (!rows.length) return 'the table has no rows (or no header row was recognised)';
      const cols = Object.keys(rows[0]);
      return `the table has columns [${cols.join(' | ')}] and rows [${rows.map((r) => r[cols[0]]).slice(0, 12).join(', ')}]`;
    } catch (e) {
      return `the table could not be read: ${(e as Error).message.split('\n')[0]}`;
    }
  }

  // ---------------------------------------------------------------- export & drill
  /** The Export menu option for a format: exportMenu.pdf / .ppt ("Export as PDF" / "Export as PPT"), or any visible item named PDF / PowerPoint. */
  exportOption(kind: 'pdf' | 'ppt'): Locator {
    const name = kind === 'pdf' ? /\bpdf\b/i : /power\s*point|\bpptx?\b/i;
    const p = this.page;
    const generic = p.getByRole('menuitem', { name }).or(p.getByRole('menuitemradio', { name })).or(p.getByRole('option', { name }))
      .or(p.getByRole('button', { name })).or(p.getByRole('link', { name }));
    const own = isConfigured(`exportMenu.${kind}`) ? this.loc(`exportMenu.${kind}`).or(generic) : generic;
    return own.locator('visible=true').first();
  }

  async openExportMenu(): Promise<void> {
    await this.loc('exportMenu.button').first().click();
  }

  /** The "Export dashboard as …" dialog (null if the export starts without one). */
  private async exportDialog(): Promise<Locator | null> {
    if (!isConfigured('exportMenu.dialogTitle')) return null;
    const title = this.loc('exportMenu.dialogTitle').locator('visible=true').first();
    if (!(await title.waitFor({ state: 'visible', timeout: 5_000 }).then(() => true).catch(() => false))) return null;
    const role = this.page.getByRole('dialog').locator('visible=true').first();
    if (await role.isVisible().catch(() => false)) return role;
    return title.locator('xpath=ancestor::*[.//*[self::button or @role="button"][normalize-space()="Export"]][1]');
  }

  /**
   * Export → "Export as PDF/PPT" → (dialog) choose Current tab / All tabs → Export → download.
   * `scope` defaults to all tabs.
   */
  async export(kind: 'pdf' | 'ppt', scope: 'all' | 'current' = 'all'): Promise<{ download: Download; seconds: number }> {
    const t = Date.now();
    const downloadP = this.page.waitForEvent('download', { timeout: 180_000 });
    downloadP.catch(() => undefined);
    await this.startExport(kind, scope);
    const download = await downloadP;
    await download.path();
    return { download, seconds: (Date.now() - t) / 1000 };
  }

  /** Clicks through Export → format → (dialog: scope → Export), without waiting for the file. */
  async startExport(kind: 'pdf' | 'ppt', scope: 'all' | 'current' = 'all'): Promise<void> {
    await this.openExportMenu();
    await this.exportOption(kind).click();
    const dialog = await this.exportDialog();
    if (dialog) {
      const radioKey = scope === 'all' ? 'exportMenu.allTabs' : 'exportMenu.currentTab';
      const re = scope === 'all' ? /^\s*all tabs\s*$/i : /^\s*current tab\s*$/i;
      const radio = dialog.getByRole('radio', { name: re }).or(isConfigured(radioKey) ? dialog.locator(this.selector(radioKey)) : dialog.getByText(re)).first();
      await radio.click();
      const confirm = dialog.getByRole('button', { name: /^\s*export\s*$/i }).first();
      await confirm.waitFor({ state: 'visible' });
      for (let i = 0; i < 20 && !(await confirm.isEnabled().catch(() => true)); i++) await this.page.waitForTimeout(250);
      await confirm.click();
    }
  }

  async drillIntoBar(chartKey: string, barIndex: number): Promise<number> {
    const t = Date.now();
    const chart = this.chart(chartKey);
    const bars = isConfigured('chartParts.bars') ? undefined : (await this.readViewData(chartKey)).filter((r) => !/^total$/i.test(Object.values(r)[0] ?? '')).length;
    await chart.clickBar(barIndex, bars);
    // CTE opens the drill-down as its own page (#/…/drill/…); wait for that or the title
    const url = isConfigured('drill.urlPattern') ? this.page.waitForURL((u) => u.toString().includes(selectorFor('drill.urlPattern')), { timeout: 60_000 }) : Promise.reject(new Error('no url'));
    await Promise.any([url, this.loc('drill.title').first().waitFor({ state: 'visible', timeout: 60_000 })]);
    await this.loc('drill.title').first().waitFor({ state: 'visible', timeout: 60_000 });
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