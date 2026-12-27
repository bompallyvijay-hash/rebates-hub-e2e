import { test as setup } from '@playwright/test';
import { envOptional } from '../../src/utils/env';
import { UserRole, hasFreshSession, login } from '../../src/auth/login';
import { passwordSource, passwordStoreName } from '../../src/auth/secrets';
import { currentEnv } from '../../config/environments';
import { testUsers } from '../../src/engine/scenarios';

/**
 * Signs in once per user role of this run (TEST_USERS) (email → password → the person types the emailed code, if asked)
 * and saves the session in .auth/<env>-<role>.json for all other tests.
 * A session younger than AUTH_REUSE_MINUTES is reused, so a rerun does not
 * trigger another OTP email.
 */
// internal: email + password, no code.  external: email + password + the code typed in the browser.
for (const role of testUsers() as UserRole[]) {
  setup(`Sign in – ${role} user (${currentEnv().label})`, async ({ page }) => {
    setup.setTimeout(12 * 60_000);   // room for typing the code by hand
    const p = role.toUpperCase();
    const missing = [
      ...(!envOptional(`${p}_USERNAME`) || /^CHANGE_ME$/i.test(envOptional(`${p}_USERNAME`)!) ? [`${p}_USERNAME`] : []),
      ...(passwordSource(role) === 'missing' ? [`the ${role} password (${passwordStoreName()})`] : []),
    ];
    if (missing.length) {
      const why = `${missing.join(' / ')} not set for ${currentEnv().name} – ${role} tests will be skipped (run: bash setup.sh)`;
      console.warn(`  ⚠  ${why}`);
      setup.skip(true, why);
    }
    setup.skip(hasFreshSession(role) && process.env.FORCE_LOGIN !== 'true', 'Reusing recent session (set FORCE_LOGIN=true to sign in again)');
    await login(page, role);
  });
}