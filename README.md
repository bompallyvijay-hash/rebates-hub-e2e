# Rebates Hub – Test Automation Framework

Playwright + TypeScript framework for the **myInsights Rebates Hub (Rebate Executive Dashboard)**.

It signs in with the emailed one-time passcode, compares every dashboard value with the **Rx Navigator Excel export** using formulas you can edit, runs the functional, security and performance scenarios from the test strategy, and produces a **business-ready report** (HTML dashboard and Excel workbook).

| What | Where |
|---|---|
| Environments (qa, qa1, dev1, cte, cte1) | `config/environments.ts` |
| Formulas: what each dashboard value should be | `config/formulas.yaml` |
| Where each value is in the Excel export | `config/column-mapping.yaml` |
| Test scenarios (client, filters, source file, env) | `config/scenarios.yaml` |
| Agreed UI text from Figma (titles, legends) | `config/ui-expectations.yaml` |
| Locators (**fill these in**) | `src/locators/rebate-hub.locators.ts` |
| Users | `.env.<env>` (written by `bash setup.sh`) – **no passwords in it** |
| Passwords | macOS Keychain, or Windows Credential Manager (saved by `bash setup.sh`) |
| Business report | `reports/business/index.html` and `.xlsx` |

**New here? Follow section 1: `bash setup.sh`, then `bash run.sh`.**

---

## 1. Quick start (Mac) – 4 steps, no commands to remember

**Step 1 – Unzip** `rebates-hub-e2e.zip` (double-click it in Finder). Keep any Excel exports handy.

**Step 2 – Open Terminal in the project folder.** Either:
- In VS Code: **File → Open Folder…** → choose `rebates-hub-e2e`, then **Terminal → New Terminal**, or
- In Finder: right-click the `rebates-hub-e2e` folder → **New Terminal at Folder**.

The Terminal prompt should end with `rebates-hub-e2e %`.

**Step 3 – Run the setup (once, about 5 minutes):**
```
bash setup.sh
```
It installs Node.js packages and the browser, then asks:
1. which environment (qa, qa1, dev1, cte, cte1)
2. your myPBM email and password. The password is not shown as you type. It's saved in your computer's password store (macOS Keychain, or Windows Credential Manager), **not** in `.env.<env>`, so that file is safe to show in a demo.
3. an external (client) user, if you have one. Press Enter to skip.
4. whether to copy the Rx Navigator exports it finds in Downloads into `data/source`

It ends with a quick offline self-test. Run `bash setup.sh` again anytime to change settings or add another environment.

**Step 4 – Run tests from the menu:**
```
bash run.sh
```
```
  1) Sign in – internal user   (browser opens)
  2) Sign in – external user   (browser opens; type the emailed code IN THE BROWSER)
  3) Run everything (all tabs, all user stories)
  4) Data checks – all tabs (dashboard values vs the Rx Navigator export)
  5) Data checks – choose tabs
  6) User stories – choose stories
  7) Role checks (asks which role each user has now)
  8) Quick smoke test
  9) Open the business report of the last run
  e) Show expected values from the Excel (no browser)
```
For your first run, choose **1** and watch the sign-in. The internal user is not asked for a code. For the external user (**2**), when Terminal shows `TYPE THE 6-DIGIT CODE … INTO THE BROWSER`, type the code from the email into the browser's Verification Code box and click **Verify code**; the script then continues by itself. Then run `bash run.sh` again and choose **3**. The sign-in is reused for 30 minutes.

### If something goes wrong
| You see | Do this |
|---|---|
| `The test packages are not installed in this folder yet` | `bash setup.sh` (needed again after every fresh unzip) |
| `Setup has not been run in this folder yet` | `bash setup.sh` |
| `No such file or directory: setup.sh` | Terminal isn't in the project folder; redo step 2 |
| Tests show as **skipped** | The users or passwords for that environment are missing – run `bash setup.sh` again (answer **n** to "keep them") |
| `no Excel yet` / `No source Excel for as-of …` | drag the Rx Navigator export into the `data/source` folder (Finder) |
| `The saved session has expired` | `bash run.sh` → **1** |
| `npm install failed` | the company network may need its npm registry: ask a developer for the URL, run `npm config set registry <URL>`, then `bash setup.sh` |

