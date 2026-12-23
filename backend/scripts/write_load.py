"""Load-test writes from many agents at once (CHT-1975).

Starts the real server on a throwaway file database, with the settings
an installed server runs with, seeds it to about the size of a busy one,
then has N agents, each with its own API key, write as fast as they can
for a while: comments that mention one another, field updates, sub-issues
created under a few shared epics, claims with their releases, closes, and
document edits. The project has a claim and a close ritual, so a claim is
refused, attested and thereby made, and a close is attested first. A few
pollers read the project's activity feed beside them, as ``chaotic await``
does.

    cd backend && uv run python scripts/write_load.py                # without keys
    cd backend && uv run python scripts/write_load.py --keys         # as the CLI writes
    cd backend && uv run python scripts/write_load.py --mix claim    # one kind only

Prints a Markdown table per run: requests, p50/p95/p99/max latency and
every answer that was not a success. Clients retry nothing, so a failure
here is one a caller would have seen. Exits 1 if there was any.

It only ever talks to the server it starts. Never point load at a server
somebody uses.
"""
from __future__ import annotations

import argparse
import asyncio
import collections
import os
import random
import re
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import uuid
from pathlib import Path

import httpx

BACKEND = Path(__file__).resolve().parent.parent
OPS = {"comment": 5, "update": 3, "create": 1, "claim": 1, "close": 1, "document": 1}
BODY = "A comment of about the length an agent writes, with a commit and a reason. " * 12


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


async def _ok(response: httpx.Response) -> dict:
    if response.status_code >= 300:
        raise RuntimeError(f"seeding: {response.request.url.path}: {response.status_code} {response.text[:300]}")
    return response.json()


