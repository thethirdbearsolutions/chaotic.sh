"""Seed a throwaway server with a made-up company for /next: two projects,
twelve agents, about 2,000 issues, and forty new things for the person who
comes back to them (Ada). Everything here is fictional.

    cd backend && uv run python ../frontend/next/dev/seed.py http://127.0.0.1:24310 /path/to/that.db

Rows are made through the API, then given believable times directly in the
database file, which is why it wants the path. Only localhost is accepted.
"""
import json
import random
import sqlite3
import sys
import urllib.parse
from datetime import datetime, timedelta, timezone

import httpx

BASE, DB = sys.argv[1] + "/api", sys.argv[2]
if urllib.parse.urlsplit(BASE).hostname not in ("127.0.0.1", "localhost"):
    raise SystemExit("this only seeds a throwaway local server")
COUNT = int(sys.argv[3]) if len(sys.argv) > 3 else 2000
R = random.Random(7)
NOW = datetime.now(timezone.utc)
c = httpx.Client(timeout=60)
times: list[tuple[str, str, dict]] = []  # table, id, {column: hours ago}


def req(method, path, token=None, **kw):
    r = c.request(method, BASE + path, headers={"Authorization": f"Bearer {token}"} if token else {}, **kw)
    if r.status_code >= 400:
        raise SystemExit(f"{method} {path} -> {r.status_code}: {r.text[:400]}")
    return r.json() if r.content else None


tok, ids = {}, {}
for name in ("Ada Okafor", "Bob Tanaka", "Alice Moreno"):
    cred = {"email": f"{name.split()[0].lower()}@example.com", "password": "demo-password-1"}
    req("POST", "/auth/signup", json={**cred, "name": name})
    tok[name] = req("POST", "/auth/login", json=cred)["access_token"]
    ids[name] = req("GET", "/auth/me", tok[name])["id"]
ADA, BOB, ALICE = "Ada Okafor", "Bob Tanaka", "Alice Moreno"
team = req("POST", "/teams", tok[ADA], json={"name": "Lumen Labs", "key": "LUM"})["id"]
for who in (BOB, ALICE):
    inv = req("POST", f"/teams/{team}/invitations", tok[ADA], json={"email": f"{who.split()[0].lower()}@example.com"})
    req("POST", f"/teams/invitations/{inv['accept_url'].rstrip('/').split('/')[-1]}/accept", tok[who])

AGENTS = {"Wren": "Reviews changes before they merge", "Juniper": "Payments and orders", "Quill": "Docs",
          "Kestrel": "Exports and reports", "Marlow": "Search", "Tansy": "Webhooks", "Orrin": "Performance",
          "Sable": "Sign-in and access", "Fennel": "Mobile layouts", "Pike": "Accessibility",
          "Linnet": "Onboarding", "Rook": "Test suite"}
for name, tagline in AGENTS.items():
    a = req("POST", f"/teams/{team}/agents", tok[ADA], json={"name": name, "tagline": tagline})
    tok[name], ids[name] = a["api_key"], a["id"]
API_CREW = ["Wren", "Juniper", "Kestrel", "Marlow", "Tansy", "Orrin", "Sable"]
WEB_CREW = ["Quill", "Fennel", "Pike", "Linnet", "Rook"]

P = {}
BUDGET = {"API": 60, "WEB": 45}
for name, key, color in (("Backend", "API", "#5b7cfa"), ("Web app", "WEB", "#2fa37c")):
    P[key] = req("POST", f"/teams/{team}/projects", tok[ADA],
                 json={"name": name, "key": key, "color": color})["id"]
sprint = {k: req("GET", f"/sprints/current?project_id={p}", tok[ADA])["id"] for k, p in P.items()}
labels = {n: req("POST", f"/teams/{team}/labels", tok[ADA], json={"name": n, "color": col})["id"]
          for n, col in [("customer", "#d9822b"), ("security", "#8b6cf0"), ("performance", "#3a8fd6"),
                         ("flaky", "#c2587a"), ("design", "#2fa37c")]}


