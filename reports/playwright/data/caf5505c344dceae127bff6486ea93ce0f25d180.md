# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional/filters.spec.ts >> Filters @functional >> Charts show only the selected quarters
- Location: tests/functional/filters.spec.ts:76:3

# Error details

```
Error: No quarter outside the selected range in Invoiced trend: expected 2026Q2–2026Q3, dashboard showed $86,433,057.84, $85,261,397.92

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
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
            - button "Apply" [ref=e83]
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
                  - tab "Overview" [ref=e104] [cursor=pointer]
                  - tab "Invoiced" [selected] [ref=e105] [cursor=pointer]
                  - tab "Rebate Guarantee" [ref=e106] [cursor=pointer]
                  - tab "Collected" [ref=e107] [cursor=pointer]
                  - tab "Paid" [ref=e108] [cursor=pointer]
                - generic [ref=e111]:
                  - generic "Total invoiced" [ref=e112]:
                    - region "Total invoiced" [ref=e117] [cursor=pointer]:
                      - heading [level=3] [ref=e120]:
                        - button "Total invoiced" [pressed] [ref=e121]
                      - paragraph [ref=e122]: $170M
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
                      - paragraph [ref=e143]: $170M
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
                      - paragraph [ref=e164]: $90.7M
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
                      - paragraph [ref=e185]: $170M
                      - generic [ref=e186]:
                        - paragraph [ref=e187]:
                          - generic [ref=e188]: "% Collected"
                          - generic [ref=e189]: 187.2%
                        - paragraph [ref=e190]:
                          - generic [ref=e191]: Due, not yet distributed
                          - generic [ref=e192]: $76.7K
                - tabpanel "Invoiced" [ref=e193]:
                  - generic [ref=e195]:
                    - generic "Invoiced trend" [ref=e196]:
                      - region "Invoiced trend" [ref=e201]:
                        - generic [ref=e204]:
                          - heading "Invoiced trend" [level=3] [ref=e205]
                          - generic [ref=e206]: "|Click a bar to see year and quarter details."
                        - generic [aria-hidden] [ref=e207] [cursor=pointer]
                        - paragraph [ref=e210]: "Invoiced trend. Total invoiced: 2026Q2 $86,433,057.84; 2026Q3 $85,261,397.92. Net adjustments: 2026Q2 ($1,925,812.75); 2026Q3 ($332,864.46)"
                        - group [ref=e212]:
                          - generic "View data" [active] [ref=e213] [cursor=pointer]
                          - table [ref=e215]:
                            - rowgroup [ref=e216]:
                              - row [ref=e217]:
                                - columnheader "Year/qtr" [ref=e218]
                                - columnheader "Total invoiced" [ref=e219]
                                - columnheader "Net adjustments" [ref=e220]
                            - rowgroup [ref=e221]:
                              - row [ref=e222]:
                                - rowheader "2026Q2" [ref=e223]
                                - cell "$86,433,057.84" [ref=e224]
                                - cell "($1,925,812.75)" [ref=e225]
                              - row [ref=e226]:
                                - rowheader "2026Q3" [ref=e227]
                                - cell "$85,261,397.92" [ref=e228]
                                - cell "($332,864.46)" [ref=e229]
                    - generic "Invoiced year over year by quarter" [ref=e230]:
                      - region "Invoiced year over year by quarter" [ref=e235]:
                        - heading "Invoiced year over year by quarter" [level=3] [ref=e239]
                        - paragraph [ref=e243]: "Invoiced year over year by quarter. 2023: Q1 No value; Q2 No value; Q3 No value; Q4 No value. 2024: Q1 No value; Q2 No value; Q3 No value; Q4 No value. 2025: Q1 No value; Q2 No value; Q3 No value; Q4 $5,081,442.65. 2026: Q1 $79,898,656.79; Q2 $86,433,057.84; Q3 $85,261,397.92; Q4 No value. A missing value is left as a gap in the chart, not drawn as zero"
                        - group [ref=e245]:
                          - generic "View data" [ref=e246] [cursor=pointer]
                    - generic "Top 10 invoiced by rebate ID" [ref=e247]:
                      - region "Top 10 invoiced by rebate ID" [ref=e252]:
                        - heading "Top 10 invoiced by rebate ID" [level=3] [ref=e256]
                        - paragraph [ref=e260]: Top 10 invoiced by rebate ID. 132681 · CENTRAL STATES HEALTH FUND //PA ACSF CSFMC6 $159,729,942.86; 131320 · CENTRAL STATES HEALTH FUND //PA ACSF $11,663,552.35; 132233 · CENTRAL STATES HEALTH FUND // OPT in PA ACSF $300,502.15; 131344 · CENTRAL STATES HEALTH FUND //PA ACSF TERMED $458.40
                        - group [ref=e262]:
                          - generic "View data" [ref=e263] [cursor=pointer]
                    - generic "Invoiced detail" [ref=e264]:
                      - region "Invoiced detail" [ref=e269]:
                        - heading "Invoiced detail" [level=3] [ref=e272]
                        - table "Invoiced detail" [ref=e274]:
                          - caption [ref=e275]: Invoiced detail
                          - rowgroup [ref=e276]:
                            - row [ref=e277]:
                              - columnheader "Quarter" [ref=e278]
                              - columnheader "Original" [ref=e279]
                              - columnheader "Adjustments" [ref=e280]
                              - columnheader "Adjusted invoices" [ref=e281]
                              - columnheader "Client share of invoices" [ref=e282]
                              - columnheader "Quarter over quarter" [ref=e283]
                              - columnheader "Year over year" [ref=e284]
                          - rowgroup [ref=e285]:
                            - row [ref=e286]:
                              - rowheader "2026Q2" [ref=e287]
                              - cell "$88,358,870.59" [ref=e288]
                              - cell "($1,925,812.75)" [ref=e289]
                              - cell "$86,433,057.84" [ref=e290]
                              - cell "$86,433,057.84" [ref=e291]
                              - cell "8.2%" [ref=e292]
                              - cell [ref=e293]
                            - row [ref=e294]:
                              - rowheader "2026Q3" [ref=e295]
                              - cell "$85,594,262.38" [ref=e296]
                              - cell "($332,864.46)" [ref=e297]
                              - cell "$85,261,397.92" [ref=e298]
                              - cell "$85,261,397.92" [ref=e299]
                              - cell "-1.4%" [ref=e300]
                              - cell [ref=e301]
                            - row [ref=e302]:
                              - rowheader "Total" [ref=e303]
                              - cell "$173,953,132.97" [ref=e304]
                              - cell "($2,258,677.21)" [ref=e305]
                              - cell "$171,694,455.76" [ref=e306]
                              - cell "$171,694,455.76" [ref=e307]
                              - cell [ref=e308]
                              - cell [ref=e309]
        - generic [ref=e312]:
          - generic [ref=e313]: © Copyright 2026 CVS Caremark. All rights reserved
          - generic [ref=e314]:
            - generic [aria-hidden] [ref=e315]: "|"
            - link "Privacy policy" [ref=e316] [cursor=pointer]:
              - /url: https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#
            - generic [aria-hidden] [ref=e317]: "|"
            - link "Terms & conditions" [ref=e318] [cursor=pointer]:
              - /url: https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#
```

