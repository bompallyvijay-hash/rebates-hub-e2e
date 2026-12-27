import { envOptional } from './env';

/**
 * The master clients mapped to the external (client) user.
 *
 *   EXTERNAL_CLIENTS='CENTRAL STATES H&W FU; HUNTINGTON INGALLS INDUSTRIES INC; SHARP HEALTH PLAN'
 *
 * Separate names with ";". A name only needs to be the start of the option text:
 * "CENTRAL STATES H&W FU" matches "CENTRAL STATES H&W FUND (2254229) · S-2997".
 * The older single-client setting EXTERNAL_ALLOWED_CLIENT still works.
 */
export function externalClients(): string[] {
  const raw = envOptional('EXTERNAL_CLIENTS') || envOptional('EXTERNAL_ALLOWED_CLIENT') || '';
  return [...new Set(raw.split(';').map(clientName).filter((c) => c && !/^CHANGE_ME$/i.test(c)))];
}

/** "CENTRAL STATES H&W FUND (2254229) · S-2997" → "CENTRAL STATES H&W FUND" */
export function clientName(text: string): string {
  return text.replace(/\s*\(.*$/, '').replace(/\s*·.*$/, '').replace(/\s+/g, ' ').trim();
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** Does this text (an option, a file's text, a service response) mention the client? */
export function mentions(text: string, client: string): boolean {
  return norm(text).includes(norm(clientName(client)));
}

/** Which mapped client an option is, if any. */
export function mappedClientFor(option: string, mapped = externalClients()): string | undefined {
  return mapped.find((c) => norm(clientName(option)).startsWith(norm(c)) || mentions(option, c));
}
