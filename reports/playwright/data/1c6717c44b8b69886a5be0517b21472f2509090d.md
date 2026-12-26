# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: unit/login-flow.spec.ts >> a saved session opens the dashboard without signing in again (sessionStorage restored)
- Location: tests/unit/login-flow.spec.ts:51:1

# Error details

```
TimeoutError: locator.click: Timeout 30000ms exceeded.
Call log:
  - waiting for locator('role=textbox[name=/^\\s*master client\\s*$/i]').first()

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - banner [ref=e2]: myInsights powered by myPBM Give feedback
  - navigation [ref=e3]: Rebate HubHide Menu
  - heading "Welcome, Vijaya" [level=1] [ref=e4]
  - paragraph [ref=e5]: All fields are required. Make your selections, then choose Apply.
  - text: Master client
  - button "Select" [ref=e6]
  - text: Rebate ID
  - button "Select" [ref=e7]
  - text: As-of month
  - combobox [ref=e8]:
    - option "Oct 2026" [selected]
    - option "Nov 2026"
  - text: From (Quarter)
  - combobox [ref=e9]:
    - option "Q4 2025" [selected]
    - option "Q1 2026"
  - text: To (Quarter)
  - combobox [ref=e10]:
    - option "Q2 2026" [selected]
    - option "Q3 2026"
  - button "Apply" [ref=e11]
```

# Test source

