// Plain Node (no packages needed): stops npm commands with a clear message when setup hasn't been run.
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const need = ['@playwright/test', 'ts-node', 'cross-env', 'exceljs'];
const missing = need.filter((p) => !fs.existsSync(path.join(root, 'node_modules', p)));
if (missing.length) {
  console.error('\n  \x1b[31mThe test packages are not installed in this folder yet.\x1b[0m');
  console.error('  Type:  \x1b[1mbash setup.sh\x1b[0m   (it installs everything and asks for your settings)\n');
  process.exit(1);
}
