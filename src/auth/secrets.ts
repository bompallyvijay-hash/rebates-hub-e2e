import { execFileSync } from 'child_process';
import { currentEnvName } from '../../config/environments';
import type { UserRole } from './login';

/**
 * PASSWORDS – kept in the operating system's password store, never in .env files:
 *
 *   Mac      macOS Keychain             (service "rebates-hub-e2e", account "<env>-<role>")
 *   Windows  Windows Credential Manager (Windows Credentials → Generic: "rebates-hub-e2e:<env>-<role>")
 *
 * so .env.<env> holds only user names and settings and can be shown in a demo.
 * `bash setup.sh` stores the passwords. INTERNAL_PASSWORD / EXTERNAL_PASSWORD in the
 * environment still win – for CI secrets and the offline self-tests.
 *
 * Mac: read/written only through Apple's `security` tool (which created the entries,
 * so macOS does not ask for permission each time).
 * Windows: through PowerShell and the Windows credential API (CredRead/CredWrite);
 * nothing extra to install. Passwords are handed over in an environment variable,
 * never on a command line, and never printed.
 */
export const KEYCHAIN_SERVICE = 'rebates-hub-e2e';
export const keychainAccount = (role: UserRole, env: string = currentEnvName()) => `${env}-${role}`;

type Store = 'mac' | 'windows' | 'none';
/** KEYCHAIN_TOOL points at a stand-in for Apple's `security` tool (offline self-tests). */
const macTool = () => process.env.KEYCHAIN_TOOL || 'security';
export function passwordStore(): Store {
  if (process.env.KEYCHAIN_TOOL || process.platform === 'darwin') return 'mac';
  if (process.platform === 'win32') return 'windows';
  return 'none';
}
export const passwordStoreName = () => ({ mac: 'the macOS Keychain', windows: 'Windows Credential Manager', none: 'environment variables' })[passwordStore()];

// ------------------------------------------------------------------ Windows
const WIN_TYPE = `
using System; using System.Runtime.InteropServices; using System.Text;
public static class RebatesHubCred {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct CREDENTIAL { public int Flags; public int Type; public string TargetName; public string Comment;
    public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten; public int CredentialBlobSize; public IntPtr CredentialBlob;
    public int Persist; public int AttributeCount; public IntPtr Attributes; public string TargetAlias; public string UserName; }
  [DllImport("advapi32.dll", EntryPoint = "CredWriteW", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredWrite(ref CREDENTIAL c, int flags);
  [DllImport("advapi32.dll", EntryPoint = "CredReadW", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredRead(string target, int type, int flags, out IntPtr cred);
  [DllImport("advapi32.dll", EntryPoint = "CredDeleteW", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CredDelete(string target, int type, int flags);
  [DllImport("advapi32.dll")] static extern void CredFree(IntPtr cred);
  public static void Write(string target, string user, string secret) {
    byte[] b = Encoding.Unicode.GetBytes(secret);
    CREDENTIAL c = new CREDENTIAL(); c.Type = 1; c.TargetName = target; c.UserName = user; c.Persist = 2;
    c.CredentialBlobSize = b.Length; c.CredentialBlob = Marshal.AllocHGlobal(b.Length); Marshal.Copy(b, 0, c.CredentialBlob, b.Length);
    try { if (!CredWrite(ref c, 0)) throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error()); }
    finally { Marshal.FreeHGlobal(c.CredentialBlob); }
  }
  public static string Read(string target) {
    IntPtr p; if (!CredRead(target, 1, 0, out p)) return null;
    try { CREDENTIAL c = (CREDENTIAL)Marshal.PtrToStructure(p, typeof(CREDENTIAL));
      return c.CredentialBlobSize > 0 ? Marshal.PtrToStringUni(c.CredentialBlob, c.CredentialBlobSize / 2) : ""; }
    finally { CredFree(p); }
  }
  public static void Delete(string target) { CredDelete(target, 1, 0); }
}`;

function winPowerShell(action: 'read' | 'write' | 'delete', target: string, secret = ''): string {
  // the C# type comes in RH_TYPE, the values in RH_TARGET / RH_SECRET – nothing sensitive on the command line
  const script = [
    "$ErrorActionPreference = 'Stop'",
    'Add-Type -TypeDefinition $env:RH_TYPE',
    action === 'read'
      ? '$v = [RebatesHubCred]::Read($env:RH_TARGET); if ($v -ne $null) { [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($v)) }'
      : action === 'write'
        ? '[RebatesHubCred]::Write($env:RH_TARGET, $env:RH_TARGET, $env:RH_SECRET)'
        : '[RebatesHubCred]::Delete($env:RH_TARGET)',
  ].join('; ');
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
    env: { ...process.env, RH_TYPE: WIN_TYPE, RH_TARGET: target, RH_SECRET: secret },
  }).trim();
}
const winTarget = (role: UserRole, env?: string) => `${KEYCHAIN_SERVICE}:${keychainAccount(role, env)}`;

// ------------------------------------------------------------------ store API
export function keychainRead(role: UserRole, env?: string): string | undefined {
  try {
    switch (passwordStore()) {
      case 'mac':
        return execFileSync(macTool(), ['find-generic-password', '-s', KEYCHAIN_SERVICE, '-a', keychainAccount(role, env), '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/\n$/, '') || undefined;
      case 'windows': {
        const b64 = winPowerShell('read', winTarget(role, env));
        return b64 ? Buffer.from(b64, 'base64').toString('utf8') : undefined;
      }
      default:
        return undefined;
    }
  } catch {
    return undefined;
  }
}

export function keychainWrite(role: UserRole, password: string, env?: string): void {
  switch (passwordStore()) {
    case 'mac':
      // -U updates an existing entry instead of failing
      execFileSync(macTool(), ['add-generic-password', '-U', '-s', KEYCHAIN_SERVICE, '-a', keychainAccount(role, env), '-l', `Rebates Hub tests (${keychainAccount(role, env)})`, '-w', password], { stdio: 'ignore' });
      return;
    case 'windows':
      winPowerShell('write', winTarget(role, env), password);
      return;
    default:
      throw new Error('No password store on this system – set INTERNAL_PASSWORD / EXTERNAL_PASSWORD as environment variables (e.g. CI secrets)');
  }
}

export function keychainDelete(role: UserRole, env?: string): void {
  try {
    if (passwordStore() === 'mac') execFileSync(macTool(), ['delete-generic-password', '-s', KEYCHAIN_SERVICE, '-a', keychainAccount(role, env)], { stdio: 'ignore' });
    else if (passwordStore() === 'windows') winPowerShell('delete', winTarget(role, env));
  } catch { /* not there */ }
}

const placeholder = (v?: string) => !v || /^CHANGE_ME$/i.test(v) || /^KEYCHAIN$/i.test(v);

/** The password for a user: environment variable first, then the password store. */
export function passwordFor(role: UserRole): string | undefined {
  const fromEnv = process.env[`${role.toUpperCase()}_PASSWORD`];
  if (!placeholder(fromEnv)) return fromEnv;
  return keychainRead(role);
}

/** Where the password comes from (for messages – never the password itself). */
export function passwordSource(role: UserRole): 'environment' | 'keychain' | 'missing' {
  if (!placeholder(process.env[`${role.toUpperCase()}_PASSWORD`])) return 'environment';
  return keychainRead(role) ? 'keychain' : 'missing';
}
