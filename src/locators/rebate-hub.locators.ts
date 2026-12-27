/**
 * ============================================================================
 *  LOCATORS – fill these in. Every value marked TODO(...) is a placeholder.
 * ============================================================================
 *
 * Any Playwright selector string works:
 *    'css=div.card >> text=Total invoiced'
 *    '[data-testid="kpi-total-invoiced-value"]'        (best, if dev can add test ids)
 *    'role=button[name="Apply"]'
 *    'xpath=//h3[.="Total invoiced"]/following::span[1]'
 *    'text=View data'
 *
 * Use {text} where the option/label text is injected at run time
 * (e.g. dropdown options):  'role=option[name="{text}"]'
 *
 * A test that needs a locator that is still TODO is reported as
 * "Not configured" (skipped), not as a failure – so you can fill these in
 * gradually and see coverage grow in the business report.
 * ============================================================================
 */
export const TODO_PREFIX = '__TODO__:';
const TODO = (what: string): string => `${TODO_PREFIX}${what}`;

/* ---------------------------------------------------------------------------
 * Defaults below marked "from screenshot" were written from the CTE screens
 * (labels, button text, panel titles). They are text-based, so they work
 * without test ids but break if the wording changes. Replace any of them with
 * the real element (id / data-testid) when you have it.
 * ------------------------------------------------------------------------- */
const q = (t: string) => JSON.stringify(t);
/** First element whose own text is exactly `t` */
const textEl = (t: string, which: '1' | 'last()' = '1') => `(//*[normalize-space(text())=${q(t)}])[${which}]`;
/** Value printed right after a label (card sub-rows such as "Net adjustments  -$5.22M") */
const valueAfter = (label: string) => `xpath=${textEl(label)}/following::*[normalize-space(text())!=""][1]`;
/** Main $ value of a KPI card */
const cardValue = (title: string) =>
  `xpath=${textEl(title)}/following::*[starts-with(normalize-space(text()),"$") or starts-with(normalize-space(text()),"-$")][1]`;
/** Data table that follows a section heading */
const tableAfter = (heading: string) =>
  `xpath=${textEl(heading)}/following::*[self::table or @role="table" or @role="grid"][1]`;