Everything in sections 2 onwards is optional detail for people changing the framework (formulas, scenarios, locators, CI).


### Internal and external user

The application is tested as both kinds of user:

| User | Sign-in | Settings in `.env.<env>` |
|---|---|---|
| **Internal** | email + password, **no code** | `INTERNAL_USERNAME` (password in the password store) |
| **External** (client) | email + password + **the emailed code, typed by you in the browser** | `EXTERNAL_USERNAME`, `EXTERNAL_CLIENTS` (password in the password store) |

When you run tests (`bash run.sh` → 3, 4, 5, 6 or 8), the menu asks **Run as: 1) internal 2) external 3) both**.
- **Both** runs every dashboard test twice, once per user. The report labels each test "· internal user" or "· external user".
- **External** sign-in happens only when the external user is selected, and the session is reused for 30 minutes.
- **Clients mapped to the external user:** list them in `.env.<env>`, separated by `;` – the start of each name is enough:
  ```
  EXTERNAL_CLIENTS='CENTRAL STATES H&W FU; HUNTINGTON INGALLS INDUSTRIES INC; SHARP HEALTH PLAN'
  ```
  The entitlement test (1045) passes only if the Master client list shows **every** client on this list and **no other**. When the mapping changes, edit this line (or run `bash setup.sh`). The older `EXTERNAL_ALLOWED_CLIENT` setting still works for a single client.
- **User-specific tests:** entitlements (TLFSIMUP-1045) and the external export check (606 AC6) run only as the external user. The role checks (1051) run for each user with its current role.
- **Data checks:** each data scenario lists its users in `config/scenarios.yaml` (`users: [internal, external]`).

### What the tests cover (user stories)

Each test belongs to a Jira story and names the acceptance criteria it proves. The full list, including what is manual or planned for later, is in `config/stories.yaml`.

| Folder | What it checks |
|---|---|
| `tests/tabs/` | Dashboard values vs the Rx Navigator export, tab by tab: KPI tiles, Overview, Invoiced, Rebate Guarantee, Collected, Paid (TLFSIMUP-427–431, 234 AC4) |
| `tests/stories/TLFSIMUP-234-…` | Tabs, default tab, KPI tiles on every tab, tile opens and highlights its tab, Pending metrics, export contains every tab |
| `tests/stories/TLFSIMUP-606-…` | Export to PDF / PowerPoint: options, file contents (client, period, as-of, KPIs), failed export, external user's export |
| `tests/stories/TLFSIMUP-222-223-…` | "Data as of" on every tab and in drill-downs, complete months only, 17 quarters, changing the As-of month |
| `tests/stories/TLFSIMUP-224-…` | Drill-down from a quarter to rebate IDs, adds up to the bar, Close keeps the selections |
| `tests/stories/TLFSIMUP-1080-…` | Load / Apply / tab-switch times against the story's targets |
| `tests/stories/TLFSIMUP-238-…` | A failed data request shows a message and the dashboard recovers |
| `tests/stories/TLFSIMUP-1045-…` | External user sees and receives only their own client; internal pages refused |
| `tests/stories/TLFSIMUP-1051-…` | The current role of each user allows exactly what `config/roles.yaml` says |

**Choosing what to run** (`bash run.sh`):
- **4 / 5:** data checks for all tabs, or only the tabs you pick (e.g. just Paid).
- **6:** pick user stories from a list.
- **7:** role checks. It asks which role each user has *right now* (saved as `INTERNAL_ROLE` / `EXTERNAL_ROLE` in `.env.<env>`). Change the role in the admin tool, then run 7 again.

