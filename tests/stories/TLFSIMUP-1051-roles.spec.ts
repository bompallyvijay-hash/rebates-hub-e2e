import { test } from '../../src/fixtures/test-fixtures';
import { isConfigured } from '../../src/pages/BasePage';
import { envOptional } from '../../src/utils/env';
import { loadRoles } from '../../src/engine/stories';
import { currentEnv } from '../../config/environments';
import type { UserRole } from '../../src/auth/login';
import { storyScenario } from '../../src/engine/story-context';
import { describeFilters } from '../../src/utils/describe';

/**
 * TLFSIMUP-1051 / 1059 – Roles. Tell the run which role each user has RIGHT NOW:
 *   INTERNAL_ROLE / EXTERNAL_ROLE in .env.<env>   (bash run.sh → "Role checks" asks)
 * The test checks the dashboard behaves exactly as config/roles.yaml says for that role.
 * Change the user's role in the admin tool and run again to cover the next role.
 */
const S = 'TLFSIMUP-1051';
const roles = loadRoles();

for (const user of ['internal', 'external'] as UserRole[]) {
  const roleName = (envOptional(`${user.toUpperCase()}_ROLE`) || '').trim();
  const perms = roles[roleName];

  test.describe(`${S} · Role ${roleName || '(not set)'} – ${user} user @story-${S} @security`, () => {
    test.use({ role: user });
    test.skip(!roleName, `Set ${user.toUpperCase()}_ROLE in .env.${currentEnv().name} to the role the ${user} user has now (bash run.sh asks)`);
    test.skip(!!roleName && !perms, `Unknown role "${roleName}" – add it to config/roles.yaml`);

    test(`The dashboard allows exactly what ${roleName} may do @story-${S}`, async ({ hub, steps, checks, page }) => {
      const expectOrInfo = (label: string, expected: boolean | null, actual: boolean, criterion: string) => {
        const shown = actual ? 'available' : 'not available';
        if (expected === null) checks.record({ kind: 'security', area: 'Roles', label, expected: 'not stated in the story', actual: shown, status: 'info', criteria: [criterion] });
        else checks.assert(expected === actual, { kind: 'security', area: 'Roles', label, expected: expected ? 'available' : 'not available', actual: shown, criteria: [criterion] });
      };

      let opened = false;
      await steps.run(`Open the Rebates Hub as the ${user} user (${roleName})`, async () => {
        opened = await hub.open().then(() => true).catch(() => false);
        if (!opened) opened = await hub.loc('shell.dashboardReady').first().isVisible().catch(() => false);
        expectOrInfo('Open the Rebate Executive Dashboard', perms!.viewDashboard, opened, `${S} VIEW`);
      }, { criteria: [`${S} VIEW`], continueOnFailure: true });
      if (!opened) return;

      const sc = storyScenario(user);
      if (sc) await steps.run(`Select ${describeFilters(sc.filters)} and click Apply (Export appears with the data)`, async () => { await hub.applyFilters(sc.filters); });

      await steps.run('Export is available only if the role may export', async () => {
        const exp = isConfigured('exportMenu.button') && await hub.loc('exportMenu.button').first().isVisible().catch(() => false);
        expectOrInfo('Export button', perms!.export, exp, `${S} EXPORT`);
      }, { criteria: [`${S} EXPORT`], continueOnFailure: true });

      await steps.run('"Give feedback" is available only if the role may give feedback', async () => {
        const fb = await page.getByText(/give feedback/i).first().isVisible().catch(() => false);
        expectOrInfo('Give feedback', perms!.feedback, fb, `${S} FEEDBACK`);
      }, { criteria: [`${S} FEEDBACK`], continueOnFailure: true });

      steps.manual('Build / edit the dashboard (Dashboard Studio)', [`${S} BUILD`], `Expected: ${perms!.build ? 'available' : 'not available'} – checked when the Dashboard Studio entry point exists (TLFSIMUP-604)`);
    });
  });
}