def issue(key, title, by=ADA, ago=200.0, **kw):
    kw["label_ids"] = [labels[x] for x in kw.pop("labels", [])]
    if kw.get("assignee"):
        kw["assignee_id"] = ids[kw.pop("assignee")]
    kw.pop("assignee", None)
    i = req("POST", f"/projects/{P[key]}/issues", tok[by], json={"title": title, **kw})
    times.append(("issues", i["id"], {"created_at": ago, "updated_at": ago}))
    return i


def patch(i, by, ago=None, **kw):
    r = req("PATCH", f"/issues/{i['id']}", tok[by], json=kw)
    if ago is not None:
        times.append(("issues", i["id"], {"updated_at": ago, **({"completed_at": ago} if kw.get("status") == "done" else {})}))
        times.append(("activity", i["id"], {"status": kw.get("status"), "ago": ago}))
    return r


def say(i, by, text, ago=1.0):
    r = req("POST", f"/issues/{i['id']}/comments", tok[by], json={"content": text})
    times.append(("issue_comments", r["id"], {"created_at": ago, "updated_at": ago}))
    times.append(("issues", i["id"], {"updated_at": ago}))
    return r


def ask(i, by, text, ago):
    say(i, by, text, ago)
    patch(i, by, assignee_id=ids[ADA])


E = {}
for key, title, by, pri, desc in [
    ("API", "Exports people can rely on", ADA, "high", "Finance closes the month from our CSV exports. They must finish, and the totals must match the app."),
    ("API", "Webhooks that never drop an event", ADA, "high", "An event is delivered once, or we can say why it was not."),
    ("API", "Search that finds it the first time", ADA, "medium", "People give up after one search. The right answer should be in the first three."),
    ("API", "Tidy the internals", "Wren", "low", "Housekeeping the agents have spotted along the way."),
    ("WEB", "A first project in five minutes", ADA, "high", "From sign-up to a first finished ticket in five minutes, without reading anything."),
    ("WEB", "Usable without a mouse", ADA, "medium", "Every action has a key, and a screen reader can follow it."),
    ("WEB", "Component clean-up", "Rook", "low", "Old components nobody has asked about lately."),
]:
    E[title] = issue(key, title, by, 900, issue_type="epic", priority=pri, description=desc)
EXP, HOOK, SRCH, TIDY, FIRST, KEYS, COMP = E.values()

VERB = ["Speed up", "Fix", "Rewrite", "Test", "Document", "Simplify", "Handle errors in", "Add paging to", "Log failures in",
        "Remove dead code from", "Retry", "Validate input to", "Cache", "Rename fields in", "Split up"]
THING = {"API": ["the invoice export", "order totals", "webhook signing", "the search index", "currency rounding", "the refunds endpoint",
                 "rate limits", "the audit trail", "tax lookup", "bulk import", "session refresh", "the retry queue", "the CSV writer",
                 "customer merge", "the nightly report", "idempotency keys"],
         "WEB": ["the sign-up form", "the empty project page", "the date picker", "table sorting", "the invite flow", "focus order in dialogs",
                 "the billing page", "toast messages", "the avatar menu", "keyboard traps", "the settings tabs", "image upload",
                 "the welcome checklist", "colour contrast", "the plan switcher", "form errors"]}
TAIL = ["", " when the list is empty", " for large accounts", " on slow connections", " after a retry", " in the EU region",
        " when two people edit at once", " for guests", " under load", " after an upgrade", " with long names", " at month end"]
combos = {k: [f"{v} {t}{x}" for v in VERB for t in THING[k] for x in TAIL] for k in P}
for v in combos.values():
    R.shuffle(v)
CREW = {"API": API_CREW, "WEB": WEB_CREW}
GOOD = {"API": [EXP, HOOK, SRCH], "WEB": [FIRST, KEYS]}


def bulk(key, status, ago, **kw):
    who = R.choice(CREW[key])
    human = R.random() < 0.45
    e = R.choice(GOOD[key]) if R.random() < 0.75 else None
    kw = {"by": R.choice([ADA, BOB, ALICE]) if human else who, "parent_id": e and e["id"],
          "assignee": who if status in ("done", "in_progress", "in_review") else None,
          "priority": R.choices(["no_priority", "low", "medium", "high"], [3, 3, 5, 2])[0],
          "issue_type": R.choices(["task", "bug", "feature", "chore", "docs"], [6, 4, 3, 2, 1])[0],
          "estimate": R.choice([None, 1, 1, 2, 2, 3, 5]), "labels": R.sample(list(labels), 1) if R.random() < 0.25 else [], **kw}
    title = kw.pop("title", None) or combos[key].pop()
    return issue(key, title, ago=ago, status=status, **kw)


