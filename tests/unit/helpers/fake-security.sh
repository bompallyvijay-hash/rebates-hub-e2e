#!/bin/bash
# Stand-in for macOS `security` (generic passwords only), storing entries in $FAKE_KEYCHAIN_FILE.
# Used by tests/unit/keychain.spec.ts – never by real runs.
F="${FAKE_KEYCHAIN_FILE:?}"; touch "$F"
cmd="$1"; shift; S=""; A=""; W=""; U=""; PRINT=""
while [ $# -gt 0 ]; do case "$1" in -s) S="$2"; shift;; -a) A="$2"; shift;; -l) shift;; -U) U=1;; -w) if [ $# -gt 1 ] && [ "${2#-}" = "$2" ]; then W="$2"; shift; else PRINT=1; fi;; esac; shift; done
key="$S|$A"
case "$cmd" in
  add-generic-password) grep -v "^$key|" "$F" > "$F.tmp"; mv "$F.tmp" "$F"; printf '%s|%s\n' "$key" "$(printf '%s' "$W" | base64)" >> "$F" ;;
  find-generic-password) line=$(grep "^$key|" "$F" | tail -1); [ -z "$line" ] && exit 44; echo "${line##*|}" | base64 -d; echo ;;
  delete-generic-password) grep -q "^$key|" "$F" || exit 44; grep -v "^$key|" "$F" > "$F.tmp"; mv "$F.tmp" "$F" ;;
  *) exit 1 ;;
esac
