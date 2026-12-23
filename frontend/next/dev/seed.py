"""Made-up data for trying /next: one team, two projects, 2,000 issues, and
an inbox with things to approve, answer and read. Local servers only.

    cd backend && DATABASE_URL=sqlite+aiosqlite:////tmp/stride.db BCRYPT_ROUNDS=4 \
        uv run uvicorn app.main:app --port 24310 &
    uv run python ../frontend/next/dev/seed.py http://127.0.0.1:24310 [how many]

Sign in as ada@example.com / demo-password-1.
"""
import random, sys, urllib.parse
import httpx

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:24310"
COUNT = int(sys.argv[2]) if len(sys.argv) > 2 else 2000
if urllib.parse.urlsplit(BASE).hostname not in ("127.0.0.1", "localhost"):
    raise SystemExit("this is for a throwaway local server only")
R = random.Random(7)
c = httpx.Client(base_url=BASE + "/api", timeout=60)


def req(method, path, who, **kw):
    r = c.request(method, path, headers={"Authorization": f"Bearer {who}"} if who else {}, **kw)
    if r.status_code >= 400:
        raise SystemExit(f"{method} {path} -> {r.status_code}: {r.text[:400]}")
    return r.json() if r.content else None


tok, uid = {}, {}
for name in ("Ada Okafor", "Bob Tanaka", "Alice Moreno"):
    first = name.split()[0]
    login = {"email": f"{first.lower()}@example.com", "password": "demo-password-1"}
    req("POST", "/auth/signup", None, json={**login, "name": name})
    tok[first] = req("POST", "/auth/login", None, json=login)["access_token"]
    uid[first] = req("GET", "/auth/me", tok[first])["id"]
ada, bob, alice = tok["Ada"], tok["Bob"], tok["Alice"]
team = req("POST", "/teams", ada, json={"name": "Lumen Labs", "key": "LUM"})["id"]
for first in ("Bob", "Alice"):
    url = req("POST", f"/teams/{team}/invitations", ada, json={"email": f"{first.lower()}@example.com"})["accept_url"]
    req("POST", f"/teams/invitations/{url.rstrip('/').split('/')[-1]}/accept", tok[first])
for name, owner in (("Wren", "Ada"), ("Juniper", "Bob"), ("Quill", "Alice")):
    a = req("POST", f"/teams/{team}/agents", tok[owner], json={"name": name})
    tok[name], uid[name] = a["api_key"], a["id"]

api = req("POST", f"/teams/{team}/projects", ada, json={"name": "Backend API", "key": "API", "color": "#6366f1", "default_sprint_budget": 40})["id"]
web = req("POST", f"/teams/{team}/projects", ada, json={"name": "Web App", "key": "WEB", "color": "#10b981", "default_sprint_budget": 15})["id"]
sprint = req("POST", f"/projects/{api}/sprints", ada)["id"]
review = req("POST", f"/projects/{api}/rituals", ada, json={
    "name": "code-review", "prompt": "Get the change reviewed and answer every finding.",
    "trigger": "ticket_close", "approval_mode": "review", "conditions": {"estimate__gte": 3}})["id"]
label = {n: req("POST", f"/teams/{team}/labels", ada, json={"name": n, "color": col})["id"] for n, col in
         [("perf", "#f59e0b"), ("auth", "#8b5cf6"), ("customer", "#ec4899"), ("flaky", "#ef4444")]}


def issue(title, who=ada, project=api, **kw):
    return req("POST", f"/projects/{project}/issues", who, json={"title": title, **kw})


epics = {t: issue(t, issue_type="epic", priority=p, description=d)["id"] for t, p, d in [
    ("Public API v2", "high", "Cursor pagination, idempotent writes and versioned errors across every endpoint."),
    ("Webhooks that never drop an event", "high", "Every delivery arrives once, or we can say why it didn't."),
    ("Audit log for every write", "medium", "Who changed what, and when."),
    ("Faster cold starts", "low", "Under a second from boot to first response."),
    ("Billing that explains itself", "medium", "An invoice nobody has to ask about."),
]}

