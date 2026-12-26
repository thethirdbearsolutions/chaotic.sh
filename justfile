# Chaotic - Issue Tracking for Agents

# "$@" is what a recipe was given, spaces and quotes unharmed. Not the
# attribute of the same name: a `just` from before 1.29 refuses the whole file
# for it, and servers run `just sync` to upgrade.
set positional-arguments

# Default recipe: show available commands
default:
    @just --list

# Sync all dependencies (including dev) for every project `just lint`/`test-*` touch.
# --locked installs exactly the committed uv.lock and fails if it is stale
# (CHT-1201); after changing any pyproject.toml (a chaotic-cli version bump
# included: all three locks record it), run `just lock` and commit the result.
# `chaotic system install`/`upgrade` run this recipe on the server.
sync:
    cd backend && uv sync --locked --extra dev
    cd cli && uv sync --locked
    cd e2e && uv sync --locked

# Re-resolve every uv.lock after a pyproject.toml change (then commit them)
lock:
    cd backend && uv lock
    cd cli && uv lock
    cd e2e && uv lock

# Sync backend dependencies
sync-backend:
    cd backend && uv sync --locked --extra dev

# Sync CLI dependencies
sync-cli:
    cd cli && uv sync --locked

# Run after changing a model, and after `oxyde makemigrations`, which writes
# the raw stubs (invalid stub syntax) again (CHT-1386).
# Regenerate the Oxyde .pyi stubs, cleaned
stubs:
    cd backend && uv run python -m app.utils.oxyde_stubs

# Run the backend server (with hot reload)
serve:
    cd backend && uv run uvicorn app.main:app --reload --port 24267 --no-proxy-headers

# Run the backend server (production mode, supports PORT and DATABASE_URL env vars).
# --frozen: run the env `just sync` built; never re-resolve or rewrite uv.lock (CHT-1201).
# --timeout-graceful-shutdown 3 (CHT-1474, CHT-2000): without it uvicorn waits forever for
# open connections on SIGTERM, and /mcp streaming clients never close theirs, so a
# stop sat until systemd's SIGKILL. 3s lets ordinary in-flight API requests (all
# short) finish; MCP clients reconnect. It is short because every upgrade's
# stopped window starts with it, and open /mcp streams always use all of it. It must stay under the unit's
# TimeoutStopSec (SYSTEMD_TIMEOUT_STOP_SEC in cli/src/cli/system.py; a cli test pins both).
# --no-proxy-headers (CHT-1586): the app itself applies X-Forwarded-For from the
# proxies in FORWARDED_ALLOW_IPS (backend/app/config.py, validated: never "*"), so
# uvicorn must not apply its own copy of that list as well.
# ${LISTEN_FDS:+--fd 3} (CHT-1970): started by chaotic.socket, systemd passes the
# listening socket as fd 3 and uvicorn serves it instead of binding HOST:PORT
# itself, so the port stays open across restarts. Unset otherwise (launchd, a
# unit without the socket), and then uvicorn binds as before.
serve-prod:
    cd backend && uv run --frozen uvicorn app.main:app --host ${HOST:-127.0.0.1} --port ${PORT:-24267} ${LISTEN_FDS:+--fd 3} --timeout-graceful-shutdown 3 --no-proxy-headers

# Run all test suites (backend, frontend, CLI)
test-all: test-backend test-frontend test-next test-cli

# Actions CI runs only by hand and at releases (CHT-2140), so this is the
# gate before every push. Left out: cli/scripts/test-each-file.sh (GNU-only)
# and the CLI coverage report. Add `just ci-android` when a change touches
# android/.
# The CI workflow's suites, locally: run before every push
ci: sync lint
    cd frontend && npm ci && npm run lint && npm run test:coverage
    cd frontend/next && npm ci && npm run check && npm test
    cd backend && uv run pytest --cov=app --cov-report=term-missing -q
    cd cli && uv run --isolated --locked --python 3.10 pytest -q
    cd cli && uv run --isolated --locked --python 3.14 pytest -q
    cd e2e && uv run pytest -q
    bash scripts/sqlite-backup.test.sh
    bash scripts/android-release.test.sh
    bash scripts/check-generated-defaults.test.sh
    android/scripts/generate-api-client.sh --check
    cd frontend && npx playwright install chromium && npx vite build && cd .. && frontend/speed/run.sh
    frontend/next/dev/check.sh

# Everything but the emulator smoke test; see scripts/ci-android.sh.
# The CI workflow's Android job, locally
ci-android:
    scripts/ci-android.sh

# Run last before merging: is main held or red, are its migrations in order? (CHT-2672, CHT-2702)
before-merge *args:
    python3 scripts/check-merge.py "$@"

# Ask everybody not to merge for a while: just hold-main "why, CHT-1234" (CHT-2702)
hold-main *args:
    python3 scripts/hold-main.py "$@"

# After every few merges: does everything pass on main itself? (CHT-2703)
check-main *args:
    python3 scripts/check-main.py "$@"

# Before a release: do this checkout and the versions people have work together? (CHT-2762)
check-versions *args:
    python3 scripts/check-versions.py "$@"

# Pyflakes-rule lint for backend, CLI and e2e (what CI runs; CHT-1362, CHT-1382)
lint:
    cd backend && uv run ruff check .
    cd cli && uv run ruff check . ../testdata
    cd e2e && uv run ruff check .

# Run backend tests
test-backend:
    cd backend && uv run pytest

# Run backend tests (alias)
test: test-backend

# Run all test suites with coverage
cov-all: cov-backend cov-frontend cov-cli

# Run backend tests with coverage
cov-backend:
    cd backend && uv run pytest --cov=app --cov-report=term-missing

# Run frontend tests with coverage
cov-frontend:
    cd frontend && npm run test:coverage

# Run CLI tests with coverage
cov-cli:
    cd cli && uv run pytest --cov=cli --cov=chaotic_mcp_tools --cov-report=term-missing

# Run backend tests with coverage (alias)
test-cov: cov-backend

# Install/reinstall CLI globally (editable)
install-cli:
    uv tool install --editable cli --reinstall

# Run database migrations (set DATABASE_URL to target a non-default DB)
migrate:
    cd backend && uv run oxyde migrate

# Install frontend dependencies
fe-install:
    cd frontend && npm install

# Build frontend bundle
fe-build:
    cd frontend && npm run build

# Run frontend tests
test-frontend:
    cd frontend && npm test

# Run the next web app's tests (frontend/next)
test-next:
    cd frontend/next && npm test

# Run frontend tests (alias)
fe-test: test-frontend

# Run frontend dev server (with hot reload)
fe-dev:
    cd frontend && npm run dev

# Open the web UI in browser
open:
    open http://localhost:24267

# Show CLI status
status:
    chaotic status

# Initialize CLI in current directory
init:
    chaotic init

# Build CLI package
cli-build:
    rm -rf cli/dist/
    cd cli && uv build

# Publish CLI to PyPI (requires PYPI_TOKEN env var)
cli-publish: cli-build
    cd cli && uv publish --token ${PYPI_TOKEN}

# Run CLI tests
test-cli:
    cd cli && uv run pytest

# Run CLI tests (alias)
cli-test: test-cli

# Regenerate the Android app's API client from the backend's OpenAPI schema (CHT-1609)
android-client:
    android/scripts/generate-api-client.sh

# Clean up Python cache files
clean:
    find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
    find . -type d -name .pytest_cache -exec rm -rf {} + 2>/dev/null || true
    find . -type f -name "*.pyc" -delete 2>/dev/null || true
    rm -rf cli/dist/