async def _seed(base: str, db: Path, agents: int, issues: int, activities: int) -> dict:
    """One team and project through the API, then the bulk straight into
    the file. Returns the ids the agents work on."""
    async with httpx.AsyncClient(base_url=f"{base}/api", timeout=60) as c:
        who = {"email": "load@example.com", "name": "Load", "password": "load-test-password"}
        await _ok(await c.post("/auth/signup", json=who))
        c.headers["Authorization"] = "Bearer " + (await _ok(await c.post("/auth/login", json=who)))["access_token"]
        team = await _ok(await c.post("/teams", json={"name": "Load", "key": "LOAD"}))
        project = await _ok(await c.post(f"/teams/{team['id']}/projects", json={"name": "Load", "key": "LD"}))
        rituals = [(await _ok(await c.post(
            f"/projects/{project['id']}/rituals",
            json={"name": trigger, "prompt": "Done?", "trigger": trigger, "note_required": False},
        )))["id"] for trigger in ("ticket_claim", "ticket_close")]
        keys = []
        for n in range(agents):
            made = await _ok(await c.post(f"/teams/{team['id']}/agents", json={"name": f"Agent {n}"}))
            keys.append(made["api_key"])
        epics = [(await _ok(await c.post(
            f"/projects/{project['id']}/issues", json={"title": f"Epic {n}", "issue_type": "epic"},
        )))["id"] for n in range(3)]
        documents = [(await _ok(await c.post(
            f"/teams/{team['id']}/documents",
            json={"title": f"Notes {n}", "content": BODY, "project_id": project["id"]},
        )))["id"] for n in range(agents)]
        for n in range(20):
            made = await _ok(await c.post(
                f"/projects/{project['id']}/issues", json={"title": f"Seed {n}", "description": BODY,
                                                               "parent_id": epics[n % 3]},
            ))
            await _ok(await c.post(f"/issues/{made['id']}/comments", json={"content": BODY}))

    con = sqlite3.connect(db, timeout=30)
    con.row_factory = sqlite3.Row

    def copy(table: str, count: int, change) -> list[str]:
        rows = [dict(r) for r in con.execute(f"SELECT * FROM {table}") if r["id"] not in epics]
        new = []
        for n in range(count):
            row = {**rows[n % len(rows)], "id": str(uuid.uuid4())}
            change(row, n)
            new.append(row)
        cols = list(new[0])
        con.executemany(
            f"INSERT INTO {table} ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})",
            [[r[k] for k in cols] for r in new],
        )
        return [r["id"] for r in new]

    top = con.execute("SELECT max(number) FROM issues").fetchone()[0]
    ids = copy("issues", issues, lambda r, n: r.update(number=top + n + 1, identifier=f"LD-{top + n + 1}"))
    con.execute("UPDATE projects SET issue_count = ?", [top + issues])
    copy("issue_activities", activities, lambda r, n: r.update(issue_id=ids[n % len(ids)]))
    copy("issue_comments", activities // 5, lambda r, n: r.update(issue_id=ids[n % len(ids)]))
    con.commit()
    con.close()
    return {"team": team["id"], "project": project["id"], "keys": keys, "issues": ids,
            "epics": epics, "documents": documents, "rituals": rituals}


async def _agent(base, n, seeded, mix, until, keyed, results, rng):
    kinds, weights = zip(*mix.items())
    key, project, ids = seeded["keys"][n], seeded["project"], seeded["issues"]
    async with httpx.AsyncClient(
        base_url=f"{base}/api", timeout=120, headers={"Authorization": f"Bearer {key}"},
    ) as c:
        me = (await _ok(await c.get("/auth/me")))["id"]

        async def send(kind, method, path, body, expect=None):
            headers = {"Idempotency-Key": str(uuid.uuid4())} if keyed else {}
            start = time.perf_counter()
            try:
                r = await c.request(method, path, json=body, headers=headers)
                answer = "ok" if r.status_code < 300 else f"{r.status_code} {_reason(r)}"
                if answer == expect:
                    answer = "ok"
            except httpx.HTTPError as exc:
                answer = type(exc).__name__
            results[kind].append((time.perf_counter() - start, answer))
            return answer == "ok"

        while time.monotonic() < until:
            kind = rng.choices(kinds, weights)[0]
            issue = rng.choice(ids)
            if kind == "comment":
                await send(kind, "POST", f"/issues/{issue}/comments", {
                    "content": f"@Agent-{rng.randrange(len(seeded['keys']))} {BODY}",
                })
            elif kind == "update":
                await send(kind, "PATCH", f"/issues/{issue}", {
                    "priority": rng.choice(["low", "medium", "high"]), "title": f"Renamed {rng.random()}",
                })
            elif kind == "create":
                await send(kind, "POST", f"/projects/{project}/issues", {
                    "title": "Made", "description": BODY, "parent_id": rng.choice(seeded["epics"]),
                })
            elif kind == "document":
                await send(kind, "PATCH", f"/documents/{seeded['documents'][n]}", {"content": f"{rng.random()} {BODY}"})
            elif kind == "close":
                # Never claimed, so both gates apply.
                mine = ids.pop()
                if all([
                    await send("attest", "POST", f"/rituals/{gate}/attest-issue/{mine}", {"note": BODY})
                    for gate in seeded["rituals"]
                ]):
                    await send(kind, "PATCH", f"/issues/{mine}", {"status": "done"})
            else:
                # Its own ticket each time: a claim another agent holds is a
                # rightful 409, which is not what this measures.
                mine = ids.pop()
                if await send(
                    kind, "PATCH", f"/issues/{mine}", {"status": "in_progress", "assignee_id": me},
                    expect="409 claim_rituals_pending",
                ) and await send(
                    "attest", "POST", f"/rituals/{seeded['rituals'][0]}/attest-issue/{mine}", {"note": BODY},
                ):
                    await send("release", "PATCH", f"/issues/{mine}", {"status": "todo"})


async def _poller(base, n, seeded, until, results):
    key = seeded["keys"][n % len(seeded["keys"])]
    async with httpx.AsyncClient(
        base_url=f"{base}/api", timeout=120, headers={"Authorization": f"Bearer {key}"},
    ) as c:
        while time.monotonic() < until:
            start = time.perf_counter()
            r = await c.get("/issues/activities", params={
                "team_id": seeded["team"], "project_id": seeded["project"], "limit": 50,
            })
            results["(feed read)"].append(
                (time.perf_counter() - start, "ok" if r.status_code < 300 else f"{r.status_code} {_reason(r)}"))
            await asyncio.sleep(0.5)


def _cpu_seconds(pid: int) -> float:
    """CPU the process has used so far (Linux; 0 elsewhere)."""
    try:
        fields = Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()
    except OSError:
        return 0.0
    return (int(fields[11]) + int(fields[12])) / os.sysconf("SC_CLK_TCK")


def instrumented():
    """The app, timing each outermost transaction from when it is open to
    when it has ended, by route; the table is printed at shutdown. On a keyed
    route that is the whole endpoint."""
    from contextvars import ContextVar

    from app.db import transactions
    from app.main import app

    route: ContextVar[str] = ContextVar("route", default="(background)")
    held: dict[str, list[float]] = collections.defaultdict(list)
    enter, leave = transactions.atomic.__aenter__, transactions.atomic.__aexit__

    async def timed_enter(self):
        await enter(self)
        self._opened = time.perf_counter() if self._mark is None else None
        return self

    async def timed_leave(self, *exc):
        if self._opened is not None:
            held[route.get()].append(time.perf_counter() - self._opened)
        return await leave(self, *exc)

    transactions.atomic.__aenter__, transactions.atomic.__aexit__ = timed_enter, timed_leave

    async def labelled(scope, receive, send):
        if scope["type"] == "http":
            route.set(scope["method"] + " " + re.sub(r"[0-9a-f-]{36}", "{id}", scope["path"]))
        await app(scope, receive, send)
        if scope["type"] == "lifespan":
            report()

    def report():
        for name, times in sorted(held.items(), key=lambda kv: -sum(kv[1])):
            times.sort()
            print(f"| {name} | {len(times)} | {1000 * sum(times) / len(times):.1f} "
                  f"| {1000 * times[int(.95 * len(times))]:.1f} | {1000 * times[-1]:.1f} | {sum(times):.1f} |", flush=True)

    return labelled


def _reason(r: httpx.Response) -> str:
    try:
        detail = r.json().get("detail")
    except ValueError:
        return r.text[:80]
    return str(detail.get("error_code") if isinstance(detail, dict) else detail)[:80]


def _table(results, seconds: float) -> tuple[str, int]:
    out = ["| what | requests | per s | p50 ms | p95 ms | p99 ms | max ms | failed |",
           "|---|---|---|---|---|---|---|---|"]
    failed = 0

    def line(name, rows):
        times = sorted(t for t, _ in rows)

        def at(q):
            return f"{times[min(len(times) - 1, int(q * len(times)))] * 1000:.0f}"
        bad = sum(a != "ok" for _, a in rows)
        out.append(f"| {name} | {len(rows)} | {len(rows) / seconds:.1f} | {at(.5)} | {at(.95)} | {at(.99)} "
                   f"| {times[-1] * 1000:.0f} | {bad} ({100 * bad / len(rows):.1f}%) |")
        return bad

    writes = [r for k, rows in results.items() if not k.startswith("(") for r in rows]
    for kind in sorted(results):
        failed += line(kind, results[kind])
    if writes:
        line("**all writes**", writes)
    for (kind, answer), n in collections.Counter(
        (k, a) for k, rows in results.items() for _, a in rows if a != "ok"
    ).most_common():
        out.append(f"\n- {n} × {kind}: {answer}")
    return "\n".join(out), failed


async def main() -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--clients", type=int, default=10)
    p.add_argument("--pollers", type=int, default=3)
    p.add_argument("--seconds", type=float, default=30)
    p.add_argument("--issues", type=int, default=5000)
    p.add_argument("--activities", type=int, default=50000)
    p.add_argument("--keys", action="store_true", help="send an Idempotency-Key with every write, as the CLI does")
    p.add_argument("--mix", choices=sorted(OPS), help="one kind of write only")
    p.add_argument("--cpus", type=int, default=0, help="hold the server to this many CPUs (Linux), as a small host has")
    p.add_argument("--holds", action="store_true", help="also report how long each route's transactions stay open")
    p.add_argument("--log", type=Path, help="keep the server's log here")
    args = p.parse_args()

    with tempfile.TemporaryDirectory(prefix="chaotic-load-") as work:
        db, log, port = Path(work) / "load.db", Path(work) / "server.log", _free_port()
        env = {k: v for k, v in os.environ.items() if not k.startswith(("OXYDE_", "SMTP_"))}
        env.update(DATABASE_URL=f"sqlite+aiosqlite:///{db}", SECRET_KEY="load-test-not-a-secret", BCRYPT_ROUNDS="4")
        cpus = sorted(os.sched_getaffinity(0)) if args.cpus else []
        with open(log, "w") as sink:
            server = subprocess.Popen(
                [sys.executable, "-m", "uvicorn",
                 *(["scripts.write_load:instrumented", "--factory"] if args.holds else ["app.main:app"]),
                 "--host", "127.0.0.1", "--port", str(port),
                 "--no-proxy-headers", "--no-access-log"],
                preexec_fn=(lambda: os.sched_setaffinity(0, cpus[:args.cpus])) if args.cpus else None,
                cwd=BACKEND, env=env, stdout=sink, stderr=subprocess.STDOUT,
            )
        if cpus[args.cpus:]:
            os.sched_setaffinity(0, cpus[args.cpus:])
        base = f"http://127.0.0.1:{port}"
        try:
            for _ in range(240):
                try:
                    if httpx.get(f"{base}/health", timeout=1).status_code == 200:
                        break
                except httpx.HTTPError:
                    pass
                if server.poll() is not None:
                    break
                time.sleep(0.25)
            else:
                raise RuntimeError("the server did not start")
            if server.poll() is not None:
                raise RuntimeError(f"the server exited: {log.read_text()[-3000:]}")
            seeded = await _seed(base, db, args.clients, args.issues, args.activities)
            random.Random(1).shuffle(seeded["issues"])
            results: dict[str, list] = collections.defaultdict(list)
            mix = {args.mix: 1} if args.mix else OPS
            cpu, until = _cpu_seconds(server.pid), time.monotonic() + args.seconds
            await asyncio.gather(
                *(_agent(base, n, seeded, mix, until, args.keys, results, random.Random(n))
                  for n in range(args.clients)),
                *(_poller(base, n, seeded, until, results) for n in range(args.pollers)),
            )
            cpu = _cpu_seconds(server.pid) - cpu
        finally:
            server.terminate()
            server.wait(20)
        table, failed = _table(results, args.seconds)
        print(f"\n{args.clients} writers, {args.pollers} feed readers, {args.seconds:.0f} s, "
              f"{f'{args.cpus} CPU, ' if args.cpus else ''}{'with' if args.keys else 'without'} Idempotency-Key"
              f"{f', {args.mix} only' if args.mix else ''}\n\n{table}\n\nServer CPU: {cpu:.1f} s")
        text = log.read_text()
        busy = collections.Counter(re.findall(r"\(code: \d+\) [\w ]+", text))
        if busy:
            print("\nServer log:", ", ".join(f"{n} × {what}" for what, n in busy.items()))
        if args.holds:
            print("\n| route | transactions | mean ms | p95 ms | max ms | total s |\n|---|---|---|---|---|---|")
            print("\n".join(re.findall(r"^\| .*\|$", text, re.M)))
        if args.log:
            args.log.write_text(text)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
