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
# Not `timeout`: a Mac has none (CHT-2764).
within() { # seconds command...
    python3 -c 'import subprocess, sys
sys.exit(subprocess.run(sys.argv[2:], timeout=float(sys.argv[1])).returncode)' "$@"
}
one() { # name port
    local base="http://127.0.0.1:$2"
    for _ in $(seq 1 120); do curl -sf "$base/health" > /dev/null && break; sleep 0.5; done
    node "$here/seed.mjs" "$base" 200 > "$work/$1.json" && python3 "$here/age.py" "$work/$1.db" \
        && BASE="$base" within 600 node "$here/$1.mjs" "$work/$1.json" > "$work/$1.out" 2>&1
}
runs=(); names=(writing undo ten desk gone unseen several words recall decided epics pictures documents triage repeats agent crew); bad=0
# Free ones, all held until the last is picked: on a taken port a script would
# test whatever server is there.
ports=($(python3 -c 'import socket, sys
held = [socket.create_server(("127.0.0.1", 0)) for _ in sys.argv[1:]]
print(*(s.getsockname()[1] for s in held))' "${names[@]}"))
for n in "${!names[@]}"; do
    name="${names[$n]}" port="${ports[$n]}"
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
