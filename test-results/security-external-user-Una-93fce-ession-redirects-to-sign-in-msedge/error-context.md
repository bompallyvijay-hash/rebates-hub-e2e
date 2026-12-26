# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: security/external-user.spec.ts >> Unauthenticated access @security >> Dashboard URL without a session redirects to sign-in
- Location: tests/security/external-user.spec.ts:72:3

# Error details

```
Error: No dashboard without signing in: expected undefined, dashboard showed https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#/rebate-dashboard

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
              - img [ref=e63] [cursor=pointer]
            - generic [ref=e66]:
              - generic [ref=e67]:
                - generic [ref=e68]: From (Quarter)
                - textbox "From (Quarter)" [ref=e70]:
                  - /placeholder: Select
              - img [ref=e71] [cursor=pointer]
            - generic [ref=e74]:
              - generic [ref=e75]:
                - generic [ref=e76]: To (Quarter)
                - textbox "To (Quarter)" [ref=e78]:
                  - /placeholder: Select
              - img [ref=e79] [cursor=pointer]
            - button "Apply" [ref=e83]
          - status
          - region "Rebates hub"
        - generic [ref=e87]:
          - generic [ref=e88]: © Copyright 2026 CVS Caremark. All rights reserved
          - generic [ref=e89]:
            - generic [aria-hidden] [ref=e90]: "|"
            - link "Privacy policy" [ref=e91] [cursor=pointer]:
              - /url: https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#
            - generic [aria-hidden] [ref=e92]: "|"
            - link "Terms & conditions" [ref=e93] [cursor=pointer]:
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
     |                                                                                                                                                                                          ^ Error: No dashboard without signing in: expected undefined, dashboard showed https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#/rebate-dashboard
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