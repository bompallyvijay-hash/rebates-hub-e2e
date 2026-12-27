import { Page, TestInfo, test } from '@playwright/test';
import { ValidationRecorder } from './validation-recorder';

/**
 * BUSINESS STEPS
 *
 * Every test is written as a list of plain-English steps:
 *
 *   await steps.run('Select Central States, Q1–Q3 2026, as of Nov 2026', async () => { … });
 *   await steps.run('Click the Paid rebates tile', async () => { … }, { criteria: ['TLFSIMUP-234 AC3'] });
 *
 * The business report shows each step with ✓ / ✗, the values checked in it,
 * the acceptance criteria it proves and a screenshot when it fails.
 */
export type StepStatus = 'passed' | 'failed' | 'not-run' | 'manual' | 'info';

export interface BusinessStep {
  index: number;
  title: string;
  status: StepStatus;
  criteria: string[];
  tab?: string;
  note?: string;
  /** attachment name of the failure screenshot */
  screenshot?: string;
  checks: number;
  failedChecks: number;
  durationMs: number;
}

export interface StepOptions {
  /** acceptance criteria this step proves, e.g. ['TLFSIMUP-234 AC3'] */
  criteria?: string[];
  /** dashboard tab, for grouping in the report */
  tab?: string;
  /** keep going with the next steps if this one fails (default: stop the test) */
  continueOnFailure?: boolean;
}

export const STEPS_ATTACHMENT = 'business-steps';

const firstLine = (e: unknown) => String((e as Error)?.message ?? e).replace(/\u001b\[[0-9;]*m/g, '').split('\n').find((l) => l.trim())?.trim() ?? 'Error';

export class StepRunner {
  readonly steps: BusinessStep[] = [];

  constructor(private readonly testInfo: TestInfo, private readonly checks: ValidationRecorder, private readonly page?: Page) {}

  async run<T>(title: string, fn: () => Promise<T>, opts: StepOptions = {}): Promise<T | undefined> {
    const step: BusinessStep = { index: this.steps.length, title, status: 'passed', criteria: opts.criteria || [], tab: opts.tab, checks: 0, failedChecks: 0, durationMs: 0 };
    this.steps.push(step);
    const before = this.checks.checks.length;
    this.checks.context = { step: step.index, tab: opts.tab, criteria: step.criteria.length ? step.criteria : undefined };
    const t = Date.now();
    try {
      const result = await test.step(title, fn);
      this.settle(step, before);
      if (step.status === 'failed') await this.shoot(step);
      return result;
    } catch (e) {
      const msg = firstLine(e);
      // a skip (locator not configured, no session …) inside a step: mark it "not run" and let the skip through
      if ((e as { name?: string })?.name === 'SkipError' || /not configured|test\.skip|Test is skipped/i.test(msg)) {
        step.status = 'not-run';
        step.note = msg.replace(/^.*?Not configured/i, 'Not configured');
        throw e;
      }
      this.settle(step, before);
      step.status = 'failed';
      step.note = msg;
      await this.shoot(step);
      if (!opts.continueOnFailure) throw e;
      return undefined;
    } finally {
      step.durationMs = Date.now() - t;
      this.checks.context = {};
    }
  }

  /** A step that a person checks (shown in the report, not executed). */
  manual(title: string, criteria: string[], note: string): void {
    this.steps.push({ index: this.steps.length, title, status: 'manual', criteria, note, checks: 0, failedChecks: 0, durationMs: 0 });
  }

  /** A step that only reports a fact (e.g. a measured time against a target). */
  info(title: string, note: string, criteria: string[] = []): void {
    this.steps.push({ index: this.steps.length, title, status: 'info', criteria, note, checks: 0, failedChecks: 0, durationMs: 0 });
  }

  private settle(step: BusinessStep, before: number): void {
    const mine = this.checks.checks.slice(before);
    step.checks = mine.length;
    step.failedChecks = mine.filter((c) => c.status === 'failed').length;
    if (step.failedChecks) step.status = 'failed';
    else if (mine.length && mine.every((c) => c.status === 'not-run')) step.status = 'not-run';
    if (step.failedChecks && !step.note) {
      const f = mine.find((c) => c.status === 'failed')!;
      step.note = `${step.failedChecks} check(s) failed, e.g. ${f.label}${f.rowLabel ? ` [${f.rowLabel}]` : ''}: expected ${f.expected ?? '—'}, saw ${f.actualDisplay ?? f.actual ?? '—'}`;
    }
  }

  private async shoot(step: BusinessStep): Promise<void> {
    if (!this.page || this.page.isClosed()) return;
    const body = await this.page.screenshot({ fullPage: false }).catch(() => undefined);
    if (!body) return;
    step.screenshot = `step-${step.index}`;
    await this.testInfo.attach(step.screenshot, { body, contentType: 'image/png' });
  }

  async flush(): Promise<void> {
    if (!this.steps.length) return;
    await this.testInfo.attach(STEPS_ATTACHMENT, { body: JSON.stringify(this.steps), contentType: 'application/json' });
  }
}
