#!/bin/bash
# ============================================================================
#  Rebates Hub tests – ONE-TIME SETUP
#
#  How to run (Mac): open Terminal in this folder and type
#      bash setup.sh
#  It asks a few questions and does everything else. Safe to run again.
# ============================================================================
set -u
cd "$(dirname "$0")" || exit 1

B=$'\033[1m'; G=$'\033[32m'; R=$'\033[31m'; Y=$'\033[33m'; N=$'\033[0m'
ok()   { echo "  ${G}✓${N} $1"; }
warn() { echo "  ${Y}!${N} $1"; }
stop() { echo; echo "  ${R}✗ $1${N}"; echo; echo "  Fix that, then run ${B}bash setup.sh${N} again."; echo; exit 1; }
step() { echo; echo "${B}Step $1${N}"; }
# reads one answer; if the input is closed (no keyboard), stop instead of asking forever
ask()  { local a; if ! read -r -p "  $1 " a; then echo >&2; echo "  Input closed – setup stopped. Run it in a Terminal window: bash setup.sh" >&2; kill -TERM $$; exit 1; fi; echo "$a"; }
secret() { local a; if ! read -r -s -p "    $1 " a; then echo >&2; kill -TERM $$; exit 1; fi; echo >&2; echo "$a"; }
lower() { echo "$1" | tr '[:upper:]' '[:lower:]'; }

echo
echo "${B}Rebates Hub tests – setup${N}"
echo "This takes about 5 minutes. Press Enter to accept the value in [brackets]."

# ---------------------------------------------------------------- 1. Node.js
step "1 of 7 – Node.js"
if ! command -v node >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then
    echo "  Installing Node.js 22 with Homebrew…"
    brew install node@22 || stop "Homebrew could not install Node.js."
    NODE_BIN="$(brew --prefix)/opt/node@22/bin"
    export PATH="$NODE_BIN:$PATH"
    grep -q "node@22/bin" ~/.zshrc 2>/dev/null || echo "export PATH=\"$NODE_BIN:\$PATH\"" >> ~/.zshrc
  else
    stop "Node.js is not installed. Download the LTS installer from https://nodejs.org (or ask IT), install it, close and reopen Terminal."
  fi
fi
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 18 ] || stop "Node.js $(node -v) is too old – install version 20 or 22 from https://nodejs.org."
ok "Node.js $(node -v)"

# ---------------------------------------------------------------- 2. packages
step "2 of 7 – Installing the test packages (1–2 minutes)"
if ! npm install --no-fund --no-audit --loglevel=error; then
  stop "npm install failed. On the company network npm may need the internal registry – ask a developer for the 'npm registry' URL and run: npm config set registry <URL>"
fi
ok "packages installed"

# ---------------------------------------------------------------- 3. browser
step "3 of 7 – Browser"
echo "  Downloading Playwright's own Chromium (used by the self-test)…"
npx playwright install chromium >/dev/null 2>&1 && ok "Chromium ready" || warn "Chromium download failed – the self-test may not run, real tests can still use Chrome/Edge"
if [ -d "/Applications/Microsoft Edge.app" ]; then BROWSER=msedge; ok "tests will run in Microsoft Edge"
elif [ -d "/Applications/Google Chrome.app" ]; then BROWSER=chrome; ok "tests will run in Google Chrome"
else BROWSER=chromium; warn "neither Chrome nor Edge found – tests will use Playwright's Chromium"; fi

# ---------------------------------------------------------------- 4. environment
step "4 of 7 – Environment"
LAST=$(cat .last-env 2>/dev/null || echo cte)
while true; do
  ENVN=$(lower "$(ask "Which environment? qa / qa1 / dev1 / cte / cte1 [$LAST]:")")
  ENVN=${ENVN:-$LAST}
  case "$ENVN" in qa|qa1|dev1|cte|cte1) break ;; *) echo "  Please type one of: qa qa1 dev1 cte cte1" ;; esac
done
echo "$ENVN" > .last-env
ok "environment: $ENVN"

# ---------------------------------------------------------------- 5. settings
# passwords go to the system password store: macOS Keychain, or Windows Credential Manager (Git Bash)
STORE=""
case "$(uname -s)" in
  Darwin) STORE="the macOS Keychain" ;;
  MINGW*|MSYS*|CYGWIN*) STORE="Windows Credential Manager" ;;
esac
if [ -n "$STORE" ]; then step "5 of 7 – Users and sign-in (user names in .env.$ENVN, passwords in $STORE)"
else step "5 of 7 – Users and sign-in (saved only on this computer, in .env.$ENVN)"; fi
# stores a password in the Keychain (passed in the environment, never on the command line or on screen)
kc_set() { KC_PASSWORD="$2" npx ts-node -T scripts/keychain.ts set "$ENVN" "$1" || stop "Could not save the $1 password in $STORE"; }
q() { case "$1" in *"'"*) printf '"%s"' "$(printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g')" ;; *) printf "'%s'" "$1" ;; esac; }
WRITE=yes
if [ -f ".env.$ENVN" ]; then
  KEEP=$(lower "$(ask "Settings for $ENVN already exist. Keep them? [Y/n]:")")
  [ "$KEEP" = "n" ] || WRITE=no
