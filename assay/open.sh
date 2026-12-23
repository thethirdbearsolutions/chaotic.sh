#!/usr/bin/env bash
# One reader's run: an app on a fresh copy of the data, and a browser to drive.
#   assay/open.sh APP(main|plumb|sill|stride) LETTER+NUMBER   e.g. open.sh sill c1
# Neutral letters keep the app's name out of what a reader sees.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; W="${W:-/workspace/w}"
app="$1"; id="$2"; n=$(( $(printf '%d' "'${id:0:1}") - 96 )); port=$((26000 + n * 10 + ${id:1})); drv=$((port + 1000))
path=/next; [ "$app" = main ] && path=/
setsid "$here/serve.sh" "$W/$app" "$port" "$W/runs/$id" "$W/data/app.db" < /dev/null &
until curl -sf "http://127.0.0.1:$port/health" > /dev/null; do sleep .3; done
NODE_PATH=$(npm root -g) setsid node "$here/drive.mjs" "$drv" "http://127.0.0.1:$port$path" "$W/reader/$id" "${3:-dark}" < /dev/null > "$W/runs/$id/drive.log" 2>&1 &
until grep -q driving "$W/runs/$id/drive.log" 2>/dev/null; do sleep .3; done
echo "$id: $app on $port, driver $drv"