# Test source

```ts
  1  | import { TestInfo, expect } from '@playwright/test';
  2  | import { CheckStatus } from '../utils/comparator';
  3  | 
  4  | /** One line in the business report: a value or behaviour that was checked. */
  5  | export interface ValidationCheck {
  6  |   scenarioId?: string;
  7  |   scenarioName?: string;
  8  |   area: string;                 // Invoiced, Rebate Guarantee, Collected, Paid, Security, Performance …
  9  |   kind: 'data' | 'source' | 'functional' | 'security' | 'performance' | 'accessibility';
  10 |   scope?: string;               // card | quarter | rebateId | row | cross
  11 |   metricId?: string;
  12 |   label: string;
  13 |   rowLabel?: string;            // quarter or rebate ID
  14 |   uiSource?: string;            // where on the dashboard the value was read
  15 |   formula?: string;             // formula with the actual numbers
  16 |   ref?: string;                 // requirement / definition id
  17 |   format?: string;
  18 |   expected?: number | string | null;
  19 |   actual?: number | string | null;
  20 |   actualDisplay?: string;       // exactly what the dashboard showed
  21 |   difference?: number | null;
  22 |   tolerance?: number;
  23 |   status: CheckStatus;
  24 |   note?: string;
  25 | }
  26 | 
  27 | export const ATTACHMENT_NAME = 'business-validation';
  28 | 
  29 | export class ValidationRecorder {
  30 |   readonly checks: ValidationCheck[] = [];
  31 | 
  32 |   constructor(private readonly testInfo: TestInfo, private readonly defaults: Partial<ValidationCheck> = {}) {}
  33 | 
  34 |   record(check: ValidationCheck): ValidationCheck {
  35 |     const c = { ...this.defaults, ...check };
  36 |     this.checks.push(c);
  37 |     if (c.status === 'failed') {
> 38 |       expect.soft(c.status, `${c.label}${c.rowLabel ? ` [${c.rowLabel}]` : ''}: expected ${c.expected}, dashboard showed ${c.actualDisplay ?? c.actual}${c.note ? ` – ${c.note}` : ''}`).toBe('passed');
     |                                                                                                                                                                                          ^ Error: No quarter outside the selected range in Invoiced trend: expected 2026Q2–2026Q3, dashboard showed $86,433,057.84, $85,261,397.92
  39 |     }
  40 |     return c;
  41 |   }
  42 | 
  43 |   /** Records a pass/fail for a yes/no behaviour (functional, security). */
  44 |   assert(ok: boolean, check: Omit<ValidationCheck, 'status'>): void {
  45 |     this.record({ ...check, status: ok ? 'passed' : 'failed' });
  46 |   }
  47 | 
  48 |   async flush(): Promise<void> {
  49 |     if (!this.checks.length) return;
  50 |     await this.testInfo.attach(ATTACHMENT_NAME, { body: JSON.stringify(this.checks), contentType: 'application/json' });
  51 |   }
  52 | }
  53 | 
```