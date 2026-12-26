/**
 * Environment registry.
 *
 * Pick an environment with TEST_ENV=qa | qa1 | dev1 | cte | cte1 (default: qa1).
 * Credentials and OTP mailbox settings are NOT stored here: they come from
 * .env.<env> (or plain .env) so nothing secret is committed. See .env.example.
 *
 * Values marked TODO are guesses or unknown – confirm them before the first run.
 */
export type EnvName = 'qa' | 'qa1' | 'dev1' | 'cte' | 'cte1';

export interface EnvironmentConfig {
  name: EnvName;
  /** Friendly label shown in the business report. */
  label: string;
  /** Origin of the client reporting UI. */
  baseUrl: string;
  /** Hash route of the Rebates Hub dashboard. */
  dashboardPath: string;
  /**
   * Internal user entry point. Opening the dashboard redirects to the myPBM
   * sign-in (Azure AD B2C), so the dashboard URL itself is used.
   */
  internalLoginUrl: string;
  /** myPBM sign-in host the app redirects to (shown in the report; used to spot expired sessions) */
  identityHost: string;
  /**
   * External (client) user entry point. Empty = the same myPBM sign-in as internal
   * users. A different URL can be set per machine with EXTERNAL_LOGIN_URL in .env.<env>.
   */
  externalLoginUrl: string;
  /** Whether a one-time passcode is sent to email after password login. */
  otpRequired: boolean;
  /** Is this a production-like environment? (stricter tests, no data seeding) */
  prodLike: boolean;
}

export const ENVIRONMENTS: Record<EnvName, EnvironmentConfig> = {
  qa: {
    name: 'qa',
    label: 'QA',
    baseUrl: 'https://pscr-web-qa.client.mypbm-np.caremark.com',
    dashboardPath: '/tuf-client-reporting-ui/#/rebate-dashboard',
    internalLoginUrl: 'https://pscr-web-qa.client.mypbm-np.caremark.com/tuf-client-reporting-ui/#/rebate-dashboard',
    identityHost: 'ngamypbmnonprod.b2clogin.com', // TODO confirm (same NonProd tenant as CTE?)
    externalLoginUrl: '', // empty = same myPBM sign-in as internal users (seen for CTE, 26 Dec 2026)
    otpRequired: true,
    prodLike: false,
  },
  qa1: {
    name: 'qa1',
    label: 'QA1',
    baseUrl: 'https://pscr-web-qa1.client.mypbm-np.caremark.com',
    dashboardPath: '/tuf-client-reporting-ui/#/rebate-dashboard',
    internalLoginUrl: 'https://pscr-web-qa1.client.mypbm-np.caremark.com/tuf-client-reporting-ui/#/rebate-dashboard',
    identityHost: 'ngamypbmnonprod.b2clogin.com', // TODO confirm (same NonProd tenant as CTE?)
    externalLoginUrl: '', // empty = same myPBM sign-in as internal users (seen for CTE, 26 Dec 2026)
    otpRequired: true,
    prodLike: false,
  },
  dev1: {
    name: 'dev1',
    label: 'DEV1',
    baseUrl: 'https://pscr-web-dev1.client.mypbm-np.caremark.com', // TODO confirm host
    dashboardPath: '/tuf-client-reporting-ui/#/rebate-dashboard',
    internalLoginUrl: 'https://pscr-web-dev1.client.mypbm-np.caremark.com/tuf-client-reporting-ui/#/rebate-dashboard',
    identityHost: 'ngamypbmnonprod.b2clogin.com', // TODO confirm (same NonProd tenant as CTE?)
    externalLoginUrl: '', // empty = same myPBM sign-in as internal users (seen for CTE, 26 Dec 2026)
    otpRequired: true,
    prodLike: false,
  },
  cte: {
    name: 'cte',
    label: 'CTE',
    baseUrl: 'https://cte.myinsights.mypbm.caremark.com',
    dashboardPath: '/tuf-client-reporting-ui/#/rebate-dashboard',
    internalLoginUrl: 'https://cte.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#/rebate-dashboard',
    identityHost: 'ngamypbmnonprod.b2clogin.com', // seen in the sign-in screenshots
    externalLoginUrl: '', // empty = same myPBM sign-in as internal users (seen for CTE, 26 Dec 2026)
    otpRequired: true,
    prodLike: true,
  },
  cte1: {
    name: 'cte1',
    label: 'CTE1',
    baseUrl: 'https://cte1.myinsights.mypbm.caremark.com', // TODO confirm host
    dashboardPath: '/tuf-client-reporting-ui/#/rebate-dashboard',
    internalLoginUrl: 'https://cte1.myinsights.mypbm.caremark.com/tuf-client-reporting-ui/#/rebate-dashboard',
    identityHost: 'ngamypbmnonprod.b2clogin.com', // TODO confirm (same NonProd tenant as CTE?)
    externalLoginUrl: '', // empty = same myPBM sign-in as internal users (seen for CTE, 26 Dec 2026)
    otpRequired: true,
    prodLike: true,
  },
};

export function currentEnvName(): EnvName {
  const raw = (process.env.TEST_ENV || 'qa1').toLowerCase();
  if (!(raw in ENVIRONMENTS)) {
    throw new Error(`Unknown TEST_ENV "${raw}". Use one of: ${Object.keys(ENVIRONMENTS).join(', ')}`);
  }
  return raw as EnvName;
}

/**
 * BASE_URL=https://other-host overrides the host of the selected environment
 * (a temporary host, a local proxy, or the offline sign-in self-test).
 */
export function currentEnv(): EnvironmentConfig {
  let cfg = ENVIRONMENTS[currentEnvName()];
  const override = process.env.BASE_URL?.replace(/\/$/, '');
  if (override) cfg = { ...cfg, baseUrl: override, internalLoginUrl: override + cfg.dashboardPath };
  const external = process.env.EXTERNAL_LOGIN_URL || cfg.externalLoginUrl || cfg.internalLoginUrl;
  return { ...cfg, externalLoginUrl: external };
}