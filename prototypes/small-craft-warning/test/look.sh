#!/bin/sh
# test/look.sh job...  build once, then capture jobs two at a time (see shot.mjs)
cd "$(dirname "$0")/.." && npx vite build 2>&1 | grep -i -A3 "error\|✓" || exit 1
[ -f dist/index.html ] || exit 1
printf '%s\n' "$@" | xargs -d '\n' -P ${J:-1} -I{} timeout 100 node test/shot.mjs "file://$PWD/dist/index.html" shots "{}"
