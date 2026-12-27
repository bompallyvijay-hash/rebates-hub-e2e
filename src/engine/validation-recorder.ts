import { TestInfo, expect } from '@playwright/test';
import { CheckStatus } from '../utils/comparator';

/** One line in the business report: a value or behaviour that was checked. */
export interface ValidationCheck {
  scenarioId?: string;
  scenarioName?: string;
  area: string;                 // Invoiced, Rebate Guarantee, Collected, Paid, Security, Performance …
  kind: 'data' | 'source' | 'functional' | 'security' | 'performance' | 'accessibility';
  scope?: string;               // card | quarter | rebateId | row | cross
  metricId?: string;
  label: string;
  rowLabel?: string;            // quarter or rebate ID
  uiSource?: string;            // where on the dashboard the value was read
  formula?: string;             // formula with the actual numbers
  ref?: string;                 // requirement / definition id
  format?: string;
  expected?: number | string | null;
  actual?: number | string | null;
  actualDisplay?: string;       // exactly what the dashboard showed
  difference?: number | null;
  tolerance?: number;
  status: CheckStatus;
  note?: string;
  /** dashboard tab the value was read on (overview, invoiced, …, or 'tiles') */
  tab?: string;
  /** index of the business step (StepRunner) this check belongs to */
  step?: number;
  /** acceptance criteria this check proves, e.g. ["TLFSIMUP-606 AC2"] */
  criteria?: string[];
}

export const ATTACHMENT_NAME = 'business-validation';

export class ValidationRecorder {
  readonly checks: ValidationCheck[] = [];
  /** Set by StepRunner while a step runs, so every check knows its step, tab and criteria. */
  context: Partial<Pick<ValidationCheck, 'step' | 'tab' | 'criteria'>> = {};

  constructor(private readonly testInfo: TestInfo, private readonly defaults: Partial<ValidationCheck> = {}) {}

  record(check: ValidationCheck): ValidationCheck {
    const c = { ...this.defaults, ...this.context, ...check };
    this.checks.push(c);
    if (c.status === 'failed') {
      expect.soft(c.status, `${c.label}${c.rowLabel ? ` [${c.rowLabel}]` : ''}: expected ${c.expected}, dashboard showed ${c.actualDisplay ?? c.actual}${c.note ? ` – ${c.note}` : ''}`).toBe('passed');
    }
    return c;
  }

  /** Records a pass/fail for a yes/no behaviour (functional, security). */
  assert(ok: boolean, check: Omit<ValidationCheck, 'status'>): void {
    this.record({ ...check, status: ok ? 'passed' : 'failed' });
  }

  async flush(): Promise<void> {
    if (!this.checks.length) return;
    await this.testInfo.attach(ATTACHMENT_NAME, { body: JSON.stringify(this.checks), contentType: 'application/json' });
  }
}