print("filling the backlog…", flush=True)
for n in range(COUNT - 110):
    key = "API" if n % 5 < 3 else "WEB"
    st = R.choices(["done", "canceled", "backlog", "todo"], [58, 4, 32, 6])[0]
    ago = 60 + R.random() ** 1.6 * 3500
    i = bulk(key, st, ago)
    if st == "done":
        times.append(("issues", i["id"], {"completed_at": max(50, ago - R.random() * 40), "updated_at": max(50, ago - 30)}))

finished = [bulk("WEB" if n % 6 in (0, 1, 2, 4) else "API", "done", 60, estimate=2) for n in range(18)]
for i in finished:
    times.append(("issues", i["id"], {"completed_at": 58}))
for k, p in P.items():  # the old work belongs to a sprint that has closed
    req("PATCH", f"/projects/{p}", tok[ADA], json={"default_sprint_budget": BUDGET[k]})
    req("POST", f"/sprints/{sprint[k]}/close", tok[ADA])
    s = req("GET", f"/sprints/current?project_id={p}", tok[ADA])
    sprint[k] = s["id"]
    if s["budget"] != BUDGET[k]:
        req("PATCH", f"/sprints/{s['id']}", tok[ADA], json={"budget": BUDGET[k]})

review = {k: req("POST", f"/projects/{p}/rituals", tok[ADA], json={
    "name": "review", "prompt": "Say what changed, how you know it works, and what could go wrong.",
    "trigger": "ticket_close", "approval_mode": "review", "conditions": {"estimate__gte": 5}})["id"] for k, p in P.items()}

print("the last day…", flush=True)
# Backend went where Ada asked. The web app drifted into clean-up.
for key, plan in {"API": [EXP] * 5 + [HOOK] * 4 + [SRCH] * 2 + [TIDY] * 2, "WEB": [COMP] * 9 + [FIRST] * 2 + [None] * 2}.items():
    for n, e in enumerate(plan):
        asked = e is not None and e not in (TIDY, COMP)
        who = R.choice(CREW[key])
        title = None if asked else f"{R.choice(['Tidy', 'Restyle', 'Move', 'Rename', 'Merge'])} {R.choice(['the old tooltip', 'button variants', 'shared icons', 'the card header', 'spacing helpers', 'menu wrappers', 'date helpers', 'unused hooks'])}{R.choice(['', ' into one file', ' to match the rest', ' (part two)'])}"
        ago = 1 + n * 1.2
        i = bulk(key, "todo", ago + 20, by=ADA if asked and n % 2 else who, parent_id=e and e["id"],
                 assignee=who, estimate=R.choice([1, 2, 3]), sprint_id=sprint[key], **({"title": title} if title else {}))
        patch(i, who, ago + 1, status="in_progress")
        patch(i, who, ago, status="done")

working = {}
for key, who, title, e, ago in [
    ("API", "Kestrel", "Stream the month-end export instead of building it in memory", EXP, .1),
    ("API", "Tansy", "Give up on a dead endpoint after three days, and say so", HOOK, .3),
    ("API", "Marlow", "Rank exact matches above everything else", SRCH, 9.5),
    ("API", "Orrin", "Find out why the nightly report takes forty minutes", EXP, .6),
    ("WEB", "Rook", "Merge the four button components", COMP, .2),
    ("WEB", "Fennel", "Restyle the old card header", COMP, .4),
    ("WEB", "Linnet", "Start a new project from an example", FIRST, 1.1),
]:
    i = bulk(key, "todo", 30, by=who, title=title, parent_id=e["id"], assignee=who, priority="medium", estimate=3, sprint_id=sprint[key])
    patch(i, who, ago, status="in_progress")
    working[who] = i
