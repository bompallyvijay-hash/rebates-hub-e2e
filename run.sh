#!/bin/bash
# ============================================================================
#  Rebates Hub tests – RUN MENU
#  Open Terminal in this folder and type:   bash run.sh
# ============================================================================
set -u
cd "$(dirname "$0")" || exit 1
B=$'\033[1m'; R=$'\033[31m'; N=$'\033[0m'

if [ ! -d node_modules/@playwright/test ] || [ ! -f .last-env ]; then
  echo; echo "  ${R}Setup has not been run in this folder yet.${N}  Type:  ${B}bash setup.sh${N}"; echo; exit 1
fi

ENVN=$(cat .last-env)
read -r -p "Environment qa / qa1 / dev1 / cte / cte1 [$ENVN]: " E
ENVN=$(echo "${E:-$ENVN}" | tr '[:upper:]' '[:lower:]')
case "$ENVN" in qa|qa1|dev1|cte|cte1) ;; *) echo "Unknown environment $ENVN"; exit 1 ;; esac
echo "$ENVN" > .last-env
if [ ! -f ".env.$ENVN" ]; then
  echo; echo "  ${R}No settings for $ENVN yet.${N}  Type:  ${B}bash setup.sh${N}  and choose $ENVN"; echo; exit 1
fi
export TEST_ENV=$ENVN
ts() { npx ts-node -T -e "$1"; }

cat <<EOF

${B}What do you want to do in ${ENVN}?${N}
  1) Sign in – internal user   (browser opens)
  2) Sign in – external user   (browser opens; type the emailed code IN THE BROWSER)
  3) Run everything (all tabs, all user stories)
  4) Data checks – all tabs (dashboard values vs the Rx Navigator export)
  5) Data checks – choose tabs
  6) User stories – choose stories
  7) Role checks (asks which role each user has now)
  8) Quick smoke test
  9) Open the business report of the last run
  e) Show expected values from the Excel (no browser)
EOF
read -r -p "Choose [1]: " C
C=${C:-1}
X=0

# Which users to test as (internal: no code; external: you type the emailed code in the browser)
case "$C" in 3|4|5|6|8)
  echo; echo "  Run as:  1) internal user   2) external user   3) both"
  read -r -p "  Choose [3]: " W
  case "${W:-3}" in 1) export TEST_USERS=internal;; 2) export TEST_USERS=external;; *) export TEST_USERS=internal,external;; esac
  echo "  Testing as: $TEST_USERS"
  ;;
esac

case "$C" in
  1) FORCE_LOGIN=true npx playwright test --project=setup --grep "internal" ; X=$? ;;
  2) FORCE_LOGIN=true npx playwright test --project=setup --grep "external" ; X=$? ;;
  3) npx playwright test ; X=$? ;;
  4) TABS=all npx playwright test --grep "@data" ; X=$? ;;
  5)
    echo; echo "  1) KPI tiles   2) Overview   3) Invoiced   4) Rebate Guarantee   5) Collected   6) Paid"
    read -r -p "Tabs (numbers separated by spaces, e.g. 1 6): " T
    KEYS=""
    for n in $T; do
      case "$n" in 1) K=tiles;; 2) K=overview;; 3) K=invoiced;; 4) K=rebateGuarantee;; 5) K=collected;; 6) K=paid;; *) echo "Ignoring $n"; continue;; esac
      KEYS="${KEYS:+$KEYS,}$K"
    done
    [ -z "$KEYS" ] && { echo "No tabs chosen"; exit 1; }
    echo "  Checking: $KEYS"
    TABS="$KEYS" npx playwright test --grep "Dashboard values match" ; X=$? ;;
  6)
    LIST=$(ts "const {loadStories}=require('./src/engine/stories');loadStories().forEach((s:any)=>console.log(s.id+'|'+s.title))")
    echo; echo "$LIST" | awk -F'|' '{printf "  %2d) %-18s %s\n", NR, $1, $2}'
    read -r -p "Stories (numbers separated by spaces, or Enter for all): " P
    if [ -z "$P" ]; then GREP="@story-"; else
      GREP=""
      for n in $P; do ID=$(echo "$LIST" | sed -n "${n}p" | cut -d'|' -f1); [ -n "$ID" ] && GREP="${GREP:+$GREP|}@story-$ID"; done
      [ -z "$GREP" ] && { echo "Not in the list"; exit 1; }
    fi
    npx playwright test --grep "$GREP" ; X=$? ;;
  7)
    ROLES=$(ts "const {loadRoles}=require('./src/engine/stories');Object.keys(loadRoles()).forEach(r=>console.log(r))")
    for U in INTERNAL EXTERNAL; do
      CUR=$(grep -E "^${U}_ROLE=" ".env.$ENVN" | tail -1 | cut -d= -f2- | tr -d "'\"")
      LU=$(echo "$U" | tr "[:upper:]" "[:lower:]"); echo; echo "  Which role does the $LU user have right now? (Enter = ${CUR:-skip this user})"
      echo "$ROLES" | awk '{printf "    %d) %s\n", NR, $0}'
      read -r -p "  Number: " K
      if [ -n "$K" ]; then
        NEW=$(echo "$ROLES" | sed -n "${K}p")
        [ -z "$NEW" ] && { echo "Not in the list"; exit 1; }
        NEWV="$NEW" KEY="${U}_ROLE" FILE=".env.$ENVN" node -e "
          const fs=require('fs');const f=process.env.FILE;let t=fs.readFileSync(f,'utf8');const k=process.env.KEY,v=process.env.NEWV;
          t=new RegExp('^'+k+'=.*$','m').test(t)?t.replace(new RegExp('^'+k+'=.*$','m'),k+'='+v):t.replace(/\n?$/,'\n')+k+'='+v+'\n';fs.writeFileSync(f,t);"
        echo "  Saved ${U}_ROLE=$NEW"
      fi
    done
    npx playwright test --grep "@story-TLFSIMUP-1051" ; X=$? ;;
  8) npx playwright test --grep "@smoke" ; X=$? ;;
  9) npx ts-node scripts/open-business-report.ts ; X=$? ;;
  e|E)
    IDS=$(ts "const {scenariosForCurrentEnv}=require('./src/engine/scenarios');scenariosForCurrentEnv().forEach((s:any)=>console.log(s.id))")
    echo "$IDS" | nl -w3 -s') '
    read -r -p "Number: " K
    npx ts-node scripts/print-expected.ts "$(echo "$IDS" | sed -n "${K}p")" ; X=$? ;;
  *) echo "Unknown choice"; exit 1 ;;
esac

echo
case "$C" in 3|4|5|6|7|8) echo "Business report:  bash run.sh  → 9   (or open reports/business/index.html)";; esac
exit ${X:-0}