export const L = {
  /**
   * myPBM sign-in (Azure AD B2C, ngamypbmnonprod.b2clogin.com) – from screenshots.
   * Flow: Email → Sign In → Password → Sign In → "Verification Required" → Get Code
   *       → Verification Code → Verify Code → "Email address verified" → Continue → myInsights
   */
  login: {
    // Matched by visible name, ignoring upper/lower case and extra spaces
    email: 'role=textbox[name=/^\\s*email( address)?\\s*$/i]',
    password: 'css=input[type="password"]',
    signIn: 'role=button[name=/^\\s*sign\\s*in\\s*$/i]',
    getCode: 'role=button[name=/^\\s*(get|send)( verification)? code\\s*$/i]',
    codeInput: 'role=textbox[name=/verification code/i]',
    verifyCode: 'role=button[name=/^\\s*verify( code)?\\s*$/i]',
    getNewCode: 'role=button[name=/^\\s*(get|send) new code\\s*$/i]',
    continue: 'role=button[name=/^\\s*continue\\s*$/i]',
    /** B2C shows page / field errors in these blocks (hidden when empty) */
    error: 'css=.error.pageLevel, .error.itemLevel, .verificationErrorText',
    // After sign-in
    rebateHubNav: 'text=Rebate Hub',
    userMenu: TODO('Profile / user icon (top right)'),
    logout: TODO('Logout / Sign out menu item'),
  },

  external: {
    // Apigee login for client users (lands directly on the dashboard)
    username: TODO('External username input'),
    password: TODO('External password input'),
    submit: TODO('External sign in button'),
  },

  shell: {
    dashboardReady: 'role=button[name="Apply"s]',            // from screenshot – filter bar is ready
    dataLoaded: 'text=/Data as of/i',                      // from screenshot – shown after Apply
    loadingSpinner: TODO('Loading spinner / skeleton (leave TODO if none)'),
    dataAsOf: 'text=/Data as of/i',
    welcome: 'text=/Welcome,/',
    giveFeedback: 'text=Give feedback',
    hideMenu: 'text=Hide Menu',
    leftNav: TODO('Left navigation container'),
    errorBanner: TODO('Error message banner'),
    emptyState: TODO('Empty / no-data message'),
  },

  /**
   * From the CTE recording (26 Dec 2026): each filter is a text box that opens a list of checkboxes.
   * An option written as 'role=<role>[name="{text}"]' matches when its name CONTAINS the text (any case).
   */
  filters: {
    masterClient: { trigger: 'role=textbox[name=/^\\s*master client\\s*$/i]', option: 'role=checkbox[name="{text}"]' },   // option text e.g. "SHARP HEALTH PLAN (2672181…)" – matched by the start
    /**
     * CTE screenshots (27 Dec 2026): the list shows "Options (6)", the links "Select All" and
     * "Clear All", and one checkbox per rebate ID labelled with its NAME
     * ("CENTRAL STATES HEALTH FUND //ACSF") – the number is not shown. Closed, the box reads
     * "All rebate IDs (6)". Rebate IDs are matched by number, or by the Client Name column of the export.
     */
    rebateId: {
      trigger: 'role=textbox[name=/^\\s*rebate id\\s*$/i]',
      option: 'role=checkbox[name="{text}"]',
      allOption: 'text=/^\\s*Select All\\s*$/',
      clearOption: 'text=/^\\s*Clear All\\s*$/',
      selectedLabel: 'role=textbox[name=/^\\s*rebate id\\s*$/i]',
    },
    asOfMonth: { trigger: 'role=textbox[name=/^\\s*as-of month\\s*$/i]', option: 'role=checkbox[name="{text}"]' },
    fromQuarter: { trigger: 'role=textbox[name=/^\\s*from \\(quarter\\)\\s*$/i]', option: 'role=checkbox[name="{text}"]' },
    toQuarter: { trigger: 'role=textbox[name=/^\\s*to \\(quarter\\)\\s*$/i]', option: 'role=checkbox[name="{text}"]' },
    /** Clicked to close an open dropdown list (the recording clicked the page body) */
    closeList: 'text=/^\\s*Welcome,/',
    apply: 'role=button[name="Apply"s]',
    clear: 'role=button[name="Clear"s]',
    validationMessage: TODO('Validation message when From is after To'),
  },

  tabs: {
    overview: 'role=tab[name=/^\\s*Overview\\s*$/i]',
    invoiced: 'role=tab[name=/^\\s*Invoiced\\s*$/i]',
    rebateGuarantee: 'role=tab[name=/^\\s*Rebate Guarantee\\s*$/i]',
    collected: 'role=tab[name=/^\\s*Collected\\s*$/i]',
    paid: 'role=tab[name=/^\\s*Paid\\s*$/i]',
  },

  cards: {
    totalInvoiced: {
      root: 'role=button[name=/^\\s*Total invoiced/i]',
      value: cardValue('Total invoiced'),
      rebateIds: valueAfter('Rebate IDs'),
      netAdjustments: valueAfter('Net adjustments'),
      averagePerQuarter: valueAfter('Average per quarter'),
    },
    totalRebateGuarantee: {
      root: 'role=button[name=/^\\s*Total rebate guarantee/i]',
      value: cardValue('Total rebate guarantee'),
      invoicedToGuaranteeRatio: valueAfter('Invoiced to guarantee ratio'),
      guaranteeVariance: valueAfter('Guarantee variance'),
      guaranteeCollectionVariance: valueAfter('Guarantee collection variance'),
    },
    collectedRebates: {
      root: 'role=button[name=/^\\s*Collected rebates/i]',
      value: cardValue('Collected rebates'),
      pctOfInvoiced: valueAfter('% of Invoiced'),
      pctOfGuaranteed: valueAfter('% of Guaranteed'),
      remainingRebates: valueAfter('Remaining rebates'),
    },
    paidRebates: {
      root: 'role=button[name=/^\\s*Paid rebates/i]',
      value: cardValue('Paid rebates'),
      pctCollected: valueAfter('% Collected'),
      dueNotYetDistributed: valueAfter('Due, not yet distributed'),
    },
  },

  /** Each chart: its panel root. "View data" opens a table inside the panel. */
  charts: {
    overviewByQuarter: { root: 'role=region[name=/^\\s*Invoiced, collected and guaranteed by quarter/i]' },
    invoicedTrend: { root: 'role=region[name=/^\\s*Invoiced trend/i]' },
    invoicedYoY: { root: 'role=region[name=/^\\s*Invoiced year over year by quarter/i]' },
    top10ByRebateId: { root: 'role=region[name=/^\\s*Top 10 invoiced by rebate ID/i]' },
    guaranteeVsCollected: { root: 'role=region[name=/^\\s*Guarantee vs collected by quarter/i]' },
    guaranteeCollectionVariance: { root: 'role=region[name=/^\\s*Guarantee collection variance/i]' },   // the card label with the same words is a button, not a region
    guaranteeByCategory: { root: 'role=region[name=/^\\s*Guarantee by category/i]' },
    invoicedVsCollected: { root: 'role=region[name=/^\\s*Invoiced vs collected by quarter/i]' },
    stillToCollectByAge: { root: 'role=region[name=/^\\s*Still to collect, by age/i]' },
    distributionsByQuarter: { root: 'role=region[name=/^\\s*Distributions by invoice quarter/i]' },
    runningStanding: { root: 'role=region[name=/^\\s*Running standing/i]' },
  },

  /** Inside a chart panel (relative to the chart root) */
  chartParts: {
    viewDataToggle: 'text=/View data/',   // from screenshot: "▸ View data"
    viewDataTable: 'table',
    bars: TODO('Bar elements – the charts are drawn on a <canvas>, so bars are clicked by position (see ChartPanel.clickBar)'),
    canvas: 'canvas',
    tooltip: TODO('Chart tooltip'),
    legend: TODO('Chart legend container'),
    dataLabel: TODO('Value labels drawn on bars'),
  },

  tables: {
    invoicedDetail: { root: tableAfter('Invoiced detail') },
    rebateIdScorecard: { root: tableAfter('Rebate ID scorecard') },
    paymentEvent: { root: tableAfter('This payment event') },
    statementByQuarter: { root: tableAfter('Statement by quarter') },
    drillStatementByRebateId: { root: TODO('Drill-down – Statement detail by rebate ID table') },
    drillInvoiceDetail: { root: tableAfter('Invoice detail by rebate ID') },    // from screenshot: Rebate ID | Original | Adjustments | Adj. % | Adjusted | Share of quarter | vs. PQ | vs. PY
  },

  /** Generic table parts (relative to a table root). Defaults work for <table>. */
  tableParts: {
    headerCells: 'thead th, [role="columnheader"]',
    rows: 'tbody tr, [role="row"]:has([role="cell"])',
    cells: 'td, [role="cell"]',
    nextPage: TODO('Pagination – next page button'),
    rowsPerPage: TODO('Pagination – rows per page select ("Rows per page: 10")'),
    pageInfo: 'text=/Displaying:/',                      // from screenshot: "Displaying: 1 to 6 of 6"
  },

  drill: {
    title: 'text=/^\\s*\\d{4}Q[1-4] (Invoiced|Collected|Paid|Guarantee|Rebate guarantee)/i',   // e.g. "2026Q1 Collected" (recording showed "Loading 2026Q1 Collected…")
    subtitle: 'text=/^\\s*\\d+ rebate IDs?\\s*$/i',     // from screenshot: "6 rebate IDs"
    /** CTE: the drill-down is its own page – #/rebate-dashboard/drill/rcp_…?title=2026Q2%20Invoiced */
    urlPattern: '/drill/',
    back: 'role=button[name=/^\\s*close\\s*$/i]',           // from the recording
    amountDue: TODO('Drill – Amount due tile value'),
    earlierPayments: TODO('Drill – Earlier payments tile value'),
    thisPayment: TODO('Drill – This payment tile value'),
    undistributed: TODO('Drill – Undistributed tile value'),
    guarantee: TODO('Drill – Guarantee tile value'),
  },

  /**
   * From screenshots: Export → "Export as PDF" / "Export as PPT" → a dialog "Export dashboard as PDF"
   * with radios "Current tab" / "All tabs" and the buttons Close / Export (Export is disabled until
   * a radio is chosen).
   */
  exportMenu: {
    button: 'role=button[name="Export"s]',
    pdf: 'text=/^\\s*Export as PDF\\s*$/i',
    ppt: 'text=/^\\s*Export as (PPT|PowerPoint)\\s*$/i',
    dialogTitle: 'text=/^\\s*Export dashboard as/i',
    currentTab: 'text=/^\\s*Current tab\\s*$/i',
    allTabs: 'text=/^\\s*All tabs\\s*$/i',
  },
} as const;

export type LocatorTree = typeof L;

/**
 * Standard Azure AD B2C element ids – the sign-in also tries these, so it still
 * works if the visible wording differs from the screenshots.
 */
export const LOGIN_FALLBACK: Record<string, string> = {
  email: '#signin-email, #signInName, #email, input[type="email"]',          // CTE: <input id="signin-email" aria-label="Email Address">
  password: '#signin-password, #password, input[type="password"]',
  signIn: '#signin-submit, #signin-button, button[id^="signin"], #next',
  getCode: '#emailVerificationControl_but_send_code',
  codeInput: '#emailVerificationCode, #VerificationCode, #verificationCode',
  verifyCode: '#emailVerificationControl_but_verify_code',
  getNewCode: '#emailVerificationControl_but_send_new_code',
  continue: '#continue',
};