import { test as base, expect } from '@playwright/test';
import * as fs from 'fs';
import { RebateHubPage } from '../pages/RebateHubPage';
import { FormulaEngine } from '../engine/formula-engine';
import { ValidationRecorder } from '../engine/validation-recorder';
import { StepRunner } from '../engine/step-runner';
import { UserRole, authFile, restoreSessionStorage } from '../auth/login';
import { currentEnv } from '../../config/environments';

type Fixtures = {
  /** Which signed-in user the test runs as. Override with test.use({ role: 'external' }). */
  role: UserRole;
  hub: RebateHubPage;
  engine: FormulaEngine;
  /** Records checks for the business report; flushed automatically after each test. */
  checks: ValidationRecorder;
  /** Plain-English steps for the business report (see src/engine/step-runner.ts). */
  steps: StepRunner;
};

export const test = base.extend<Fixtures>({
  role: ['internal', { option: true }],

  storageState: async ({ role }, use) => {
    const f = authFile(role);
    if (!fs.existsSync(f)) {
      base.skip(true, `No signed-in session for ${role} user in ${currentEnv().name} – check the auth setup step and credentials in .env.${currentEnv().name}`);
    }
    await use(f);
  },

  // Puts back the app's sessionStorage saved at sign-in (sign-in tokens may live there)
  context: async ({ context, role }, use) => {
    await restoreSessionStorage(context, role);
    await use(context);
  },

  hub: async ({ page }, use) => { await use(new RebateHubPage(page)); },

  engine: async ({}, use) => { await use(new FormulaEngine()); },

  checks: async ({}, use, testInfo) => {
    const r = new ValidationRecorder(testInfo);
    await use(r);
    await r.flush();
  },

  steps: async ({ checks, page }, use, testInfo) => {
    const s = new StepRunner(testInfo, checks, page);
    await use(s);
    await s.flush();
  },
});

export { expect };
