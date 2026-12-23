#!/usr/bin/env bash
# Build /next, start a server on a fresh made-up database, and leave it running.
#   frontend/next/dev/run.sh          then open http://127.0.0.1:24399/next
#   (ada@example.com / demo-password-1)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; repo="$(cd "$here/../../.." && pwd)"
port="${PORT:-24399}"; data="${DATA:-$(mktemp -d)}"
(cd "$repo/frontend/next" && npm install --no-audit --no-fund --silent && npm run --silent build)
cd "$repo/backend"
DATABASE_URL="sqlite+aiosqlite:///$data/demo.db" SECRET_KEY=demo-only-not-a-secret BCRYPT_ROUNDS=4 \
    uv run uvicorn app.main:app --host 127.0.0.1 --port "$port" --log-level warning & server=$!
trap 'kill $server' EXIT
until curl -sf "http://127.0.0.1:$port/health" > /dev/null; do sleep 0.5; done
node "$here/seed.mjs" "http://127.0.0.1:$port" "${ISSUES:-2000}" > "$data/seed.json"
python3 "$here/age.py" "$data/demo.db"
echo "Ready: http://127.0.0.1:$port/next   ada@example.com / demo-password-1"
wait $server
