/**
 * Used by setup.sh – stores passwords in the system password store (macOS Keychain or
 * Windows Credential Manager) and moves any password found in .env.<env> into it
 * (removing it from the file).
 *
 *   KC_PASSWORD=… npx ts-node -T scripts/keychain.ts set <env> <internal|external>
 *   npx ts-node -T scripts/keychain.ts migrate <env>
 *   npx ts-node -T scripts/keychain.ts status <env>
 *
 * The password is passed in KC_PASSWORD (not on the command line), and never printed.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { keychainRead, keychainWrite, KEYCHAIN_SERVICE, passwordStoreName } from '../src/auth/secrets';
import { PROJECT_ROOT } from '../src/utils/env';

const [cmd, env, role] = process.argv.slice(2) as [string, string, 'internal' | 'external'];
if (!/^(qa|qa1|dev1|cte|cte1)$/.test(env || '')) { console.error('usage: keychain.ts set|migrate|status <env> [role]'); process.exit(2); }
const file = path.join(PROJECT_ROOT, `.env.${env}`);

if (cmd === 'set') {
  const pw = process.env.KC_PASSWORD || '';
  if (!pw || (role !== 'internal' && role !== 'external')) process.exit(2);
  keychainWrite(role, pw, env);
} else if (cmd === 'migrate') {
  if (!fs.existsSync(file)) process.exit(0);
  const vars = dotenv.parse(fs.readFileSync(file));
  let text = fs.readFileSync(file, 'utf8');
  const moved: string[] = [];
  for (const r of ['internal', 'external'] as const) {
    const key = `${r.toUpperCase()}_PASSWORD`;
    const v = vars[key];
    if (v && !/^(CHANGE_ME|KEYCHAIN)$/i.test(v)) { keychainWrite(r, v, env); moved.push(r); }
    text = text.replace(new RegExp(`^${key}=.*\\n?`, 'm'), '');
  }
  if (!/Passwords are in /.test(text)) text = text.replace(/\n?$/, `\n# Passwords are in ${passwordStoreName()} (${KEYCHAIN_SERVICE}) – not in this file\n`);
  fs.writeFileSync(file, text, { mode: 0o600 });
  console.log(moved.length ? `  moved ${moved.join(' and ')} password${moved.length > 1 ? 's' : ''} from .env.${env} into ${passwordStoreName()}` : '  no password left in the file');
} else if (cmd === 'status') {
  for (const r of ['internal', 'external'] as const) console.log(`  ${r}: ${keychainRead(r, env) ? `password in ${passwordStoreName()}` : `no password in ${passwordStoreName()}`}`);
} else process.exit(2);
