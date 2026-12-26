# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional/filters.spec.ts >> Filters @functional >> Values change only after Apply is clicked
- Location: tests/functional/filters.spec.ts:24:3

# Error details

```
Error: Changing a filter without Apply leaves the data unchanged: expected $28M, dashboard showed $118M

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
                  - text: Q3 2026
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
                      - paragraph [ref=e122]: $73.8M
                      - generic [ref=e123]:
                        - paragraph [ref=e124]:
                          - generic [ref=e125]: Rebate IDs
                          - generic [ref=e126]: "4"
                        - paragraph [ref=e127]:
                          - generic [ref=e128]: Net adjustments
                          - generic [ref=e129]: "-$333K"
                        - paragraph [ref=e130]:
                          - generic [ref=e131]: Average per quarter
                          - generic [ref=e132]: $85.3M
                  - generic "Total rebate guarantee" [ref=e133]:
                    - region "Total rebate guarantee" [ref=e138] [cursor=pointer]:
                      - heading [level=3] [ref=e141]:
                        - button "Total rebate guarantee" [ref=e142]
                      - paragraph [ref=e143]: $72.9M
                      - generic [ref=e144]:
                        - paragraph [ref=e145]:
                          - generic [ref=e146]: Invoiced to guarantee ratio
                          - generic [ref=e147]: 101%
                        - paragraph [ref=e148]:
                          - generic [ref=e149]: Guarantee variance
                          - generic [ref=e150]: $822K
                        - paragraph [ref=e151]:
                          - generic [ref=e152]: Guarantee collection variance
                          - generic [ref=e153]: "-$72.4M"
                  - generic "Collected rebates" [ref=e154]:
                    - region "Collected rebates" [ref=e159] [cursor=pointer]:
                      - heading [level=3] [ref=e162]:
                        - button "Collected rebates" [ref=e163]
                      - paragraph [ref=e164]: $10.4M
                      - generic [ref=e165]:
                        - paragraph [ref=e166]:
                          - generic [ref=e167]: "% of Invoiced"
                          - generic [ref=e168]: 14%
                        - paragraph [ref=e169]:
                          - generic [ref=e170]: "% of Guaranteed"
                          - generic [ref=e171]: 14%
                        - paragraph [ref=e172]:
                          - generic [ref=e173]: Remaining rebates
                          - generic [ref=e174]: $73.2M
                  - generic "Paid rebates" [ref=e175]:
                    - region "Paid rebates" [ref=e180] [cursor=pointer]:
                      - heading [level=3] [ref=e183]:
                        - button "Paid rebates" [ref=e184]
                      - paragraph [ref=e185]: $72.9M
                      - generic [ref=e186]:
                        - paragraph [ref=e187]:
                          - generic [ref=e188]: "% Collected"
                          - generic [ref=e189]: 699.3%
                        - paragraph [ref=e190]:
                          - generic [ref=e191]: Due, not yet distributed
                          - generic [ref=e192]: "-$31.7K"
                - tabpanel "Overview" [ref=e193]:
                  - generic "Invoiced, collected and guaranteed by quarter" [ref=e196]:
                    - region "Invoiced, collected and guaranteed by quarter" [ref=e201]:
                      - heading "Invoiced, collected and guaranteed by quarter" [level=3] [ref=e205]
                      - paragraph [ref=e209]: "Invoiced, collected and guaranteed by quarter. Invoiced: 2026Q3 $85,261,397.92. Collected: 2026Q3 $12,080,082.26. Guarantee: 2026Q3 $84,439,625.47"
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
     |                                                                                                                                                                                          ^ Error: Changing a filter without Apply leaves the data unchanged: expected $28M, dashboard showed $118M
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