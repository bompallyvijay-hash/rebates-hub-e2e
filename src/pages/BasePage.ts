import { Locator, Page, test } from '@playwright/test';
import { L, TODO_PREFIX } from '../locators/rebate-hub.locators';

export class LocatorNotConfiguredError extends Error {
  constructor(public readonly key: string, public readonly description: string) {
    super(`Locator "${key}" is not configured yet (${description}). Fill it in src/locators/rebate-hub.locators.ts`);
    this.name = 'LocatorNotConfiguredError';
  }
}

/** Reads a dotted key such as "cards.totalInvoiced.value" from the locator tree. */
export function selectorFor(key: string, params: Record<string, string> = {}): string {
  const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], L);
  if (typeof value !== 'string') throw new Error(`Unknown locator key "${key}"`);
  if (value.startsWith(TODO_PREFIX)) throw new LocatorNotConfiguredError(key, value.slice(TODO_PREFIX.length));
  return Object.entries(params).reduce((s, [k, v]) => s.split(`{${k}}`).join(v.replace(/"/g, '\\"')), value);
}

export function isConfigured(key: string): boolean {
  try { selectorFor(key); return true; } catch { return false; }
}

/**
 * Skips the current test with a clear "Not configured" note if any of the
 * given locator keys are still placeholders.
 */
export function requireLocators(...keys: string[]): void {
  const missing = keys.filter((k) => !isConfigured(k));
  test.skip(missing.length > 0, `Not configured – locators needed: ${missing.join(', ')}`);
}

export abstract class BasePage {
  constructor(protected readonly page: Page) {}

  protected loc(key: string, params?: Record<string, string>, within?: Locator): Locator {
    const sel = selectorFor(key, params);
    return within ? within.locator(sel) : this.page.locator(sel);
  }

  protected async textOf(key: string, within?: Locator): Promise<string> {
    const el = this.loc(key, undefined, within).first();
    await el.waitFor({ state: 'visible' });
    return (await el.innerText()).trim();
  }

  async waitForIdle(): Promise<void> {
    if (isConfigured('shell.loadingSpinner')) {
      await this.loc('shell.loadingSpinner').first().waitFor({ state: 'hidden', timeout: 60_000 }).catch(() => undefined);
    }
    await this.page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => undefined);
  }
}
