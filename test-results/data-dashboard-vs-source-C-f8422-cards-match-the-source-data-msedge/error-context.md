# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: data/dashboard-vs-source.spec.ts >> Central States – all rebate IDs – Q1–Q3 2026 @data >> Summary cards match the source @data
- Location: tests/data/dashboard-vs-source.spec.ts:54:7

# Error details

```
Error: Total invoiced: expected 333130111.83, dashboard showed $238M – Allowed ± $500,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Total rebate guarantee (TRG): expected 332125999.15, dashboard showed $251M – Allowed ± $500,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Collected rebates: expected 224815719.54, dashboard showed $176M – Allowed ± $500,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Paid rebates: expected 332173757.74, dashboard showed $269M – Allowed ± $500,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Total invoiced: expected 333130111.83, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Net adjustments: expected -5221207.99, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Original invoices: expected 338351319.82, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Total rebate guarantee (TRG): expected 332125999.15, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Collected rebates: expected 224815719.54, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Previously paid: expected 223319781.28, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: This payment: expected 108853976.46, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Paid rebates: expected 332173757.74, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Due, not yet distributed: expected 746200.76, dashboard showed undefined – Row or column not found on the dashboard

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
                  - text: All rebate IDs (6)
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
                  - text: Q1 2026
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
                  - tab "Invoiced" [ref=e105] [cursor=pointer]
                  - tab "Rebate Guarantee" [ref=e106] [cursor=pointer]
                  - tab "Collected" [ref=e107] [cursor=pointer]
                  - tab "Paid" [active] [selected] [ref=e108] [cursor=pointer]
                - generic [ref=e111]:
                  - generic "Total invoiced" [ref=e112]:
                    - region "Total invoiced" [ref=e117] [cursor=pointer]:
                      - heading [level=3] [ref=e120]:
                        - button "Total invoiced" [ref=e121]
                      - paragraph [ref=e122]: $297M
                      - generic [ref=e123]:
                        - paragraph [ref=e124]:
                          - generic [ref=e125]: Rebate IDs
                          - generic [ref=e126]: "6"
                        - paragraph [ref=e127]:
                          - generic [ref=e128]: Net adjustments
                          - generic [ref=e129]: "-$5.22M"
                        - paragraph [ref=e130]:
                          - generic [ref=e131]: Average per quarter
                          - generic [ref=e132]: $111M
                  - generic "Total rebate guarantee" [ref=e133]:
                    - region "Total rebate guarantee" [ref=e138] [cursor=pointer]:
                      - heading [level=3] [ref=e141]:
                        - button "Total rebate guarantee" [ref=e142]
                      - paragraph [ref=e143]: $296M
                      - generic [ref=e144]:
                        - paragraph [ref=e145]:
                          - generic [ref=e146]: Invoiced to guarantee ratio
                          - generic [ref=e147]: 100%
                        - paragraph [ref=e148]:
                          - generic [ref=e149]: Guarantee variance
                          - generic [ref=e150]: $1.00M
                        - paragraph [ref=e151]:
                          - generic [ref=e152]: Guarantee collection variance
                          - generic [ref=e153]: "-$107M"
                  - generic "Collected rebates" [ref=e154]:
                    - region "Collected rebates" [ref=e159] [cursor=pointer]:
                      - heading [level=3] [ref=e162]:
                        - button "Collected rebates" [ref=e163]
                      - paragraph [ref=e164]: $200M
                      - generic [ref=e165]:
                        - paragraph [ref=e166]:
                          - generic [ref=e167]: "% of Invoiced"
                          - generic [ref=e168]: 67%
                        - paragraph [ref=e169]:
                          - generic [ref=e170]: "% of Guaranteed"
                          - generic [ref=e171]: 68%
                        - paragraph [ref=e172]:
                          - generic [ref=e173]: Remaining rebates
                          - generic [ref=e174]: $108M
                  - generic "Paid rebates" [ref=e175]:
                    - region "Paid rebates" [ref=e180] [cursor=pointer]:
                      - heading [level=3] [ref=e183]:
                        - button "Paid rebates" [pressed] [ref=e184]
                      - paragraph [ref=e185]: $296M
                      - generic [ref=e186]:
                        - paragraph [ref=e187]:
                          - generic [ref=e188]: "% Collected"
                          - generic [ref=e189]: 147.8%
                        - paragraph [ref=e190]:
                          - generic [ref=e191]: Due, not yet distributed
                          - generic [ref=e192]: $746K
                - tabpanel "Paid" [ref=e193]:
                  - generic [ref=e195]:
                    - generic "Distributions by invoice quarter" [ref=e196]:
                      - region "Distributions by invoice quarter" [ref=e201]:
                        - generic [ref=e204]:
                          - heading "Distributions by invoice quarter" [level=3] [ref=e205]
                          - generic [ref=e206]: "|Click a bar to see year and quarter details."
                        - generic [aria-hidden] [ref=e207] [cursor=pointer]
                        - paragraph [ref=e210]: Distributions by invoice quarter. 2026Q1 $110,333,206.04; 2026Q2 $112,391,575.01; 2026Q3 $109,448,976.69
                        - group [ref=e212]:
                          - generic "View data" [ref=e213] [cursor=pointer]
                    - generic "Running standing" [ref=e214]:
                      - region "Running standing" [ref=e219]:
                        - heading "Running standing" [level=3] [ref=e223]
                        - paragraph [ref=e227]: "Running standing. Cumulative paid: 2026Q1 $110,333,206.04; 2026Q2 $222,724,781.05; 2026Q3 $332,173,757.74. Cumulative collected: 2026Q1 $104,910,745.26; 2026Q2 $209,028,189.80; 2026Q3 $224,815,719.54"
                        - group [ref=e229]:
                          - generic "View data" [ref=e230] [cursor=pointer]
                    - generic "This payment event" [ref=e231]:
                      - region "This payment event" [ref=e236]:
                        - heading "This payment event" [level=3] [ref=e239]
                        - table "This payment event" [ref=e241]:
                          - caption [ref=e242]: This payment event
                          - rowgroup [ref=e243]:
                            - row [ref=e244]:
                              - columnheader "Invoice quarter" [ref=e245]
                              - columnheader "Amount due" [ref=e246]
                              - columnheader "Previously paid" [ref=e247]
                              - columnheader "This payment" [ref=e248]
                          - rowgroup [ref=e249]:
                            - row [ref=e250]:
                              - rowheader "2026Q1" [ref=e251]
                              - cell "$111,014,484.76" [ref=e252]
                              - cell "$110,462,834.93" [ref=e253]
                              - cell "($129,628.89)" [ref=e254]
                            - row [ref=e255]:
                              - rowheader "2026Q2" [ref=e256]
                              - cell "$112,499,611.78" [ref=e257]
                              - cell "$112,856,946.35" [ref=e258]
                              - cell "($465,371.34)" [ref=e259]
                            - row [ref=e260]:
                              - rowheader "2026Q3" [ref=e261]
                              - cell "$109,405,861.96" [ref=e262]
                              - cell "$0.00" [ref=e263]
                              - cell "$109,448,976.69" [ref=e264]
                            - row [ref=e265]:
                              - rowheader "Total" [ref=e266]
                              - cell "$332,919,958.50" [ref=e267]
                              - cell "$223,319,781.28" [ref=e268]
                              - cell "$108,853,976.46" [ref=e269]
                    - generic "Statement by quarter" [ref=e270]:
                      - region "Statement by quarter" [ref=e275]:
                        - heading "Statement by quarter" [level=3] [ref=e278]
                        - table "Statement by quarter" [ref=e280]:
                          - caption [ref=e281]: Statement by quarter
                          - rowgroup [ref=e282]:
                            - row [ref=e283]:
                              - columnheader "Quarter" [ref=e284]
                              - columnheader "Amount due" [ref=e285]
                              - columnheader "Collected" [ref=e286]
                              - columnheader "Distributed" [ref=e287]
                              - columnheader "Undistributed" [ref=e288]
                          - rowgroup [ref=e289]:
                            - row [ref=e290]:
                              - rowheader "2026Q1" [ref=e291]
                              - cell "$111,014,484.76" [ref=e292]
                              - cell "$104,910,745.26" [ref=e293]
                              - cell "$110,333,206.04" [ref=e294]
                              - cell "$681,278.72" [ref=e295]
                            - row [ref=e296]:
                              - rowheader "2026Q2" [ref=e297]
                              - cell "$112,499,611.78" [ref=e298]
                              - cell "$104,117,444.54" [ref=e299]
                              - cell "$112,391,575.01" [ref=e300]
                              - cell "$108,036.77" [ref=e301]
                            - row [ref=e302]:
                              - rowheader "2026Q3" [ref=e303]
                              - cell "$109,405,861.96" [ref=e304]
                              - cell "$15,787,529.74" [ref=e305]
                              - cell "$109,448,976.69" [ref=e306]
                              - cell "($43,114.73)" [ref=e307]
                            - row [ref=e308]:
                              - rowheader "Total" [ref=e309]
                              - cell "$332,919,958.50" [ref=e310]
                              - cell "$224,815,719.54" [ref=e311]
                              - cell "$332,173,757.74" [ref=e312]
                              - cell "$746,200.76" [ref=e313]
        - generic [ref=e316]:
          - generic [ref=e317]: © Copyright 2026 CVS Caremark. All rights reserved
          - generic [ref=e318]:
            - generic [aria-hidden] [ref=e319]: "|"
            - link "Privacy policy" [ref=e320] [cursor=pointer]:
              - /url: https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#
            - generic [aria-hidden] [ref=e321]: "|"
            - link "Terms & conditions" [ref=e322] [cursor=pointer]:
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
     |                                                                                                                                                                                          ^ Error: Due, not yet distributed: expected 746200.76, dashboard showed undefined – Row or column not found on the dashboard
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