verbs = ["Paginate", "Cache", "Validate", "Retry", "Log", "Simplify", "Time out", "Batch", "Document", "Stop double-counting",
         "Speed up", "Rate-limit", "Encrypt", "Backfill", "Split up", "Alert on", "Trim", "Test", "Rename", "Warm up"]
things = ["order exports", "webhook deliveries", "session tokens", "the invoice job", "team invitations", "search indexing",
          "avatar uploads", "the nightly backup", "currency rounding", "signup emails", "API key rotation", "the audit table",
          "refund events", "usage counters", "the health check", "password resets", "tax lookups", "CSV imports", "cold boots", "the retry queue"]
tails = ["over 10,000 rows", "when the region fails over", "for trial accounts", "on the free plan", "after a restart", "behind a proxy",
         "with two workers", "during a deploy", "when the clock changes", "for deleted users", "without a full scan", "in one request"]
combos = [f"{v} {t} {x}" for v in verbs for t in things for x in tails]
R.shuffle(combos)
def about(title):
    k = R.randrange(4)
    return [f"{title}: it came up twice this week, both times on the busiest accounts.\n\n**What should happen**\n\n- It works the first time, without a retry\n- Nothing is written twice",
            f"We said we'd do this when the last sprint closed. It's small, and it stops a page at night.\n\nDone when there's a test that fails without it.",
            f"A customer asked for this and two others nodded. Start with the simplest version and see who still asks.",
            f"Today this is a paragraph in a runbook. It should be something the server does by itself.\n\n- [ ] Do it\n- [ ] Take the paragraph out"][k]


people = ["Bob", "Alice", "Wren", "Juniper", "Quill"]
for i in range(COUNT - 40):
    status = R.choices(["backlog", "todo", "canceled", "done"], [45, 25, 6, 24])[0]
    issue(combos[i], description=about(combos[i]), status=status if status != "done" else "todo",
          priority=R.choices(["low", "medium", "high", "urgent"], [40, 40, 17, 3])[0],
          issue_type=R.choices(["task", "bug", "feature", "chore", "docs", "refactor"], [30, 25, 25, 10, 5, 5])[0],
          estimate=R.choice([1, 1, 2, 2, 3, 5]), assignee_id=uid[R.choice(people)] if R.random() < .55 else None,
          parent_id=R.choice(list(epics.values())) if R.random() < .6 else None,
          label_ids=[label[R.choice(list(label))]] if R.random() < .25 else [])

# This sprint: what's moving, and what's in the way.
S = {}
WHY = {
    "Rotate signing keys without downtime": "Signing keys rotate every 90 days, and today a rotation signs everyone out.\n\n- Accept tokens signed by the old **and** the new key for 24 hours\n- Stamp a `kid` on every token\n- Say so if the old key is still in use after that",
    "Record who changed what on every write": "Support can see that an order changed, but not who changed it. Every write should leave a line saying who, what and when.",
    "Say why an invoice changed": "The most common billing question is \"why is this month different?\". Each line should link to what caused it.",
    "Dead-letter queue for failed deliveries": "After the last retry a webhook is lost for good. Keep it, show it, and let people send it again.",
    "Replay a webhook from the dashboard": "One button on a failed delivery that sends it again. Needs the dead-letter queue first.",
    "Session cookies missing SameSite on login": "The login page sets the session cookie without `SameSite`, so some browsers drop it and people have to sign in twice.",
    "Versioned error codes": "Clients match on the text of our errors, so we can't fix a typo without breaking someone. Give each error a code that never changes.",
}
for title, who, status, est, typ, pri, epic in [
    ("Paginate /v2/orders with cursors", "Juniper", "done", 2, "feature", "high", "Public API v2"),
    ("Idempotency keys on every POST", "Juniper", "done", 2, "feature", "high", "Public API v2"),
    ("Retry webhooks with exponential backoff", "Wren", "done", 2, "feature", "high", "Webhooks that never drop an event"),
    ("Export the audit log as CSV", "Quill", "done", 1, "feature", "low", "Audit log for every write"),
    ("Rotate signing keys without downtime", "Juniper", "in_review", 5, "task", "high", "Public API v2"),
    ("Record who changed what on every write", "Wren", "in_review", 3, "feature", "medium", "Audit log for every write"),
    ("Say why an invoice changed", "Quill", "in_review", 3, "feature", "medium", "Billing that explains itself"),
    ("Versioned error codes", "Bob", "in_progress", 2, "feature", "medium", "Public API v2"),
    ("Dead-letter queue for failed deliveries", "Juniper", "in_progress", 5, "feature", "high", "Webhooks that never drop an event"),
    ("Replay a webhook from the dashboard", "Wren", "todo", 3, "feature", "medium", "Webhooks that never drop an event"),
    ("Session cookies missing SameSite on login", "Wren", "todo", 1, "bug", "urgent", "Public API v2"),
    ("Audit log retention policy", "Bob", "todo", 2, "task", "medium", "Audit log for every write"),
]:
    i = issue(title, assignee_id=uid[who], estimate=est, issue_type=typ, priority=pri, status="todo", parent_id=epics[epic],
              sprint_id=sprint, description=WHY.get(title) or about(title))
    S[title] = i["id"]
    if status != "todo":
        req("PATCH", f"/issues/{i['id']}", tok[who], json={"status": "in_progress"})
    if status == "in_review":
        req("PATCH", f"/issues/{i['id']}", tok[who], json={"status": "in_review"})
    if status == "done":
        req("PATCH", f"/issues/{i['id']}", tok[who], json={"status": "done"})
