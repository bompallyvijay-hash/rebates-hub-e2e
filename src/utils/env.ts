import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

let loaded = false;

/** Loads .env, then .env.<TEST_ENV> (which wins). Safe to call many times. */
export function loadEnvFiles(): void {
  if (loaded) return;
  const root = path.resolve(__dirname, '..', '..');
  const base = path.join(root, '.env');
  if (fs.existsSync(base)) dotenv.config({ path: base });
  const envName = (process.env.TEST_ENV || 'qa1').toLowerCase();
  const specific = path.join(root, `.env.${envName}`);
  if (fs.existsSync(specific)) dotenv.config({ path: specific, override: true });
  loaded = true;
}

export function env(name: string, fallback?: string): string {
  loadEnvFiles();
  const v = process.env[name];
  if (v === undefined || v === '') {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing setting ${name}. Add it to .env or .env.${process.env.TEST_ENV || 'qa1'} (see .env.example).`);
  }
  return v;
}

export function envOptional(name: string): string | undefined {
  loadEnvFiles();
  const v = process.env[name];
  return v === undefined || v === '' ? undefined : v;
}

export function envNumber(name: string, fallback: number): number {
  const v = envOptional(name);
  return v === undefined ? fallback : Number(v);
}

export const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
