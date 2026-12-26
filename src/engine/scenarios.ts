import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { PROJECT_ROOT } from '../utils/env';
import { EnvName, currentEnvName } from '../../config/environments';
import type { DashboardFilters } from '../pages/RebateHubPage';
import type { Scope, SourceSelection } from './formula-engine';
import type { UserRole } from '../auth/login';

export interface Scenario {
  id: string;
  name: string;
  envs: EnvName[];
  user: UserRole;
  tags?: string[];
  filters: DashboardFilters;
  source: SourceSelection & {
    /** File name, or a pattern with {asOf} (e.g. "Central States {asOf} Rebates … .xlsx"). Omit to search by fileMatch + month. */
    file?: string;
    /** Text the file name must contain when `file` is omitted, e.g. "Central States" */
    fileMatch?: string;
    /** As-of month of the source; defaults to filters.asOfMonth */
    asOfMonth?: string;
  };
  scopes: Scope[];
}

export function loadScenarios(file = path.join(PROJECT_ROOT, 'config', 'scenarios.yaml')): Scenario[] {
  const doc = yaml.load(fs.readFileSync(file, 'utf8')) as { scenarios: Scenario[] };
  return (doc.scenarios || []).map((s) => ({
    ...s,
    scopes: s.scopes?.length ? s.scopes : ['card'],
    source: { ...s.source, rebateIds: s.source.rebateIds === 'ALL' ? 'ALL' : (s.source.rebateIds as string[]).map(String) },
  }));
}

/** Scenarios that run in the current TEST_ENV (optionally only one user role). */
export function scenariosForCurrentEnv(role?: UserRole): Scenario[] {
  const envName = currentEnvName();
  return loadScenarios().filter((s) => s.envs.includes(envName) && (!role || s.user === role));
}