```ts
  1   | import { Download, Locator, Page } from '@playwright/test';
  2   | import { currentEnv } from '../../config/environments';
  3   | import { BasePage, isConfigured, selectorFor } from './BasePage';
  4   | import { ChartPanel } from './components/ChartPanel';
  5   | import { DataTable, TableRow } from './components/DataTable';
  6   | import type { UiBinding } from '../engine/formula-engine';
  7   | 
  8   | export type TabName = 'overview' | 'invoiced' | 'rebateGuarantee' | 'collected' | 'paid';
  9   | 
  10  | export interface DashboardFilters {
  11  |   masterClient?: string;
  12  |   rebateIds?: string[] | 'ALL';
  13  |   asOfMonth?: string;
  14  |   fromQuarter?: string;
  15  |   toQuarter?: string;
  16  | }
  17  | 
  18  | export class RebateHubPage extends BasePage {
  19  |   private tableCache = new Map<string, TableRow[]>();
  20  |   private currentTab: TabName = 'overview';
  21  | 
  22  |   constructor(page: Page) { super(page); }
  23  | 
  24  |   // ---------------------------------------------------------------- navigation
  25  |   async open(): Promise<number> {
  26  |     const env = currentEnv();
  27  |     const started = Date.now();
  28  |     await this.page.goto(env.baseUrl + env.dashboardPath);
  29  |     // The app redirects to the myPBM (B2C) sign-in page by script when the session is gone.
  30  |     const landed = await Promise.race([
  31  |       this.page.waitForURL(/b2clogin\.com/i, { timeout: 90_000 }).then(() => 'signin' as const),
  32  |       this.loc('shell.dashboardReady').first().waitFor({ state: 'visible', timeout: 90_000 }).then(() => 'app' as const),
  33  |     ]).catch(() => 'app' as const);
  34  |     if (landed === 'signin') {
  35  |       throw new Error('The saved session has expired (redirected to the myPBM sign-in page). Run again with FORCE_LOGIN=true.');
  36  |     }
  37  |     await this.waitUntilReady();
  38  |     this.currentTab = 'overview';
  39  |     return (Date.now() - started) / 1000;
  40  |   }
  41  | 
  42  |   async waitUntilReady(): Promise<void> {
  43  |     await this.waitForIdle();
  44  |     if (isConfigured('shell.dashboardReady')) {
  45  |       await this.loc('shell.dashboardReady').first().waitFor({ state: 'visible', timeout: 90_000 });
  46  |     }
  47  |   }
  48  | 
  49  |   async selectTab(tab: TabName): Promise<void> {
  50  |     if (this.currentTab === tab) return;
  51  |     await this.loc(`tabs.${tab}`).first().click();
  52  |     await this.waitForIdle();
  53  |     this.currentTab = tab;
  54  |     this.tableCache.clear();
  55  |   }
  56  | 
  57  |   // ---------------------------------------------------------------- filters
  58  |   /**
  59  |    * Picks a dropdown value. CTE (recording 26 Dec 2026): the filter is a text box that
  60  |    * opens a list of checkboxes; the option is ticked, then the list is closed.
  61  |    * A native <select> also works (no option locator needed).
  62  |    */
  63  |   private async pick(filter: 'masterClient' | 'asOfMonth' | 'fromQuarter' | 'toQuarter', text: string): Promise<void> {
  64  |     const trigger = this.loc(`filters.${filter}.trigger`).first();
  65  |     if (await this.isNativeSelect(trigger)) { await trigger.selectOption({ label: text }); return; }
  66  |     if ((await trigger.inputValue().catch(() => '')).trim().toLowerCase().startsWith(text.toLowerCase())) return; // already chosen
> 67  |     await trigger.click();
      |                   ^ TimeoutError: locator.click: Timeout 30000ms exceeded.
  68  |     const option = this.optionFor(`filters.${filter}.option`, text, false);
  69  |     await option.click();
  70  |     await this.closeList();
  71  |   }
  72  | 
  73  |   private async closeList(): Promise<void> {
  74  |     await this.page.keyboard.press('Escape');
  75  |     if (isConfigured('filters.closeList')) await this.loc('filters.closeList').first().click({ trial: false }).catch(() => undefined);
  76  |   }
  77  | 
  78  |   private async isNativeSelect(el: Locator): Promise<boolean> {
  79  |     return (await el.evaluate((n) => n.tagName).catch(() => '')) === 'SELECT';
  80  |   }
  81  | 
  82  |   private optionFor(key: string, text: string | RegExp, exact: boolean): Locator {
  83  |     if (typeof text === 'string' && key && isConfigured(key)) {
  84  |       // 'role=checkbox[name="{text}"]' → that role whose name CONTAINS the text (ignoring case),
  85  |       // so "CENTRAL STATES H&W FU" finds "CENTRAL STATES H&W FU (1008822)"
  86  |       const m = selectorFor(key).match(/^role=([a-z]+)\[name="\{text\}"\]$/);
  87  |       const loc = m ? this.page.getByRole(m[1] as Parameters<Page['getByRole']>[0], { name: text, exact }) : this.loc(key, { text });
  88  |       return loc.locator('visible=true').first();
  89  |     }
  90  |     const p = this.page;
  91  |     return p.getByRole('checkbox', { name: text, exact })
  92  |       .or(p.getByRole('option', { name: text, exact }))
  93  |       .or(p.getByRole('menuitemcheckbox', { name: text, exact }))
  94  |       .locator('visible=true').first();
  95  |   }
  96  | 
  97  |   /**
  98  |    * Rebate ID list (recording): one button per ID plus "Select All"; the box shows
  99  |    * "All rebate IDs (6)" when everything is selected.
  100 |    * ALL      → nothing to do if already "All rebate IDs", otherwise click Select All.
  101 |    * Some IDs → if all are selected, click Select All once to clear, then click each ID.
  102 |    * (Assumes Select All toggles – check the first run's screenshot.)
  103 |    */
  104 |   private async pickRebateIds(ids: string[] | 'ALL'): Promise<void> {
  105 |     const trigger = this.loc('filters.rebateId.trigger').first();
  106 |     if (await this.isNativeSelect(trigger)) {
  107 |       if (ids === 'ALL') await trigger.selectOption({ index: 0 });
  108 |       else await trigger.selectOption(ids.map((label) => ({ label })));
  109 |       return;
  110 |     }
  111 |     const isAll = async () => /^\s*all rebate ids/i.test(await trigger.inputValue().catch(async () => trigger.innerText()));
  112 |     if (ids === 'ALL' && await isAll()) return;
  113 |     await trigger.click();
  114 |     const selectAll = isConfigured('filters.rebateId.allOption')
  115 |       ? this.loc('filters.rebateId.allOption').locator('visible=true').first()
  116 |       : this.optionFor('', /^\s*(select all|all rebate ids)/i, false);
  117 |     if (ids === 'ALL') {
  118 |       await selectAll.click();
  119 |     } else {
  120 |       if (await isAll()) await selectAll.click();       // clear the selection first
  121 |       for (const id of ids) await this.optionFor('filters.rebateId.option', id, false).click();
  122 |     }
  123 |     await this.closeList();
  124 |   }
  125 | 
  126 |   /** Sets the filters (only those provided) and, unless told not to, clicks Apply. Returns seconds taken after Apply. */
  127 |   async applyFilters(f: DashboardFilters, clickApply = true): Promise<number> {
  128 |     if (f.masterClient) await this.pick('masterClient', f.masterClient);
  129 |     if (f.rebateIds) await this.pickRebateIds(f.rebateIds);
  130 |     if (f.asOfMonth) await this.pick('asOfMonth', f.asOfMonth);
  131 |     if (f.fromQuarter) await this.pick('fromQuarter', f.fromQuarter);
  132 |     if (f.toQuarter) await this.pick('toQuarter', f.toQuarter);
  133 |     if (!clickApply) return 0;
  134 |     const t = Date.now();
  135 |     await this.loc('filters.apply').first().click();
  136 |     await this.waitUntilReady();
  137 |     if (isConfigured('shell.dataLoaded')) await this.loc('shell.dataLoaded').first().waitFor({ state: 'visible', timeout: 90_000 });
  138 |     this.tableCache.clear();
  139 |     return (Date.now() - t) / 1000;
  140 |   }
  141 | 
  142 |   async clear(): Promise<void> {
  143 |     await this.loc('filters.clear').first().click();
  144 |     await this.waitForIdle();
  145 |   }
  146 | 
  147 |   async filterText(filter: 'masterClient' | 'asOfMonth' | 'fromQuarter' | 'toQuarter'): Promise<string> {
  148 |     const el = this.loc(`filters.${filter}.trigger`).first();
  149 |     return ((await el.inputValue().catch(() => '')) || (await el.innerText())).trim();   // text boxes keep the choice in their value
  150 |   }
  151 | 
  152 |   async dataAsOfText(): Promise<string> { return this.textOf('shell.dataAsOf'); }
  153 | 
  154 |   // ---------------------------------------------------------------- reading values
  155 |   async readText(locatorKey: string): Promise<string> { return this.textOf(locatorKey); }
  156 | 
  157 |   async readTable(tableKey: string): Promise<TableRow[]> {
  158 |     const k = `table:${tableKey}`;
  159 |     if (!this.tableCache.has(k)) this.tableCache.set(k, await DataTable.byKey(this.page, tableKey).read());
  160 |     return this.tableCache.get(k)!;
  161 |   }
  162 | 
  163 |   chart(chartKey: string): ChartPanel { return new ChartPanel(this.page, chartKey); }
  164 | 
  165 |   async readViewData(chartKey: string): Promise<TableRow[]> {
  166 |     const k = `chart:${chartKey}`;
  167 |     if (!this.tableCache.has(k)) this.tableCache.set(k, await this.chart(chartKey).readViewData());
```