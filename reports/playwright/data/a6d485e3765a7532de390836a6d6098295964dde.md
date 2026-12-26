# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: functional/filters.spec.ts >> Filters @functional >> Dashboard loads with all four summary cards populated @smoke
- Location: tests/functional/filters.spec.ts:13:3

# Error details

```
TimeoutError: locator.waitFor: Timeout 30000ms exceeded.
Call log:
  - waiting for locator('xpath=(//*[normalize-space(text())="Total invoiced"])[1]/following::*[starts-with(normalize-space(text()),"$") or starts-with(normalize-space(text()),"-$")][1]').first() to be visible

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
  1  | import { Locator, Page, test } from '@playwright/test';
  2  | import { L, TODO_PREFIX } from '../locators/rebate-hub.locators';
  3  | 
  4  | export class LocatorNotConfiguredError extends Error {
  5  |   constructor(public readonly key: string, public readonly description: string) {
  6  |     super(`Locator "${key}" is not configured yet (${description}). Fill it in src/locators/rebate-hub.locators.ts`);
  7  |     this.name = 'LocatorNotConfiguredError';
  8  |   }
  9  | }
  10 | 
  11 | /** Reads a dotted key such as "cards.totalInvoiced.value" from the locator tree. */
  12 | export function selectorFor(key: string, params: Record<string, string> = {}): string {
  13 |   const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], L);
  14 |   if (typeof value !== 'string') throw new Error(`Unknown locator key "${key}"`);
  15 |   if (value.startsWith(TODO_PREFIX)) throw new LocatorNotConfiguredError(key, value.slice(TODO_PREFIX.length));
  16 |   return Object.entries(params).reduce((s, [k, v]) => s.split(`{${k}}`).join(v.replace(/"/g, '\\"')), value);
  17 | }
  18 | 
  19 | export function isConfigured(key: string): boolean {
  20 |   try { selectorFor(key); return true; } catch { return false; }
  21 | }
  22 | 
  23 | /**
  24 |  * Skips the current test with a clear "Not configured" note if any of the
  25 |  * given locator keys are still placeholders.
  26 |  */
  27 | export function requireLocators(...keys: string[]): void {
  28 |   const missing = keys.filter((k) => !isConfigured(k));
  29 |   test.skip(missing.length > 0, `Not configured – locators needed: ${missing.join(', ')}`);
  30 | }
  31 | 
  32 | export abstract class BasePage {
  33 |   constructor(protected readonly page: Page) {}
  34 | 
  35 |   protected loc(key: string, params?: Record<string, string>, within?: Locator): Locator {
  36 |     const sel = selectorFor(key, params);
  37 |     return within ? within.locator(sel) : this.page.locator(sel);
  38 |   }
  39 | 
  40 |   protected async textOf(key: string, within?: Locator): Promise<string> {
  41 |     const el = this.loc(key, undefined, within).first();
> 42 |     await el.waitFor({ state: 'visible' });
     |              ^ TimeoutError: locator.waitFor: Timeout 30000ms exceeded.
  43 |     return (await el.innerText()).trim();
  44 |   }
  45 | 
  46 |   async waitForIdle(): Promise<void> {
  47 |     if (isConfigured('shell.loadingSpinner')) {
  48 |       await this.loc('shell.loadingSpinner').first().waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => undefined);
  49 |     }
  50 |     await this.page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => undefined);
  51 |   }
  52 | }
  53 | 
```