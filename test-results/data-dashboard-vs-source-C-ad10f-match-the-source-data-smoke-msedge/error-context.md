# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: data/dashboard-vs-source.spec.ts >> Central States – 2 rebate IDs – Q2–Q3 2026 @data @smoke >> Summary cards match the source @data @smoke
- Location: tests/data/dashboard-vs-source.spec.ts:54:7

# Error details

```
Error: Total invoiced: expected 55077237.56, dashboard showed $112M – Allowed ± $500,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Rebate IDs: expected 2, dashboard showed 4 – Allowed ± 1

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Net adjustments: expected -713578.71, dashboard showed -$2.26M – Allowed ± $5,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Average per quarter: expected 27538618.78, dashboard showed $85.8M – Allowed ± $50,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Total rebate guarantee (TRG): expected 48538328.59, dashboard showed $121M – Allowed ± $500,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Invoiced to guarantee ratio: expected 1.134716401655148, dashboard showed 100% – Allowed ± 0.50%

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Guarantee variance: expected 6538908.969999999, dashboard showed -$178K – Allowed ± $500.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Guarantee collection variance: expected -21137606.990000002, dashboard showed -$80.1M – Allowed ± $50,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Collected rebates: expected 27400721.6, dashboard showed $70.0M – Allowed ± $50,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: % of Invoiced: expected 0.49749629454727506, dashboard showed 53% – Allowed ± 0.50%

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: % of Guaranteed: expected 0.5645172051854536, dashboard showed 53% – Allowed ± 0.50%

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Remaining rebates: expected 27676515.96, dashboard showed $79.9M – Allowed ± $50,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Paid rebates: expected 48548593.31, dashboard showed $136M – Allowed ± $500,000.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: % Collected (Paid ÷ Collected): expected 1.7717998094619523, dashboard showed 187.2% – Allowed ± 0.05%

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Due, not yet distributed: expected 14207.84, dashboard showed $76.7K – Allowed ± $50.01

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Total invoiced: expected 55077237.56, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Net adjustments: expected -713578.71, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Original invoices: expected 55790816.27, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Total rebate guarantee (TRG): expected 48538328.59, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Collected rebates: expected 27400721.6, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Previously paid: expected 24698126.42, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: This payment: expected 23850466.89, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Paid rebates: expected 48548593.31, dashboard showed undefined – Row or column not found on the dashboard

expect(received).toBe(expected) // Object.is equality

Expected: "passed"
Received: "failed"
```

