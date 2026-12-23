#!/usr/bin/env bash
# The new app on made-up data: a fresh database, seeded, served on a local port.
#   frontend/next/dev/serve.sh            → http://127.0.0.1:24310/next
# Sign in as ada@example.com, demo-password-1. KEEP=1 reuses the last database.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; repo="$(cd "$here/../../.." && pwd)"
port="${PORT:-24310}"; work="${WORK:-/tmp/chaotic-next}"; mkdir -p "$work"
[ -n "${KEEP:-}" ] || rm -f "$work"/next.db*
if [ -z "${KEEP:-}" ] || [ ! -f "$repo/frontend/static/next/index.html" ]; then
  (cd "$here/.." && { [ -d node_modules ] || npm ci; } && npm run build)
fi
cd "$repo/backend"
DATABASE_URL="sqlite+aiosqlite:///$work/next.db" SECRET_KEY="made-up-data-not-a-secret" BCRYPT_ROUNDS=4 \
  uv run uvicorn app.main:app --host 127.0.0.1 --port "$port" > "$work/server.log" 2>&1 &
server=$!; trap 'kill $server' EXIT
until curl -sf "http://127.0.0.1:$port/health" >/dev/null; do sleep 1; done
[ -n "${KEEP:-}" ] || uv run python "$here/seed.py" "http://127.0.0.1:$port" "$work/next.db" "${ISSUES:-2000}" | tee "$work/seed.log" | grep -v '^{'
tail -1 "$work/seed.log" > "$work/seed.json"
echo "Ready: http://127.0.0.1:$port/next  (ada@example.com, demo-password-1)"
wait $server