fi
if [ "$WRITE" = yes ]; then
  echo "  Internal user (signs in without a code):"
  while true; do IU=$(ask "  Email:"); [ -n "$IU" ] && break; done
  while true; do IP=$(secret "Password (not shown while typing):"); [ -n "$IP" ] && break; done
  echo "  External (client) user – signs in with an emailed code you type in the browser. Press Enter to skip:"
  EU=$(ask "  Email []:")
  EP=""
  EC=""
  if [ -n "$EU" ]; then
    while true; do EP=$(secret "Password (not shown):"); [ -n "$EP" ] && break; done
    echo "  Clients mapped to this external user, separated by ;  (the start of each name is enough)"
    EC=$(ask "  Clients [CENTRAL STATES H&W FU; HUNTINGTON INGALLS INDUSTRIES INC; SHARP HEALTH PLAN]:")
    [ -z "$EC" ] && EC="CENTRAL STATES H&W FU; HUNTINGTON INGALLS INDUSTRIES INC; SHARP HEALTH PLAN"
  fi
  {
    echo "# Created by setup.sh on $(date '+%Y-%m-%d %H:%M'). Run 'bash setup.sh' again to change."
    echo "TEST_ENV=$ENVN"
    echo "HEADLESS=false"
    echo "BROWSERS=$BROWSER"
    echo "INTERNAL_USERNAME=$(q "$IU")"
    echo "EXTERNAL_USERNAME=$(q "$EU")"
    if [ -n "$STORE" ]; then
      echo "# Passwords are in $STORE (rebates-hub-e2e) – not in this file"
    else
      echo "INTERNAL_PASSWORD=$(q "$IP")"
      echo "EXTERNAL_PASSWORD=$(q "$EP")"
    fi
    echo "# Clients mapped to the external user (separate with ;) – the user must see all of these and no others"
    echo "EXTERNAL_CLIENTS=$(q "$EC")"
    echo "# Verification code: type it into the browser when asked (no mailbox is read). Seconds allowed:"
    echo "OTP_TIMEOUT_SECONDS=300"
  } > ".env.$ENVN"
  chmod 600 ".env.$ENVN"
  if [ -n "$STORE" ]; then
    kc_set internal "$IP"
    [ -n "$EP" ] && kc_set external "$EP"
    ok "saved .env.$ENVN (no passwords) and the passwords in $STORE"
  else
    ok "saved .env.$ENVN"
  fi
  IP=""; EP=""
else
  ok "keeping existing .env.$ENVN"
  # older files held the passwords: move them into the password store and out of the file
  [ -n "$STORE" ] && npx ts-node -T scripts/keychain.ts migrate "$ENVN"
fi

# external users: login URL (default = same myPBM sign-in as internal users)
EU_SET=$(grep -E "^EXTERNAL_USERNAME=.+" ".env.$ENVN" | grep -vE "=(''|\"\"|CHANGE_ME)$" || true)
if [ -n "$EU_SET" ] && [ "$WRITE" = yes ]; then
  SAME=$(lower "$(ask "Do external users sign in on the same myPBM page as you (Email → Password → code)? [Y/n]:")")
  if [ "$SAME" = "n" ]; then
    URL=$(ask "Paste the URL external users open:")
    [ -n "$URL" ] && echo "EXTERNAL_LOGIN_URL=$(q "$URL")" >> ".env.$ENVN" && warn "saved – that page may need its own locators (send screenshots)"
  else
    ok "external users use the myPBM sign-in"
  fi
fi

# ---------------------------------------------------------------- 6. Excel
step "6 of 7 – Rx Navigator Excel exports (data/source)"
mkdir -p data/source
COUNT=$(ls data/source/*.xlsx 2>/dev/null | wc -l | tr -d ' ')
FOUND=$(ls ~/Downloads/*Rebates*Distribution*.xlsx 2>/dev/null || true)
if [ -n "$FOUND" ]; then
  echo "  Found in Downloads:"; echo "$FOUND" | sed 's#^#    #'
  CP=$(lower "$(ask "Copy them into data/source? [Y/n]:")")
  if [ "$CP" != "n" ]; then echo "$FOUND" | while IFS= read -r f; do cp "$f" data/source/; done; ok "copied"; fi
elif [ "$COUNT" = "0" ]; then
  warn "no Excel in data/source – data tests will fail until you copy the export there (Finder: drag it into the data/source folder)"
else
  ok "$COUNT Excel file(s) already in data/source"
fi

# ---------------------------------------------------------------- 7. check
step "7 of 7 – Offline self-test"
echo "  Offline self-test (about 20 seconds)…"
if npx playwright test --project=unit --reporter=dot >/tmp/rebates-selftest.log 2>&1; then ok "self-test passed"
else warn "self-test had problems (details: /tmp/rebates-selftest.log) – continuing"; fi

echo "${B}Setup finished.${N} From now on just run:   ${B}bash run.sh${N}"
echo