```
Error: Due, not yet distributed: expected 14207.84, dashboard showed undefined – Row or column not found on the dashboard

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
                  - tab "Invoiced" [ref=e105] [cursor=pointer]
                  - tab "Rebate Guarantee" [ref=e106] [cursor=pointer]
                  - tab "Collected" [ref=e107] [cursor=pointer]
                  - tab "Paid" [active] [selected] [ref=e108] [cursor=pointer]
                - generic [ref=e111]:
                  - generic "Total invoiced" [ref=e112]:
                    - region "Total invoiced" [ref=e117] [cursor=pointer]:
                      - heading [level=3] [ref=e120]:
                        - button "Total invoiced" [ref=e121]
                      - paragraph [ref=e122]: $156M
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
                      - paragraph [ref=e143]: $156M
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
                      - paragraph [ref=e164]: $83.1M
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
                        - button "Paid rebates" [pressed] [ref=e184]
                      - paragraph [ref=e185]: $156M
                      - generic [ref=e186]:
                        - paragraph [ref=e187]:
                          - generic [ref=e188]: "% Collected"
                          - generic [ref=e189]: 187.2%
                        - paragraph [ref=e190]:
                          - generic [ref=e191]: Due, not yet distributed
                          - generic [ref=e192]: $76.7K
                - tabpanel "Paid" [ref=e193]:
                  - generic [ref=e195]:
                    - generic "Distributions by invoice quarter" [ref=e196]:
                      - region "Distributions by invoice quarter" [ref=e201]:
                        - generic [ref=e204]:
                          - heading "Distributions by invoice quarter" [level=3] [ref=e205]
                          - generic [ref=e206]: "|Click a bar to see year and quarter details."
                        - generic [aria-hidden] [ref=e207] [cursor=pointer]
                        - paragraph [ref=e210]: Distributions by invoice quarter. 2026Q2 $87,435,354.07; 2026Q3 $84,472,503.74
                        - group [ref=e212]:
                          - generic "View data" [ref=e213] [cursor=pointer]
                    - generic "Running standing" [ref=e214]:
                      - region "Running standing" [ref=e219]:
                        - heading "Running standing" [level=3] [ref=e223]
                        - paragraph [ref=e227]: "Running standing. Cumulative paid: 2026Q2 $87,435,354.07; 2026Q3 $171,907,857.81. Cumulative collected: 2026Q2 $79,740,198.36; 2026Q3 $91,820,280.62"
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
                              - rowheader "2026Q2" [ref=e251]
                              - cell "$87,543,718.54" [ref=e252]
                              - cell "$87,569,100.87" [ref=e253]
                              - cell "($133,746.80)" [ref=e254]
                            - row [ref=e255]:
                              - rowheader "2026Q3" [ref=e256]
                              - cell "$84,440,818.47" [ref=e257]
                              - cell "$0.00" [ref=e258]
                              - cell "$84,472,503.74" [ref=e259]
                            - row [ref=e260]:
                              - rowheader "Total" [ref=e261]
                              - cell "$171,984,537.01" [ref=e262]
                              - cell "$87,569,100.87" [ref=e263]
                              - cell "$84,338,756.94" [ref=e264]
                    - generic "Statement by quarter" [ref=e265]:
                      - region "Statement by quarter" [ref=e270]:
                        - heading "Statement by quarter" [level=3] [ref=e273]
                        - table "Statement by quarter" [ref=e275]:
                          - caption [ref=e276]: Statement by quarter
                          - rowgroup [ref=e277]:
                            - row [ref=e278]:
                              - columnheader "Quarter" [ref=e279]
                              - columnheader "Amount due" [ref=e280]
                              - columnheader "Collected" [ref=e281]
                              - columnheader "Distributed" [ref=e282]
                              - columnheader "Undistributed" [ref=e283]
                          - rowgroup [ref=e284]:
                            - row [ref=e285]:
                              - rowheader "2026Q2" [ref=e286]
                              - cell "$87,543,718.54" [ref=e287]
                              - cell "$79,740,198.36" [ref=e288]
                              - cell "$87,435,354.07" [ref=e289]
                              - cell "$108,364.47" [ref=e290]
                            - row [ref=e291]:
                              - rowheader "2026Q3" [ref=e292]
                              - cell "$84,440,818.47" [ref=e293]
                              - cell "$12,080,082.26" [ref=e294]
                              - cell "$84,472,503.74" [ref=e295]
                              - cell "($31,685.27)" [ref=e296]
                            - row [ref=e297]:
                              - rowheader "Total" [ref=e298]
                              - cell "$171,984,537.01" [ref=e299]
                              - cell "$91,820,280.62" [ref=e300]
                              - cell "$171,907,857.81" [ref=e301]
                              - cell "$76,679.20" [ref=e302]
        - generic [ref=e305]:
          - generic [ref=e306]: © Copyright 2026 CVS Caremark. All rights reserved
          - generic [ref=e307]:
            - generic [aria-hidden] [ref=e308]: "|"
            - link "Privacy policy" [ref=e309] [cursor=pointer]:
              - /url: https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#
            - generic [aria-hidden] [ref=e310]: "|"
            - link "Terms & conditions" [ref=e311] [cursor=pointer]:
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
     |                                                                                                                                                                                          ^ Error: Due, not yet distributed: expected 14207.84, dashboard showed undefined – Row or column not found on the dashboard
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