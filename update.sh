#!/bin/bash
# ============================================================================
#  Rebates Hub tests – UPDATE to a newer zip, keeping your settings
#  1. Download the new rebates-hub-e2e.zip (do NOT double-click it)
#  2. In Terminal, in this folder:   bash update.sh
#  Keeps: .env.* (users/passwords), saved sign-ins, your Excel files, installed packages.
# ============================================================================
set -u
cd "$(dirname "$0")" || exit 1
B=$'\033[1m'; G=$'\033[32m'; R=$'\033[31m'; N=$'\033[0m'
ZIP="${1:-$(ls -t ~/Downloads/rebates-hub-e2e*.zip 2>/dev/null | head -1)}"
[ -f "$ZIP" ] || { echo "  ${R}No rebates-hub-e2e*.zip found in Downloads.${N} Download it first, or: bash update.sh /path/to/the.zip"; exit 1; }
echo "  Updating from: $ZIP"
TMP=$(mktemp -d)
unzip -q "$ZIP" -d "$TMP" || { echo "  ${R}Could not unzip $ZIP${N}"; exit 1; }
SRC="$TMP/rebates-hub-e2e"
[ -d "$SRC" ] || { echo "  ${R}That zip does not contain a rebates-hub-e2e folder.${N}"; exit 1; }
cp -R "$SRC/." .          # overwrites framework files only; .env.*, .auth, node_modules are not in the zip
rm -rf "$TMP"
chmod +x setup.sh run.sh update.sh 2>/dev/null
echo "  Installing any new packages…"
npm install --no-fund --no-audit --loglevel=error || { echo "  ${R}npm install failed${N} – run: bash setup.sh"; exit 1; }
echo "  ${G}✓ Updated.${N} Your settings were kept. Next:  ${B}bash run.sh${N}"
