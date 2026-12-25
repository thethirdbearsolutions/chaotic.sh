#!/usr/bin/env bash
# What /next promises, by keyboard in a real browser (CHT-2541). Each script gets
# a server of its own on a fresh made-up database; they run side by side.
# Needs the backend's uv environment, `npm ci` in frontend/, and a Chromium for Playwright.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; repo="$(cd "$here/../../.." && pwd)"
work="$(mktemp -d)"; servers=()
trap 'kill "${servers[@]}" 2>/dev/null; wait 2>/dev/null; rm -rf "$work"' EXIT
(cd "$repo/frontend/next" && npm ci --no-audit --no-fund --silent && npm run --silent build) || exit 1
cd "$repo/backend"
one() { # name port
    local base="http://127.0.0.1:$2"
    for _ in $(seq 1 120); do curl -sf "$base/health" > /dev/null && break; sleep 0.5; done
    node "$here/seed.mjs" "$base" 200 > "$work/$1.json" && python3 "$here/age.py" "$work/$1.db" \
        && BASE="$base" timeout 600 node "$here/$1.mjs" "$work/$1.json" > "$work/$1.out" 2>&1
}
runs=(); names=(writing undo ten desk gone unseen several words recall decided epics pictures); bad=0
for name in "${names[@]}"; do
    # A free one: on a taken port it would test whatever server is there.
    port="$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')"
    DATABASE_URL="sqlite+aiosqlite:///$work/$name.db" SECRET_KEY=demo-only-not-a-secret BCRYPT_ROUNDS=4 \
        uv run uvicorn app.main:app --host 127.0.0.1 --port "$port" --log-level warning > "$work/$name.log" 2>&1 &
    servers+=($!)
    one "$name" "$port" & runs+=($!)
done
for n in "${!names[@]}"; do
    if wait "${runs[$n]}"; then echo "ok   $here/${names[$n]}.mjs"; else
        bad=1; echo "FAIL $here/${names[$n]}.mjs"; cat "$work/${names[$n]}.out"; tail -n 40 "$work/${names[$n]}.log"
    fi
done
exit "$bad"
