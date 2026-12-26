import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { PROJECT_ROOT } from './env';
import type { DashboardFilters, TabName } from '../pages/RebateHubPage';

export interface UiExpectations {
  cards: Record<string, string>;
  charts: Record<string, { tab: TabName; title: string; legend?: string[] }>;
  emptyStateSelection: DashboardFilters;
  externalForbiddenPaths: string[];
}

export function loadUiExpectations(): UiExpectations {
  return yaml.load(fs.readFileSync(path.join(PROJECT_ROOT, 'config', 'ui-expectations.yaml'), 'utf8')) as UiExpectations;
}
