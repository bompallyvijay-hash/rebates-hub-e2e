import * as fs from 'fs';
import * as path from 'path';
import yaml from 'js-yaml';
import { PROJECT_ROOT } from '../utils/env';

export type Automation = 'automated' | 'manual' | 'later';
export interface Criterion { text: string; automation: Automation; note?: string }
export interface Story { id: string; title: string; jira?: string; criteria: Record<string, Criterion> }

/** config/stories.yaml → stories with their acceptance criteria */
export function loadStories(): Story[] {
  const f = path.join(PROJECT_ROOT, 'config', 'stories.yaml');
  if (!fs.existsSync(f)) return [];
  const doc = yaml.load(fs.readFileSync(f, 'utf8')) as { stories: Record<string, Omit<Story, 'id'>> };
  return Object.entries(doc?.stories || {}).map(([id, s]) => ({ id, ...s, criteria: s.criteria || {} }));
}

/** "TLFSIMUP-234 AC3" → { story, criterion } */
export function parseCriterion(ref: string): { story: string; criterion: string } {
  const [story, criterion] = ref.trim().split(/\s+/);
  return { story, criterion: criterion || '' };
}

export interface RolePermissions { description?: string; viewDashboard: boolean | null; export: boolean | null; feedback: boolean | null; build: boolean | null }

export function loadRoles(): Record<string, RolePermissions> {
  const f = path.join(PROJECT_ROOT, 'config', 'roles.yaml');
  const doc = yaml.load(fs.readFileSync(f, 'utf8')) as { roles: Record<string, RolePermissions> };
  return doc?.roles || {};
}