say(working["Marlow"], "Marlow", "Exact matches rank first now, but the index rebuild has failed twice on the big account. Trying a smaller batch.", 9.5)
say(working["Kestrel"], "Kestrel", "Streaming works for one currency. Doing the mixed-currency case next.", .1)

# Work handed in for approval
for key, who, title, e, est, note, desc, ago in [
    ("API", "Juniper", "Round refunds the same way as the original charge", EXP, 5,
     "**What changed.** A refund now uses the rounding saved with the charge, not today's rule.\n\n**How I know.** I replayed 4,100 past refunds. 37 differed by a cent before; none do now.\n\n**What could go wrong.** 12 refunds from before we saved the rule still use today's. I left them alone and listed them on the ticket.",
     "Refunds are sometimes a cent off the charge, so the month-end export does not balance.\n\n- Use the rounding rule saved with the charge\n- Show the difference if there is one", 3.2),
    ("API", "Sable", "Sign people out everywhere when a password changes", None, 5,
     "**What changed.** Changing a password ends every session, including the one you are using.\n\n**How I know.** Tests cover two browsers and the phone app.\n\n**What could go wrong.** People will have to sign in again right after changing it. I think that is fine.",
     "Changing a password should end other sessions. **The person changing it stays signed in here.**", 5.5),
    ("WEB", "Pike", "Move focus into a dialog when it opens, and back when it closes", KEYS, 5,
     "**What changed.** All 14 dialogs take focus and give it back.\n\n**How I know.** Each has a test, and I went through them with a screen reader.\n\n**What could go wrong.** The date picker still loses focus on Escape. That has its own ticket.",
     "With a keyboard you cannot tell where you are once a dialog opens.", 1.4),
]:
    i = issue(key, title, ADA, 70, parent_id=e and e["id"], assignee=who, estimate=est, priority="high", issue_type="bug", description=desc, sprint_id=sprint[key])
    patch(i, who, ago + 2, status="in_progress")
    say(i, who, "Done and tested. Handing it in for review.", ago + .1)
    patch(i, who, ago, status="in_review")
    r = req("POST", f"/rituals/{review[key]}/attest-issue/{i['id']}", tok[who], json={"note": note})
    times.append(("inbox_issue", i["id"], {"ago": ago}))

# Questions: a comment, and the ticket handed to Ada
for key, who, title, e, text, desc, ago in [
    ("API", "Tansy", "Decide how long we keep undelivered webhooks", HOOK,
     "How long should we keep an event we could not deliver?\n\nI recommend **30 days**. It covers a long holiday and costs about 2 GB.\n\nIf you agree I'll build it today. Three tickets are waiting on this.",
     "We keep failed deliveries forever at the moment, and the table is 40 GB.", 6.1),
    ("WEB", "Linnet", "Choose what a new project starts with", FIRST,
     "Two things, and \"agree\" settles both:\n\n1. Start with **three example tickets**, not an empty list? I recommend yes.\n2. Let people delete all three at once? I recommend yes.\n\nI'm on something else until you answer.",
     "A new project opens on an empty page, and most people leave there.", 2.3),
    ("API", "Orrin", "Pick a limit for the public search endpoint", SRCH,
     "Is 60 searches a minute per customer the right limit?\n\nOnly two customers ever go above it, both by accident. I recommend 60, with a clear error.",
     "One customer's script can slow search down for everyone.", 11.0),
]:
    i = issue(key, title, who, 48, parent_id=e["id"], assignee=who, priority="high", description=desc, status="todo", sprint_id=sprint[key])
    ask(i, who, text, ago)
    times.append(("inbox_issue", i["id"], {"ago": ago}))

say(working["Orrin"], "Orrin", "@ada the report reads every order twice. Is it safe to drop the second read? It looks like it was there for an audit in the spring.", .7)
times.append(("inbox_issue", working["Orrin"]["id"], {"ago": .7}))
for n, (who, text) in enumerate([("Rook", "Merged three of the four button components. cc @ada"), ("Fennel", "Card header restyled, @ada. No change in behaviour."),
                                 ("Quill", "Docs for exports are live, thanks @ada."), ("Wren", "Reviewed and merged. FYI @ada"), ("Rook", "Test suite is down to 41 seconds, @ada."),
                                 ("Kestrel", "Finished the first half of the export work, @ada.")] * 3):
    i = finished[n]
    say(i, who, text, 2 + n * .9)
    times.append(("inbox_issue", i["id"], {"ago": 2 + n * .9}))

