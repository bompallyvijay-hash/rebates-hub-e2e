import { test, expect } from '@playwright/test';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { keychainRead, keychainWrite, passwordFor, passwordSource } from '../../src/auth/secrets';
import { PROJECT_ROOT } from '../../src/utils/env';

/** Passwords in the (macOS) Keychain instead of .env files – tested with a stand-in for `security`. @unit */
test.describe('Passwords in the Keychain @unit', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kc-'));
  const env = { KEYCHAIN_TOOL: path.join(__dirname, 'helpers', 'fake-security.sh'), FAKE_KEYCHAIN_FILE: path.join(dir, 'kc.txt') };
  test.beforeAll(() => { Object.assign(process.env, env, { TEST_ENV: 'cte' }); delete process.env.INTERNAL_PASSWORD; delete process.env.EXTERNAL_PASSWORD; });

  test('stores and reads a password per environment and user, special characters included', () => {
    keychainWrite('internal', "S3cret#pa$$ 'q\"", 'cte');
    keychainWrite('external', 'other-env-pw', 'qa');
    expect(keychainRead('internal', 'cte')).toBe("S3cret#pa$$ 'q\"");
    expect(keychainRead('external', 'cte')).toBeUndefined();
    expect(keychainRead('external', 'qa')).toBe('other-env-pw');
  });

  test('sign-in uses the Keychain, but an environment variable (CI) wins', () => {
    keychainWrite('external', 'from-keychain', 'cte');
    expect(passwordFor('external')).toBe('from-keychain');
    expect(passwordSource('external')).toBe('keychain');
    process.env.EXTERNAL_PASSWORD = 'from-ci-secret';
    expect(passwordFor('external')).toBe('from-ci-secret');
    expect(passwordSource('external')).toBe('environment');
    process.env.EXTERNAL_PASSWORD = 'CHANGE_ME';
    expect(passwordFor('external')).toBe('from-keychain');
    delete process.env.EXTERNAL_PASSWORD;
  });

  test('setup moves passwords out of an old .env file into the Keychain', () => {
    const file = path.join(PROJECT_ROOT, '.env.cte1');
    const had = fs.existsSync(file) ? fs.readFileSync(file) : null;
    try {
      fs.writeFileSync(file, "TEST_ENV=cte1\nINTERNAL_USERNAME='a@b.com'\nINTERNAL_PASSWORD='Old#Pass 1'\nEXTERNAL_USERNAME='x@y.com'\nEXTERNAL_PASSWORD=\"it's\"\nOTP_TIMEOUT_SECONDS=300\n");
      const out = execFileSync('npx', ['ts-node', '-T', 'scripts/keychain.ts', 'migrate', 'cte1'], { cwd: PROJECT_ROOT, env: { ...process.env, ...env }, encoding: 'utf8' });
      expect(out).toContain('moved internal and external passwords');
      const text = fs.readFileSync(file, 'utf8');
      expect(text).not.toMatch(/PASSWORD=/);
      expect(text).toContain("INTERNAL_USERNAME='a@b.com'");
      expect(text).toContain('Passwords are in the macOS Keychain');
      expect(text).toContain('not in this file');
      expect(keychainRead('internal', 'cte1')).toBe('Old#Pass 1');
      expect(keychainRead('external', 'cte1')).toBe("it's");
    } finally {
      if (had) fs.writeFileSync(file, had); else fs.rmSync(file, { force: true });
    }
  });
});
