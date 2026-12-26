/**
 * Turns what the dashboard shows into a number plus the precision it was shown with.
 *
 *  "$53.3M"          → 53,300,000   resolution 100,000
 *  "-$657K"          → -657,000     resolution 1,000
 *  "($584,308.43)"   → -584,308.43  resolution 0.01
 *  "$24,956,221"     → 24,956,221   resolution 1
 *  "107%"            → 1.07         resolution 0.01
 *  "177.8%"          → 1.778        resolution 0.001
 *  "2"               → 2            resolution 1
 *  "—", "-", "", "N/A" → null (empty)
 *
 * The comparator then accepts any expected value that rounds to what is shown.
 */
export interface ParsedValue {
  raw: string;
  value: number | null;
  resolution: number;
  isPercent: boolean;
}

const EMPTY = new Set(['', '-', '—', '–', 'n/a', 'na', 'null', 'undefined', '--']);
const SUFFIX: Record<string, number> = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };

export function parseDisplayValue(input: string | number | null | undefined): ParsedValue {
  if (input === null || input === undefined) return { raw: '', value: null, resolution: 0, isPercent: false };
  if (typeof input === 'number') return { raw: String(input), value: input, resolution: 0, isPercent: false };

  const raw = input.replace(/\u00a0/g, ' ').trim();
  if (EMPTY.has(raw.toLowerCase())) return { raw, value: null, resolution: 0, isPercent: false };

  let s = raw.replace(/\s+/g, '');
  let negative = false;
  if (/^\(.*\)$/.test(s)) { negative = true; s = s.slice(1, -1); }
  if (s.startsWith('-') || s.startsWith('−') || s.startsWith('–')) { negative = !negative; s = s.slice(1); }
  s = s.replace(/^[$€£]/, '');
  if (s.startsWith('-') || s.startsWith('−')) { negative = !negative; s = s.slice(1); }

  let isPercent = false;
  if (s.endsWith('%')) { isPercent = true; s = s.slice(0, -1); }

  let multiplier = 1;
  const last = s.slice(-1).toUpperCase();
  if (SUFFIX[last]) { multiplier = SUFFIX[last]; s = s.slice(0, -1); }

  s = s.replace(/,/g, '');
  if (!/^\d*\.?\d+$/.test(s)) {
    throw new Error(`Cannot read a number from "${raw}"`);
  }
  const decimals = s.includes('.') ? s.split('.')[1].length : 0;
  let value = Number(s) * multiplier;
  let resolution = Math.pow(10, -decimals) * multiplier;
  if (isPercent) { value = value / 100; resolution = resolution / 100; }
  if (negative) value = -value;
  return { raw, value, resolution, isPercent };
}

/** Formats a number the way a business reader expects, for the report. */
export function formatValue(value: number | null | undefined, format: string | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  switch (format) {
    case 'currency': {
      const s = Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return value < 0 ? `-$${s}` : `$${s}`;
    }
    case 'percent':
      return `${(value * 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
    case 'count':
      return value.toLocaleString('en-US', { maximumFractionDigits: 0 });
    case 'seconds':
      return `${value.toFixed(2)} s`;
    default:
      return value.toLocaleString('en-US', { maximumFractionDigits: 4 });
  }
}
