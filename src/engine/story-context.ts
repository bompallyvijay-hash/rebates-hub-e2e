import { RebateHubPage } from '../pages/RebateHubPage';
import { StepRunner } from './step-runner';
import { Scenario, scenariosForCurrentEnv, testUsers } from './scenarios';
export { testUsers };
import { describeFilters } from '../utils/describe';
import type { UserRole } from '../auth/login';

/**
 * The selection the story tests use, from config/scenarios.yaml for this environment
 * and user: STORY_SCENARIO=<id> if set, else the first scenario with all rebate IDs,
 * else the first one.
 */
export function storyScenario(role: UserRole = 'internal'): Scenario | undefined {
  const list = scenariosForCurrentEnv(role);
  const pinned = process.env.STORY_SCENARIO && list.find((s) => s.id === process.env.STORY_SCENARIO);
  return pinned || list.find((s) => s.filters.rebateIds === 'ALL') || list[0];
}

/** The usual first two steps of a story test. */
export async function openAndSelect(hub: RebateHubPage, steps: StepRunner, scenario: Scenario): Promise<void> {
  await steps.run('Open the Rebates Hub', async () => { await hub.open(); });
  await steps.run(`Select ${describeFilters(scenario.filters)} and click Apply`, async () => { await hub.applyFilters(scenario.filters); });
}