# What Ada wanted and nobody has started, and ten new tickets to go through
issue("WEB", "Sign-up loses what you typed when the card is declined", ADA, 52, priority="urgent", issue_type="bug", status="todo", parent_id=FIRST["id"], sprint_id=sprint["WEB"], labels=["customer"], estimate=3)
issue("WEB", "Welcome checklist should tick itself", ADA, 75, priority="high", status="todo", parent_id=FIRST["id"], sprint_id=sprint["WEB"], estimate=2)
block = issue("API", "Export times out for accounts with over a million orders", ADA, 40, priority="urgent", issue_type="bug", status="todo", parent_id=EXP["id"], sprint_id=sprint["API"], labels=["customer"], estimate=5)
req("POST", f"/issues/{working['Kestrel']['id']}/relations", tok["Kestrel"], json={"related_issue_id": block["id"], "relation_type": "blocks"})
for n, (key, who, title, typ) in enumerate([
    ("API", "Wren", "Two exports can write to the same file", "bug"), ("WEB", "Rook", "Rename the button folder", "chore"),
    ("API", "Tansy", "Webhook log shows times in the server's zone", "bug"), ("WEB", "Pike", "Skip link jumps to the wrong place", "bug"),
    ("API", "Marlow", "Search ignores accents in names", "feature"), ("WEB", "Fennel", "Try a rounder card corner", "task"),
    ("API", "Sable", "Expired invitations still open the sign-up page", "bug"), ("WEB", "Linnet", "Let people skip the welcome checklist", "feature"),
    ("API", "Orrin", "Order totals are worked out twice on every page", "task"), ("WEB", "Rook", "Delete the old theme file", "chore")]):
    issue(key, title, who, 1.5 + n * .8, issue_type=typ, description=f"Spotted by {who} while working on something else.")

print("setting the clock…", flush=True)
db = sqlite3.connect(DB, timeout=60)
ts = lambda h: (NOW - timedelta(hours=h)).strftime("%Y-%m-%d %H:%M:%S.%f")
tables = {r[0] for r in db.execute("select name from sqlite_master where type='table'")}
acts, inbox = next(t for t in tables if "issue_activit" in t), next(t for t in tables if t.startswith("inbox"))
early = set()
for table, id_, cols in times:
    if table == "activity":
        db.execute(f"update {acts} set created_at=? where issue_id=? and activity_type='STATUS_CHANGED' and lower(new_value)=?",
                   (ts(cols["ago"]), id_, cols["status"]))
    elif table == "inbox_issue":
        db.execute(f"update {inbox} set created_at=?, updated_at=? where issue_id=?", (ts(cols["ago"]), ts(cols["ago"]), id_))
        db.execute(f"update {acts} set created_at=? where issue_id=? and activity_type in ('RITUAL_ATTESTED', 'ASSIGNED')", (ts(cols["ago"]), id_))
    else:
        if table == "issues" and "created_at" in cols:
            db.execute(f"update {acts} set created_at=? where issue_id=?", (ts(cols["created_at"]), id_))
        if table == "issue_comments":
            issue_id = db.execute("select issue_id from issue_comments where id=?", (id_,)).fetchone()[0]
            cur = db.execute(f"select id from {acts} where issue_id=? and activity_type='COMMENTED' order by rowid", (issue_id,)).fetchall()
            for (a,) in cur:
                if a not in early:
                    early.add(a)
                    db.execute(f"update {acts} set created_at=? where id=?", (ts(cols["created_at"]), a))
                    break
        db.execute(f"update {table} set {', '.join(f'{k}=?' for k in cols)} where id=?", (*[ts(v) for v in cols.values()], id_))
db.execute("update sprints set activated_at=?, closed_at=? where closed_at is not null", (ts(400), ts(49)))
db.execute("update sprints set activated_at=? where activated_at is not null and closed_at is null", (ts(49),))
db.commit()
print(json.dumps({"token": tok[ADA], "team": team, "projects": P, "keys": {n: tok[n] for n in AGENTS}, "ids": ids}))
