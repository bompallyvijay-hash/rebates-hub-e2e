import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { PROJECT_ROOT } from './env';
import type { DashboardFilters, TabName } from '../pages/RebateHubPage';

export interface UiExpectations {
  tabs: string[];
  defaultTab: string;
  tileOpensTab: Record<string, TabName>;
  pendingMetrics: string[];
  pendingText: string;
  dataAsOf: { pattern: string; lastRefreshedPattern: string; requireLastRefreshed: boolean };
  historyQuarters: number;
  performance: { dashboardLoadTarget: number; dashboardLoadFailAbove: number; filterApplyTarget: number; tabSwitchTarget: number };
  cards: Record<string, string>;
  charts: Record<string, { tab: TabName; title: string; legend?: string[] }>;
  emptyStateSelection: DashboardFilters;
  externalForbiddenPaths: string[];
}

export function loadUiExpectations(): UiExpectations {
  return yaml.load(fs.readFileSync(path.join(PROJECT_ROOT, 'config', 'ui-expectations.yaml'), 'utf8')) as UiExpectations;
}

/** Regex for the "Data as of" text of a month, from dataAsOf.pattern ("Nov 2026" → matches "Nov 2026" or "November 2026"). */
export function dataAsOfRegex(pattern: string, month: { year: number; month: number }): RegExp {
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const full = names[month.month - 1];
  const m = `(${full}|${full.slice(0, 3)})\\.? ${month.year}`;
  return new RegExp(pattern.split('{month}').map((p) => p).join(m), 'i');
}
