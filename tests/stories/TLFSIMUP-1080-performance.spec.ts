import { test } from '../../src/fixtures/test-fixtures';
import { requireLocators } from '../../src/pages/BasePage';
import { TabName } from '../../src/pages/RebateHubPage';
import { loadUiExpectations } from '../../src/utils/ui-expectations';
import { storyScenario, testUsers } from '../../src/engine/story-context';
import { describeFilters } from '../../src/utils/describe';
import { ValidationRecorder } from '../../src/engine/validation-recorder';

/**
 * TLFSIMUP-1080 – Performance. Targets come from the story (ui-expectations.yaml → performance):
 * initial load target 15–20 s (baseline 50–55 s). Slower than the target but faster than
 * `dashboardLoadFailAbove` is reported as "Info – target not met"; slower than that fails.
 */
const ui = loadUiExpectations();
const P = ui.performance;
const S = 'TLFSIMUP-1080';

function timing(checks: ValidationRecorder, label: string, seconds: number, target: number, failAbove: number): void {
  const status = seconds <= target ? 'passed' : seconds > failAbove ? 'failed' : 'info';
  checks.record({ kind: 'performance', area: 'Performance', label, format: 'seconds', expected: target, actual: Math.round(seconds * 10) / 10, status,
    note: status === 'info' ? `Slower than the ${target} s target (fails above ${failAbove} s)` : status === 'failed' ? `Slower than ${failAbove} s` : undefined });
}

for (const user of testUsers()) {
  const scenario = storyScenario(user);
  test.describe(`${S} · Dashboard performance – ${user} user @story-${S} @perf @${user}`, () => {
    test.use({ role: user });
    test.skip(!scenario, `No ${user} scenario runs in this environment (config/scenarios.yaml)`);

    test(`Dashboard load, filter apply and tab switch times @story-${S}`, async ({ hub, steps, checks }) => {
      requireLocators('shell.dashboardReady');
      let open = 0, apply = 0;
      await steps.run('Open the Rebates Hub and time until the filters are ready', async () => {
        open = await hub.open();
      });
      await steps.run(`Select ${describeFilters(scenario!.filters)}, click Apply and time until the data is shown`, async () => {
        apply = await hub.applyFilters(scenario!.filters);
        timing(checks, 'Initial dashboard load (open + first Apply)', open + apply, P.dashboardLoadTarget, P.dashboardLoadFailAbove);
      }, { criteria: [`${S} LOAD`] });
      await steps.run('Apply the filters again and time it', async () => {
        const again = await hub.applyFilters({});
        timing(checks, 'Apply filters (data already loaded once)', again, P.filterApplyTarget, P.dashboardLoadFailAbove);
      }, { criteria: [`${S} FILTER`], continueOnFailure: true });
      await steps.run('Switch through every tab and time each switch', async () => {
        for (const tab of ['invoiced', 'rebateGuarantee', 'collected', 'paid', 'overview'] as TabName[]) {
          const t = Date.now();
          await hub.selectTab(tab);
          timing(checks, `Switch to the ${tab} tab`, (Date.now() - t) / 1000, P.tabSwitchTarget, P.dashboardLoadFailAbove);
        }
      }, { criteria: [`${S} FILTER`], continueOnFailure: true });
    });
  });
}
