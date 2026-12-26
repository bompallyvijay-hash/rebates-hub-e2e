# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional/filters.spec.ts >> Filters @functional >> Clear resets every filter to its default
- Location: tests/functional/filters.spec.ts:43:3

# Error details

```
TimeoutError: locator.click: Timeout 30000ms exceeded.
Call log:
  - waiting for locator('role=button[name="Clear"s]').first()

```

# Page snapshot

```yaml
- main [ref=e2]:
  - generic [ref=e4]:
    - generic [ref=e8]:
      - link [ref=e10] [cursor=pointer]:
        - /url: /tuf-client-reporting-ui/#/myPBM
        - img "myPBMlogo" [ref=e11]
      - generic [ref=e12]:
        - button "Give feedback" [ref=e14] [cursor=pointer]
        - img "User profile" [ref=e16] [cursor=pointer]
    - generic [ref=e17]:
      - complementary [ref=e18]:
        - navigation "Side navigation menu" [ref=e22]:
          - list [ref=e23]:
            - listitem [ref=e24] [cursor=pointer]:
              - generic [ref=e26]: Rebate Hub
            - listitem [ref=e27] [cursor=pointer]:
              - generic [ref=e32]: Hide Menu
      - main [ref=e33]:
        - generic [ref=e36]:
          - heading "Welcome, Vijaya" [level=1] [ref=e37]
          - region "Rebate filters" [ref=e39]:
            - paragraph [ref=e40]: All fields are required. Make your selections, then choose Apply.
            - generic [ref=e42]:
              - generic [ref=e43]:
                - generic [ref=e44]: Master client
                - textbox "Master client" [ref=e46]:
                  - /placeholder: <Master client>
                  - text: CENTRAL STATES H&W FUND (2254229) · S-2997
              - img [ref=e47] [cursor=pointer]
            - generic [ref=e50]:
              - generic [ref=e51]:
                - generic [ref=e52]: Rebate ID
                - textbox "Rebate ID" [ref=e54]:
                  - /placeholder: Select rebate ID
                  - text: CENTRAL STATES HEALTH FUND //PA ACSF +3 items
              - img [ref=e55] [cursor=pointer]
            - generic [ref=e58]:
              - generic [ref=e59]:
                - generic [ref=e60]: As-of month
                - textbox "As-of month" [ref=e62]:
                  - /placeholder: Select
                  - text: Nov 2026
              - img [ref=e63] [cursor=pointer]
            - generic [ref=e66]:
              - generic [ref=e67]:
                - generic [ref=e68]: From (Quarter)
                - textbox "From (Quarter)" [ref=e70]:
                  - /placeholder: Select
                  - text: Q2 2026
              - img [ref=e71] [cursor=pointer]
            - generic [ref=e74]:
              - generic [ref=e75]:
                - generic [ref=e76]: To (Quarter)
                - textbox "To (Quarter)" [ref=e78]:
                  - /placeholder: Select
                  - text: Q3 2026
              - img [ref=e79] [cursor=pointer]
            - button "Apply" [active] [ref=e83]
          - status
          - region "Rebates hub" [ref=e85]:
            - generic [ref=e87]:
              - generic [ref=e88]:
                - generic [ref=e90]:
                  - heading "Rebates hub" [level=2] [ref=e91]
                  - generic [ref=e92]: Data as of Nov 2026
                - button "Export" [ref=e97]
              - generic [ref=e102]:
                - tablist "Dashboard tabs" [ref=e103]:
                  - tab "Overview" [selected] [ref=e104] [cursor=pointer]
                  - tab "Invoiced" [ref=e105] [cursor=pointer]
                  - tab "Rebate Guarantee" [ref=e106] [cursor=pointer]
                  - tab "Collected" [ref=e107] [cursor=pointer]
                  - tab "Paid" [ref=e108] [cursor=pointer]
                - generic [ref=e111]:
                  - generic "Total invoiced" [ref=e112]:
                    - region "Total invoiced" [ref=e117] [cursor=pointer]:
                      - heading [level=3] [ref=e120]:
                        - button "Total invoiced" [ref=e121]
                      - paragraph [ref=e122]: $172M
                      - generic [ref=e123]:
                        - paragraph [ref=e124]:
                          - generic [ref=e125]: Rebate IDs
                          - generic [ref=e126]: "4"
                        - paragraph [ref=e127]:
                          - generic [ref=e128]: Net adjustments
                          - generic [ref=e129]: "-$2.26M"
                        - paragraph [ref=e130]:
                          - generic [ref=e131]: Average per quarter
                          - generic [ref=e132]: $85.8M
                  - generic "Total rebate guarantee" [ref=e133]:
                    - region "Total rebate guarantee" [ref=e138] [cursor=pointer]:
                      - heading [level=3] [ref=e141]:
                        - button "Total rebate guarantee" [ref=e142]
                      - paragraph [ref=e143]: $172M
                      - generic [ref=e144]:
                        - paragraph [ref=e145]:
                          - generic [ref=e146]: Invoiced to guarantee ratio
                          - generic [ref=e147]: 100%
                        - paragraph [ref=e148]:
                          - generic [ref=e149]: Guarantee variance
                          - generic [ref=e150]: "-$178K"
                        - paragraph [ref=e151]:
                          - generic [ref=e152]: Guarantee collection variance
                          - generic [ref=e153]: "-$80.1M"
                  - generic "Collected rebates" [ref=e154]:
                    - region "Collected rebates" [ref=e159] [cursor=pointer]:
                      - heading [level=3] [ref=e162]:
                        - button "Collected rebates" [ref=e163]
                      - paragraph [ref=e164]: $91.8M
                      - generic [ref=e165]:
                        - paragraph [ref=e166]:
                          - generic [ref=e167]: "% of Invoiced"
                          - generic [ref=e168]: 53%
                        - paragraph [ref=e169]:
                          - generic [ref=e170]: "% of Guaranteed"
                          - generic [ref=e171]: 53%
                        - paragraph [ref=e172]:
                          - generic [ref=e173]: Remaining rebates
                          - generic [ref=e174]: $79.9M
                  - generic "Paid rebates" [ref=e175]:
                    - region "Paid rebates" [ref=e180] [cursor=pointer]:
                      - heading [level=3] [ref=e183]:
                        - button "Paid rebates" [ref=e184]
                      - paragraph [ref=e185]: $172M
                      - generic [ref=e186]:
                        - paragraph [ref=e187]:
                          - generic [ref=e188]: "% Collected"
                          - generic [ref=e189]: 187.2%
                        - paragraph [ref=e190]:
                          - generic [ref=e191]: Due, not yet distributed
                          - generic [ref=e192]: $76.7K
                - tabpanel "Overview" [ref=e193]:
                  - generic "Invoiced, collected and guaranteed by quarter" [ref=e196]:
                    - region "Invoiced, collected and guaranteed by quarter" [ref=e201]:
                      - heading "Invoiced, collected and guaranteed by quarter" [level=3] [ref=e205]
                      - paragraph [ref=e209]: "Invoiced, collected and guaranteed by quarter. Invoiced: 2026Q2 $86,433,057.84; 2026Q3 $85,261,397.92. Collected: 2026Q2 $79,740,198.36; 2026Q3 $12,080,082.26. Guarantee: 2026Q2 $87,433,085.28; 2026Q3 $84,439,625.47"
                      - group [ref=e211]:
                        - generic "View data" [ref=e212] [cursor=pointer]
        - generic [ref=e215]:
          - generic [ref=e216]: © Copyright 2026 CVS Caremark. All rights reserved
          - generic [ref=e217]:
            - generic [aria-hidden] [ref=e218]: "|"
            - link "Privacy policy" [ref=e219] [cursor=pointer]:
              - /url: https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#
            - generic [aria-hidden] [ref=e220]: "|"
            - link "Terms & conditions" [ref=e221] [cursor=pointer]:
              - /url: https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#
```