**Expected wording and targets** (`config/ui-expectations.yaml`): tab names and order, which tab each tile opens, the Pending metrics, the "Data as of" wording (the story's "Data through:" wording is pending UX), 17 quarters, and the performance targets (15–20 s target, fails above 60 s).

**The business report** (`bash run.sh` → 9) shows:
- the overall result
- **User story coverage**: every acceptance criterion as Met / Not met / Not run / Manual / Later, and which tests checked it
- each test as numbered plain-English steps with ✓ / ✗, the values checked in each step, and a screenshot of any failed step

The Excel copy has the same in its *User stories* and *Steps* sheets.

**Adding a test for a new story:**
1. Add the story and its criteria to `config/stories.yaml`.
2. Copy a file in `tests/stories/`.
3. Write each step as `steps.run('What the user does → what must happen', async () => { … }, { criteria: ['TLFSIMUP-xxx AC1'] })`.

**Self-test without CTE:** `npm run selftest:stories` runs every story test against an offline copy of the dashboard and produces a sample report. Use it after changing the framework.

## 2. Running tests

```bash
npm run test:qa1                     # everything for QA1
npm run test:cte -- --grep @smoke    # smoke set on CTE
TEST_ENV=cte npm run test:data       # data validation only
TEST_ENV=qa  npm run test:functional
TEST_ENV=cte npm run test:security   # needs the external user
TEST_ENV=cte npm run test:perf
TEST_ENV=cte npm run test:a11y       # accessibility (out of scope for the Dec-15 pilot)
HEADLESS=false npm run test:qa1      # watch the browser
BROWSERS=msedge,chromium npm run test:cte   # several browsers
```

On Windows PowerShell, set variables like this: `$env:TEST_ENV="cte"; npx playwright test`.

| Tag | Covers |
|---|---|
| `@smoke` | Quick health check: dashboard loads, cards consistent across tabs, one data scenario |
| `@data` | Dashboard vs Rx Navigator Excel (cards, per quarter, per rebate ID, source integrity) |
| `@functional` | Filters, Apply/Clear, tabs, charts, drill-down, export, empty state |
| `@security` | External-user isolation, forbidden pages, API tampering, logout, no-session access |
| `@perf` | Load/apply/drill/export timings vs the SLA in `.env` |
| `@a11y` | WCAG 2.1 AA scan (axe) |

### Running a single test (or a few)

The `bash run.sh` menu is for everyday runs. To run just one test, for example one you've just added, use any of these:

**1. In VS Code: click ▶ next to the test (easiest)**
- Install the **Playwright Test for VS Code** extension (Extensions → search "Playwright", by Microsoft).
- Every `test(...)` in a file then gets a green ▶ in the margin. The **Testing** panel (flask icon) lists all tests with a search box.
- Click ▶ to run that test only.
- So the extension uses your environment's settings, put `TEST_ENV=cte` (or qa, qa1, …) in a `.env` file in the project folder.

**2. From Terminal: by name, file or line**
```bash
# every test whose title contains these words
TEST_ENV=cte npx playwright test -g "failed export"

# one file
TEST_ENV=cte npx playwright test tests/stories/TLFSIMUP-606-export.spec.ts

# one test, by the line number where it starts
TEST_ENV=cte npx playwright test tests/stories/TLFSIMUP-606-export.spec.ts:92

# as one user only, with the browser visible
TEST_ENV=cte TEST_USERS=internal npx playwright test -g "failed export" --headed
```

**3. Tag your test and run the tag.** Add your own tag to the title, e.g. `@mine` or the story number:
```ts
test(`Export file name contains the client @story-TLFSIMUP-606 @mine`, async ({ hub, steps }) => { … });
```
```bash
TEST_ENV=cte npx playwright test -g "@mine"
```

**4. Playwright's point-and-click runner**
```bash
TEST_ENV=cte npx playwright test --ui
```
This opens a window listing every test with a filter box. Click a test to run it and step through it with before-and-after screenshots.

However you run a test, the business report (`bash run.sh` → 9) shows the result as usual. If you haven't signed in within the last 30 minutes, the sign-in runs first. For the external user, you type the emailed code into the browser.

### Reports

After every run:

- **`reports/business/index.html`** is for business and stakeholders. It shows an overall verdict, KPI tiles, pass-rate donut, results by area, data accuracy per scenario, an *Issues to review* table (expected vs dashboard, difference, formula with the real numbers) and every check, searchable and filterable. It's a single file, so you can email it or print it to PDF (failed tests open automatically when printing).
- **`reports/business/Rebates-Hub-Test-Results.xlsx`** has Summary, *Value checks* (every value with formula, expected, shown, result) and Tests sheets.
- **`reports/playwright/`** is the standard Playwright report for engineers, with traces, videos and screenshots (`npm run report`).
- **`reports/junit/results.xml`** is for CI.

`npm run report:business` opens the business report. A sample made from synthetic data is in `docs/sample-business-report/`.

Tests whose locators aren't filled in yet show as **Not run – not configured**, not as failures. Coverage grows as you add locators.

---

## 3. Sign-in and the verification code

`tests/setup/auth.setup.ts` signs in once per user role and saves the session to `.auth/<env>-<role>.json` (cookies) and `.auth/<env>-<role>.session.json` (the app's sessionStorage, where the sign-in token may live). Sessions younger than `AUTH_REUSE_MINUTES` (default 30) are reused, so reruns don't ask for a new code. Set `FORCE_LOGIN=true` to sign in again. If a saved session has expired, tests stop with "The saved session has expired … run again with FORCE_LOGIN=true".

**The myPBM sign-in (Azure AD B2C, `ngamypbmnonprod.b2clogin.com`)**: opening the dashboard redirects there.

| Screen | What happens |
|---|---|
| Sign In – Email Address | the script types the user's email and clicks **Sign In** |
| Sign In – Password | the script types the password and clicks **Sign In** |
| Verification Required | the script clicks **Send verification code** |
| Verification Code | **you** type the emailed code into the browser and click **Verify code**. Terminal shows `>>> TYPE THE 6-DIGIT CODE … INTO THE BROWSER` and the script waits (up to `OTP_TIMEOUT_SECONDS`, default 300) |
| Email address verified | the script clicks **Continue** → myInsights → Rebates Hub |

**No mailbox is ever read.** The framework has no Gmail or IMAP access, stores no mailbox credentials and never sees the code. Internal users who aren't asked for a code (no verification screen) go straight through. Each step looks at which screen is showing before acting, so skipped screens are fine. A sign-in error (wrong password, wrong code) stops the run with that message.

Because a person types the code, sign-in needs someone at the screen (`HEADLESS=false`). After that, test runs reuse the saved session for 30 minutes without asking again.

**Offline self-test:** `npm run test:unit` also runs `tests/unit/login-flow.spec.ts`, which drives a local copy of these screens (and a mini dashboard) to prove the sign-in steps, session reuse, filters and the screenshot-based locators. No real account is used.

Use test accounts in non-production environments only.

### Where passwords are kept (safe for demos)

`.env.<env>` holds user names and settings only. `bash setup.sh` saves the passwords in the computer's own password store:

| Computer | Store | How to see or remove them |
|---|---|---|
| Mac | macOS Keychain | Keychain Access app → search **rebates-hub-e2e** (one entry per environment and user, e.g. `cte-external`) |
| Windows | Windows Credential Manager | Control Panel → Credential Manager → Windows Credentials → **rebates-hub-e2e:cte-external** |

- Run `bash setup.sh` on Windows from **Git Bash** (installed with Git for Windows). The passwords are saved through Windows' own credential service; nothing extra is installed.
- If an older `.env.<env>` still has `INTERNAL_PASSWORD=` / `EXTERNAL_PASSWORD=` lines, run `bash setup.sh` and answer **Y** to keep the settings: the passwords are moved into the store and removed from the file.
- To change a password, run `bash setup.sh` and answer **n** to "keep them".
- `INTERNAL_PASSWORD` / `EXTERNAL_PASSWORD` set as environment variables still take priority – that's how CI secrets work (see CI below).
- Check what's stored (it never prints the password): `npx ts-node -T scripts/keychain.ts status cte`

## 4. Formulas – changing or adding what is validated

Everything the data tests check is in **`config/formulas.yaml`**. No TypeScript changes are needed.

```yaml
  totalRebateGuarantee:
    label: Total rebate guarantee (TRG)
    area: Rebate Guarantee
    expression: guaranteeGross + rebateCredit        # uses other metrics
    format: currency
    ui:
      - { type: text,  locator: cards.totalRebateGuarantee.value }                          # the card
      - { type: table, table: statementByQuarter, column: Amount due, row: Total, tab: paid }  # and the table total

  guaranteeGross:
    helper: true                                      # calculated, not shown in the UI
    aggregate: { fn: sum, column: guarantee }         # column key from column-mapping.yaml
```

- **`aggregate`** computes from Excel rows. `fn` can be `sum`, `count`, `countDistinct`, `min`, `max` or `avg`. Add `source: guaranteeSummary` for the Guarantee Summary tab, and `where: { poolType: Retail }` to filter rows.
- **`expression`** is any arithmetic on other metrics, plus `safeDiv(a,b)` (empty when b = 0), `round(x,n)`, `abs`, `min`, `max` and `cond ? a : b`.
- **`scope`** is `card` (whole selection), `quarter` (each invoice quarter) or `rebateId` (each rebate ID). In quarter formulas, `prev_<metric>` is the previous quarter and `ly_<metric>` is the same quarter last year (used for QoQ and YoY).
- **`ui`** lists one or more places where the dashboard shows the value: a `text` element, a `table` cell, or a chart's `viewData` table. Use `row: auto` for the quarter or rebate ID being checked.
- **`tolerance`** is extra allowance. Rounded displays are handled automatically: `$53.3M` passes for any value that rounds to 53.3M, and `107%` passes for 106.5–107.5%.
- **`rowChecks`** run on every source row before comparing (e.g. *Orig Invoice + Adjustment = Adjusted Invoice*), so a bad export is caught first.

To check a formula change without a browser, run `npm run expected -- <scenario id>`. It prints every expected value together with its working, for example: `Σ clientInvoice [M (Invoice)] over 4 rows = 53,330,826.85`.

If Rx Navigator renames or moves a column, update `config/column-mapping.yaml`. Columns are found by header text first and by column letter as a fallback.

---

## 5. Scenarios – adding a client, period or environment

Add an entry to `config/scenarios.yaml`:

```yaml
  - id: SHARP-ALL-2025Q4
    name: Sharp Health Plan – all rebate IDs – 2025Q4
    envs: [cte, cte1]
    user: internal                     # or external
    filters: { masterClient: SHARP HEALTH PLAN, rebateIds: ALL, asOfMonth: Nov 2026, fromQuarter: Q4 2025, toQuarter: Q4 2025 }
    source:  { file: Sharp ... Historical Data.xlsx, rebateIds: ALL, fromQuarter: 2025Q4, toQuarter: 2025Q4 }
    scopes:  [card, quarter, rebateId]
```

Each scenario generates its own tests and its own row in the business report.

---

### How the Excel rows are chosen: as-of month, then quarters, then rebate IDs

1. **As-of month → which file.** The dashboard's *As-of month* is a monthly snapshot ("Data as of Nov 2026"), and Rx Navigator exports one file per snapshot. Write `{asOf}` where the month goes in `source.file` and the file for `filters.asOfMonth` is picked automatically (Nov 2026 → `…Nov2026…`). Keep one export per month in `data/source`.
2. **The month is proven, not assumed.** The month is read from the file name and from the title rows above the column headers. The report shows the result as the check *Source file is the selected as-of month*. If they disagree with the dashboard selection, the scenario fails with e.g. "Dashboard is set to Nov 2026 but file name says Oct 2026" and no values are compared against the wrong snapshot. If the file doesn't state its month, the check shows as *info*.
3. **Dashboard side.** After Apply, *Data as of …* on the dashboard must show the selected month.
4. **Quarters and rebate IDs → which rows.** Rows whose *Inv Qtr* (column F) is between `fromQuarter` and `toQuarter`, and whose Rebate ID is in `rebateIds`, are used. Previous-quarter and last-year rows are read separately for QoQ / YoY.
5. **Several months in one workbook?** Map its as-of column as `filterColumns.asOfMonth` in `config/column-mapping.yaml`. Rows from other months are then left out first.

`npm run expected -- <scenario id>` prints which file was picked, the as-of check result, and the quarters used.

## 6. Locators

**Already filled from the CTE screenshots (20 Dec 2026):** the whole sign-in, filter dropdowns (by their labels), tabs, the 4 KPI cards and all their values, all 11 chart panels and their "View data" tables, the 4 data tables, Apply and Export. They find elements by the text on screen (labels, titles, button names), so they work without test ids but will break if the wording changes. When you have the real elements, replace any of them.

Dropdown options need no locator if the dropdown is a native `<select>` or uses standard `option` roles; otherwise fill `filters.*.option`.

**Still TODO:** dropdown options (only if the default doesn't work), drill-down tiles, Export PDF / PPT options, pagination buttons, user menu / logout, external (Apigee) login, loading spinner, error and empty states.

Open `src/locators/rebate-hub.locators.ts`. Every `TODO('…')` describes the element to target. You can use any Playwright selector, for example `[data-testid="…"]` (best; ask the developers to add these), `role=button[name="Apply"]`, `text=…` or `xpath=…`. Use `{text}` where an option label is injected at run time, e.g. `role=option[name="{text}"]`.

Start with these, in order: `login.*`, `shell.dashboardReady`, `filters.*`, `cards.*`. With those in place, the smoke and card data tests run. Tables and charts unlock the per-quarter and per-rebate-ID checks.

Chart values are read from each chart's **View data** table, which gives exact numbers without reading pixels. Only bar clicks, tooltips and label-overlap checks use the chart graphics.

---

## 7. Environments

| Env | Base URL | Status |
|---|---|---|
| qa | https://pscr-web-qa.client.mypbm-np.caremark.com | confirm login URL |
| qa1 | https://pscr-web-qa1.client.mypbm-np.caremark.com | confirm login URL |
| dev1 | https://pscr-web-dev1.client.mypbm-np.caremark.com | **host is a guess – confirm** |
| cte | https://cte.myinsights.mypbm.caremark.com | confirm login URL |
| cte1 | https://cte1.myinsights.mypbm.caremark.com | **host is a guess – confirm** |

External (Apigee) login URLs are `TODO` in `config/environments.ts`.

---

## 8. Project layout

```
config/            environments, formulas, column mapping, scenarios, UI expectations
src/auth/          myPBM sign-in flow (you type the verification code)
src/engine/        Excel reader, formula engine, data validator, scenario loader, check recorder
src/pages/         RebateHubPage + DataTable / ChartPanel components, BasePage (locator lookup)
src/locators/      all selectors (screenshot-based defaults + TODO placeholders)
src/reporters/     business HTML + Excel reporter
src/fixtures/      Playwright fixtures (role, hub, engine, checks)
tests/setup/       sign-in once per role
tests/data/        dashboard vs Excel (generated per scenario)
tests/functional/  filters, navigation & drill-down, export, accessibility
tests/security/    external user and session tests
tests/performance/ SLA timings
tests/unit/        offline self-tests of the framework
scripts/           setup checker, print-expected, open report, offline self-test
```

## 9. CI

Store each `.env.<env>` value as a CI secret, plus `INTERNAL_PASSWORD` and `EXTERNAL_PASSWORD` (CI machines have no Keychain, so passwords come from secrets), then run:

```bash
npm ci && npx playwright install --with-deps msedge
TEST_ENV=cte npx playwright test
```

Publish `reports/business/` (HTML and Excel) and `reports/junit/results.xml` as build artifacts.

## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| All UI tests show *No signed-in session* | Sign in again (`bash run.sh` → 1 or 2); if it still fails, re-enter the users and passwords with `bash setup.sh` |
| *No code was entered in the browser in time* | Run the sign-in again and type the emailed code into the browser's Verification Code box |
| *Source Excel not found* | Put the file in `data/source/` or fix `file:` in `config/scenarios.yaml` |
| *header … not found, using column X* warning | Update the header regex in `config/column-mapping.yaml` |
| A value fails only by rounding | Check `format`/`tolerance` in `formulas.yaml`; the report shows the formula with the real numbers |
| Test reported as *Not configured* | Fill in the listed locator keys |
