import { exec } from 'child_process';
import * as path from 'path';

const file = path.resolve(__dirname, '..', 'reports', 'business', 'index.html');
const cmd = process.platform === 'win32' ? `start "" "${file}"` : process.platform === 'darwin' ? `open "${file}"` : `xdg-open "${file}"`;
exec(cmd);
console.log(file);
