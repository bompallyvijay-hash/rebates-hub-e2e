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

cat <<EOF

${B}What do you want to do in ${ENVN}?${N}
  1) Sign in – internal user   (browser opens; type the emailed code IN THE BROWSER)
  2) Sign in – external user
  3) Run ALL tests
  4) Data checks only (dashboard values vs Excel)
  5) External-user tests only
  6) Smoke tests (quick)
  7) Run one scenario (pick from a list)
  8) Open the business report of the last run
  9) Check setup (doctor)
  0) Show expected values from the Excel (no browser)
EOF
read -r -p "Choose [1]: " C
C=${C:-1}

case "$C" in
  1) FORCE_LOGIN=true npx playwright test --project=setup --grep "internal" ; X=$? ;;
  2) FORCE_LOGIN=true npx playwright test --project=setup --grep "external" ; X=$? ;;
  3) npx playwright test ; X=$? ;;
  4) npx playwright test --grep "@data" ; X=$? ;;
  5) npx playwright test --grep "external" ; X=$? ;;
  6) npx playwright test --grep "@smoke" ; X=$? ;;
  7)
    IDS=$(npx ts-node -T -e "const {scenariosForCurrentEnv}=require('./src/engine/scenarios');scenariosForCurrentEnv().forEach((s:any)=>console.log(s.id+'|'+s.name))")
    [ -z "$IDS" ] && { echo "No scenarios run in $ENVN (config/scenarios.yaml)"; exit 1; }
    echo; i=0; echo "$IDS" | while IFS='|' read -r id name; do i=$((i+1)); echo "  $i) $name"; done
    read -r -p "Number: " K
    NAME=$(echo "$IDS" | sed -n "${K}p" | cut -d'|' -f2)
    [ -z "$NAME" ] && { echo "Not in the list"; exit 1; }
    npx playwright test --grep "$(printf '%s' "$NAME" | sed 's/[][()*+?.^$|\\]/\\&/g')" ; X=$? ;;
  8) npx ts-node scripts/open-business-report.ts ; X=$? ;;
  9) npx ts-node scripts/doctor.ts ; X=$? ;;
  0)
    IDS=$(npx ts-node -T -e "const {scenariosForCurrentEnv}=require('./src/engine/scenarios');scenariosForCurrentEnv().forEach((s:any)=>console.log(s.id))")
    echo "$IDS" | nl -w3 -s') '
    read -r -p "Number: " K
    npx ts-node scripts/print-expected.ts "$(echo "$IDS" | sed -n "${K}p")" ; X=$? ;;
  *) echo "Unknown choice"; exit 1 ;;
esac

echo
case "$C" in 3|4|5|6|7) echo "Business report:  bash run.sh  → 8   (or open reports/business/index.html)";; esac
exit ${X:-0}