req("POST", f"/issues/{S['Dead-letter queue for failed deliveries']}/relations", ada,
    json={"related_issue_id": S["Replay a webhook from the dashboard"], "relation_type": "blocks"})


def say(title, who, text):
    req("POST", f"/issues/{S[title]}/comments", tok[who], json={"content": text})


say("Rotate signing keys without downtime", "Juniper", "Both keys are valid during the overlap; the old one stops verifying after 24 hours. The migration and tests are in.")
say("Rotate signing keys without downtime", "Bob", "Nice. Can we log which key signed each token, so we can see when the old one goes quiet?")
say("Rotate signing keys without downtime", "Juniper", "Added a `kid` to every token and a counter for each key.")
for title, who, note in [
    ("Rotate signing keys without downtime", "Juniper",
     "**Reviewed by Wren.** Two findings, both fixed:\n\n1. A token signed in the last second of the overlap failed. There's a 60-second grace now, with a test.\n2. The counter was per process. It's shared now.\n\n412 tests pass. Rotated twice on staging and nobody was signed out."),
    ("Record who changed what on every write", "Wren",
     "Reviewed. Every write records its actor and what changed. Bulk imports aren't covered yet: they'd add a row for each line, so I left them out."),
    ("Say why an invoice changed", "Quill",
     "Reviewed. Each invoice line links to the event behind it. Checked against 200 past invoices, and all of them add up."),
]:
    req("POST", f"/rituals/{review}/attest-issue/{S[title]}", tok[who], json={"note": note})
say("Dead-letter queue for failed deliveries", "Juniper",
    "@ada should a replay count against the customer's rate limit? If it does, a big replay can lock them out. I'd leave replays out of the limit and cap them at 50 a second. Say yes and I'll build that.")
req("PATCH", f"/issues/{S['Dead-letter queue for failed deliveries']}", tok["Juniper"], json={"assignee_id": uid["Ada"]})
say("Versioned error codes", "Bob", "@ada the first ten codes are on staging. Worth a look before I do the rest?")
req("PATCH", f"/issues/{S['Audit log retention policy']}", bob, json={"assignee_id": uid["Ada"]})

for t in ["Exports time out for the largest accounts", "Let people mute a noisy webhook", "Login page shows a blank box in Safari",
          "Sort invoices by amount", "Two refunds for one click", "Dark mode for email receipts", "Webhook secret shown in the logs",
          "Import contacts from a spreadsheet", "Typo on the pricing page", "Search ignores accents"]:
    issue(t, who=bob, issue_type="bug" if t[0] in "ELTW" else "feature", description="Came in from support this morning.")
for t in ["Guided first project", "Contrast check for status colours", "Sample data you can switch off"]:
    issue(t, project=web, priority="medium", status="todo")
print("seeded: sign in as ada@example.com / demo-password-1")
