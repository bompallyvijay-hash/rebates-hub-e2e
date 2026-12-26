import { ParsedValue, parseDisplayValue } from './value-parser';

export type CheckStatus = 'passed' | 'failed' | 'not-run' | 'info';

export interface CompareResult {
  status: CheckStatus;
  actual: number | null;
  difference: number | null;
  allowed: number;
  note?: string;
}

/**
 * Pass when the expected value, rounded the way the UI rounds, equals what is shown:
 *    |expected − shown| ≤ resolution / 2 + tolerance
 * A tiny epsilon absorbs floating-point noise.
 */
export function compareValues(
  expected: number | null,
  shown: string | number | ParsedValue | null | undefined,
  tolerance = 0.01,
): CompareResult {
  const parsed: ParsedValue =
    shown && typeof shown === 'object' && 'resolution' in shown ? shown : parseDisplayValue(shown as string | number | null);

  if (expected === null || expected === undefined || Number.isNaN(expected)) {
    return parsed.value === null
      ? { status: 'passed', actual: null, difference: null, allowed: 0, note: 'Both empty' }
      : { status: 'failed', actual: parsed.value, difference: null, allowed: 0, note: 'Expected empty, dashboard shows a value' };
  }
  if (parsed.value === null) {
    return { status: 'failed', actual: null, difference: null, allowed: 0, note: 'Dashboard shows no value' };
  }
  const allowed = parsed.resolution / 2 + tolerance + 1e-9;
  const difference = parsed.value - expected;
  return {
    status: Math.abs(difference) <= allowed ? 'passed' : 'failed',
    actual: parsed.value,
    difference: Math.round(difference * 1e6) / 1e6,
    allowed,
  };
}
