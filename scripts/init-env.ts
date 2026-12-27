/**
 * Creates the settings file for one environment:   npm run init:env -- cte
 * Writes .env.<env> with every setting needed and CHANGE_ME where you must fill in.
 * Never overwrites an existing file.
 */
import * as fs from 'fs';
import * as path from 'path';
import { PROJECT_ROOT } from '../src/utils/env';
import { ENVIRONMENTS } from '../config/environments';

const name = (process.argv[2] || process.env.TEST_ENV || '').toLowerCase();
if (!(name in ENVIRONMENTS)) {
  console.error(`Usage: npm run init:env -- <env>   (one of: ${Object.keys(ENVIRONMENTS).join(', ')})`);
  process.exit(1);
}
const file = path.join(PROJECT_ROOT, `.env.${name}`);
if (fs.existsSync(file)) {
  console.log(`.env.${name} already exists – run  bash setup.sh  again to change it`);
  process.exit(0);
}
const edge = process.platform !== 'darwin' || fs.existsSync('/Applications/Microsoft Edge.app');
fs.writeFileSync(file, `# Settings for ${ENVIRONMENTS[name as keyof typeof ENVIRONMENTS].label}. Replace every CHANGE_ME. Never commit this file.
TEST_ENV=${name}
HEADLESS=false
BROWSERS=${edge ? 'msedge' : 'chrome'}

# Internal user – your myPBM sign-in (the code is emailed to this address)
INTERNAL_USERNAME=CHANGE_ME
INTERNAL_PASSWORD=CHANGE_ME

# External (client) user – leave CHANGE_ME to skip external tests
EXTERNAL_USERNAME=CHANGE_ME
EXTERNAL_PASSWORD=CHANGE_ME
# Clients mapped to the external user (separate with ;)
EXTERNAL_CLIENTS=CENTRAL STATES H&W FU; HUNTINGTON INGALLS INDUSTRIES INC; SHARP HEALTH PLAN

# Verification code: when the sign-in page asks for it, type the emailed code into the
# browser yourself – the tests never read any mailbox. Minutes allowed for typing it:
OTP_TIMEOUT_SECONDS=300
`);
console.log(`Created .env.${name}. Next:\n  1. open -a "Visual Studio Code" .env.${name}   (replace every CHANGE_ME, save)
  2. bash run.sh`);
