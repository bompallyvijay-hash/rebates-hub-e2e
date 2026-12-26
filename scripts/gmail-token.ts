/**
 * One-time helper: gets a Gmail API refresh token for the OTP mailbox.
 *
 * 1. In Google Cloud Console: create a project, enable "Gmail API",
 *    create an OAuth client of type "Desktop app".
 * 2. Put GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in .env
 * 3. npm run gmail:token  → a browser opens, sign in with the OTP mailbox,
 *    allow read-only access → the refresh token is printed. Put it in GMAIL_REFRESH_TOKEN.
 */
import * as http from 'http';
import { google } from 'googleapis';
import { env } from '../src/utils/env';

const PORT = 53682;
const redirect = `http://127.0.0.1:${PORT}/oauth2callback`;
const client = new google.auth.OAuth2(env('GMAIL_CLIENT_ID'), env('GMAIL_CLIENT_SECRET'), redirect);
const url = client.generateAuthUrl({ access_type: 'offline', prompt: 'consent', scope: ['https://www.googleapis.com/auth/gmail.readonly'] });

const server = http.createServer(async (req, res) => {
  if (!req.url?.startsWith('/oauth2callback')) { res.end(); return; }
  const code = new URL(req.url, redirect).searchParams.get('code');
  const { tokens } = await client.getToken(code!);
  res.end('Done - you can close this tab and go back to the terminal.');
  console.log('\nGMAIL_REFRESH_TOKEN=' + tokens.refresh_token + '\n');
  server.close();
});
server.listen(PORT, () => {
  console.log('Open this URL, sign in with the OTP mailbox and allow access:\n\n' + url + '\n');
});
