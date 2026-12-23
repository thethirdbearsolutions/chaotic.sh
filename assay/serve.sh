#!/usr/bin/env bash
# Serve one app on its own copy of the database.
#   assay/serve.sh CHECKOUT PORT RUN_DIR [SEED_DB]
# With no SEED_DB it starts empty (that's how the seed itself is made).
set -euo pipefail
co="$1"; port="$2"; run="$3"; mkdir -p "$run"; rm -f "$run"/app.db*
[ -z "${4:-}" ] || { cp "$4" "$run/app.db"; cp "$(dirname "$4")/truth.json" "$run/"; }
cd "$co/backend"
export DATABASE_URL="sqlite+aiosqlite:///$run/app.db" SECRET_KEY=made-up-data-only BCRYPT_ROUNDS=4
exec uv run uvicorn app.main:app --host 127.0.0.1 --port "$port" --log-level warning > "$run/server.log" 2>&1