# Test source

```ts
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
  67  |     await trigger.click();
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
> 143 |     await this.loc('filters.clear').first().click();
      |                                             ^ TimeoutError: locator.click: Timeout 30000ms exceeded.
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
  168 |     return this.tableCache.get(k)!;
  169 |   }
  170 | 
  171 |   /** Locator keys a binding depends on – used to decide "Not configured". */
  172 |   static locatorKeysFor(b: UiBinding): string[] {
  173 |     if (b.type === 'text') return [b.locator!];
  174 |     if (b.type === 'table') return [`tables.${b.table}.root`];
  175 |     return [`charts.${b.chart}.root`];
  176 |   }
  177 | 
  178 |   /** Reads one value for a formulas.yaml UI binding. `rowLabel` replaces row: auto. */
  179 |   async readBinding(b: UiBinding, rowLabel?: string): Promise<string | undefined> {
  180 |     if (b.tab) await this.selectTab(b.tab as TabName);
  181 |     if (b.type === 'text') return this.readText(b.locator!);
  182 |     const rows = b.type === 'table' ? await this.readTable(b.table!) : await this.readViewData(b.chart!);
  183 |     const label = !b.row || b.row === 'auto' ? rowLabel : b.row;
  184 |     if (!label) throw new Error('Binding needs a row label');
  185 |     return DataTable.pick(rows, label, b.column!);
  186 |   }
  187 | 
  188 |   // ---------------------------------------------------------------- export & drill
  189 |   async export(kind: 'pdf' | 'ppt'): Promise<{ download: Download; seconds: number }> {
  190 |     await this.loc('exportMenu.button').first().click();
  191 |     const t = Date.now();
  192 |     const [download] = await Promise.all([
  193 |       this.page.waitForEvent('download', { timeout: 120_000 }),
  194 |       this.loc(`exportMenu.${kind}`).first().click(),
  195 |     ]);
  196 |     await download.path();
  197 |     return { download, seconds: (Date.now() - t) / 1000 };
  198 |   }
  199 | 
  200 |   async drillIntoBar(chartKey: string, barIndex: number): Promise<number> {
  201 |     const t = Date.now();
  202 |     const chart = this.chart(chartKey);
  203 |     const bars = isConfigured('chartParts.bars') ? undefined : (await this.readViewData(chartKey)).filter((r) => !/^total$/i.test(Object.values(r)[0] ?? '')).length;
  204 |     await chart.clickBar(barIndex, bars);
  205 |     await this.loc('drill.title').first().waitFor({ state: 'visible' });
  206 |     await this.waitForIdle();
  207 |     return (Date.now() - t) / 1000;
  208 |   }
  209 | 
  210 |   async drillBack(): Promise<void> {
  211 |     await this.loc('drill.back').first().click();
  212 |     await this.waitUntilReady();
  213 |   }
  214 | 
  215 |   url(): string { return this.page.url(); }
  216 | 
  217 |   selector(key: string): string { return selectorFor(key); }
  218 | }
```