import { defineConfig, devices, Project } from '@playwright/test';
import { loadEnvFiles } from './src/utils/env';
import { currentEnv } from './config/environments';

import * as fs from 'fs';
import * as path from 'path';

loadEnvFiles();
const env = currentEnv();

// Say loudly when the environment has no settings file – otherwise every UI test is quietly skipped
if (!fs.existsSync(path.join(__dirname, `.env.${env.name}`)) && !process.env.INTERNAL_USERNAME && !process.argv.includes('--project=unit') && !process.argv.includes('--list')) {
  console.warn(`\n\x1b[33m⚠  No .env.${env.name} file – no users are configured, so sign-in and UI tests will be skipped.\n   Create it: bash setup.sh  (choose ${env.name})\x1b[0m\n`);
}

/** Default browser: Edge if installed (team standard), otherwise Chrome (typical on a Mac). */
const defaultBrowser = process.platform === 'darwin' && !fs.existsSync('/Applications/Microsoft Edge.app') ? 'chrome' : 'msedge';

/** BROWSERS=msedge,chromium  → one project per browser (default msedge, as used by the team). */
const argv = process.argv;
const wantUnit = argv.includes('--project=unit') || argv.some((a, i) => a === 'unit' && argv[i - 1] === '--project') || process.env.INCLUDE_UNIT === 'true';
const firstBrowser = (process.env.BROWSERS || defaultBrowser).split(',')[0].trim();
const browserProjects: Project[] = (process.env.BROWSERS || defaultBrowser).split(',').map((b) => b.trim()).filter(Boolean).map((b) => ({
  name: b,
  dependencies: ['setup'],
  testIgnore: [/unit\//, /setup\//],
  use: {
    ...devices['Desktop Chrome'],
    channel: b === 'chromium' ? undefined : b,       // msedge | chrome use the installed browser
    viewport: { width: 1600, height: 1000 },
    // chromium + LOCAL_CHROME_PATH: use that Chrome binary (offline self-test on machines without Playwright's browser)
    launchOptions: { executablePath: b === 'chromium' ? process.env.LOCAL_CHROME_PATH || undefined : undefined },
  },
}));

export default defineConfig({
  testDir: './tests',
  timeout: 5 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: Number(process.env.WORKERS || 2),
  retries: process.env.CI ? 1 : 0,
  outputDir: 'test-results',
  // Accessibility tests run only when asked: npm run test:a11y
  grepInvert: process.env.INCLUDE_A11Y === 'true' ? undefined : /@a11y/,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/playwright', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['./src/reporters/business-reporter.ts', { outputDir: 'reports/business' }],
  ],
  use: {
    baseURL: env.baseUrl,
    headless: process.env.HEADLESS !== 'false',
    ignoreHTTPSErrors: true,
    acceptDownloads: true,
    actionTimeout: 30_000,
    navigationTimeout: 90_000,
    screenshot: 'only-on-failure',
    video: process.env.VIDEO === 'off' ? 'off' : 'retain-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    // unit: the framework's own offline self-tests (engine maths + sign-in flow against a local replica).
    // Only included when asked for (--project=unit, i.e. npm run test:unit / bash setup.sh), never in normal runs.
    ...(wantUnit ? [{ name: 'unit', testDir: './tests/unit', use: { video: 'off' as const, launchOptions: { executablePath: process.env.LOCAL_CHROME_PATH || undefined } } }] : []),
    { name: 'setup', testDir: './tests/setup', testMatch: /.*\.setup\.ts/, use: { ...devices['Desktop Chrome'], channel: firstBrowser === 'chromium' ? undefined : firstBrowser,
      launchOptions: { executablePath: firstBrowser === 'chromium' ? process.env.LOCAL_CHROME_PATH || undefined : undefined } } },
    ...browserProjects,
  ],
});
