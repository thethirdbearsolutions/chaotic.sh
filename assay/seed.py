"""Make the one database every app is judged on. Everything in it is made up.

    uv run --project ../backend python seed.py http://127.0.0.1:PORT path/to.db

Rows go in through the API; then times are set in the file so it reads like
months of work. Also writes truth.json beside the database, for check.py.
"""
import json, random, sqlite3, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path
import httpx

BASE, DB = sys.argv[1] + "/api", Path(sys.argv[2])
if urllib.parse.urlsplit(BASE).hostname not in ("127.0.0.1", "localhost"):
    raise SystemExit("only a throwaway local server")
R = random.Random(11)
c = httpx.Client(timeout=120, limits=httpx.Limits(max_connections=8))
NOW = datetime.now(timezone.utc)


def req(m, path, tok=None, **kw):
    r = c.request(m, BASE + path, headers={"Authorization": f"Bearer {tok}"} if tok else {}, **kw)
    if r.status_code >= 400:
        raise SystemExit(f"{m} {path} -> {r.status_code} {r.text[:500]}")
    return r.json() if r.content else None


T, ID = {}, {}
for n in ("Ada", "Bo", "Cleo"):
    cred = {"email": f"{n.lower()}@example.com", "password": "demo-password-1"}
    req("POST", "/auth/signup", json={**cred, "name": n})
    T[n] = req("POST", "/auth/login", json=cred)["access_token"]
    ID[n] = req("GET", "/auth/me", T[n])["id"]
team = req("POST", "/teams", T["Ada"], json={"name": "Corner Goods", "key": "CORNER"})["id"]
for n in ("Bo", "Cleo"):
    inv = req("POST", f"/teams/{team}/invitations", T["Ada"], json={"email": f"{n.lower()}@example.com"})
    req("POST", f"/teams/invitations/{inv['accept_url'].rstrip('/').split('/')[-1]}/accept", T[n])
AGENTS = {"Heron": "Checkout and payments", "Dormouse": "Receipts and email", "Lark": "Maps and couriers",
          "Bramble": "Search", "Otter": "Speed", "Finch": "Tests"}
for n, t in AGENTS.items():
    a = req("POST", f"/teams/{team}/agents", T["Ada"], json={"name": n, "tagline": t})
    T[n], ID[n] = a["api_key"], a["id"]
ALL = list(AGENTS) + ["Bo", "Cleo"]
P = {k: req("POST", f"/teams/{team}/projects", T["Ada"], json={"name": n, "key": k, "color": col})["id"]
     for n, k, col in (("Web shop", "SHOP", "#5b7cfa"), ("Courier app", "RIDE", "#2fa37c"))}
LAB = {n: req("POST", f"/teams/{team}/labels", T["Ada"], json={"name": n, "color": col})["id"]
       for n, col in (("customer", "#d9822b"), ("security", "#8b6cf0"), ("speed", "#3a8fd6"))}
times = []  # (issue id, created hours ago, touched hours ago)


def issue(key, title, by="Ada", ago=100.0, who=None, **kw):
    if who:
        kw["assignee_id"] = ID[who]
    i = req("POST", f"/projects/{P[key]}/issues", T[by], json={"title": title, **kw})
    times.append((i["id"], ago, ago))
    return i


def patch(i, by, **kw):
    return req("PATCH", f"/issues/{i['id']}", T[by], json=kw)


said = {}


def say(i, by, text):
    req("POST", f"/issues/{i['id']}/comments", T[by], json={"content": text})
    said[i["identifier"]] = f"{by}: {text}"


EP = {}
for key, t, d in [("SHOP", "Faster checkout", "Buying something should take under a minute."),
                  ("SHOP", "Receipts people can use", "A receipt answers every question about what was bought."),
                  ("SHOP", "Find it first time", "The right thing in the first three results."),
                  ("RIDE", "Know where my parcel is", "The map and the message always agree."),
                  ("RIDE", "Couriers can work offline", "Nothing is lost in a tunnel.")]:
    EP[t] = issue(key, t, ago=2800, issue_type="epic", priority="high", description=d)

VERB = ["Speed up", "Fix", "Rewrite", "Test", "Document", "Simplify", "Handle errors in", "Add paging to",
        "Tidy", "Retry", "Check input to", "Split up"]
THING = {"SHOP": ["the order page", "tax rules", "stock counts", "the basket", "product photos", "the price list", "voucher codes",
                  "the sign-up form", "address lookup", "the daily report", "order emails", "the wish list", "size charts"],
         "RIDE": ["route planning", "the shift list", "parcel scanning", "proof of delivery", "the tips screen", "map tiles",
                  "push messages", "the pay summary", "vehicle checks", "the help button", "door codes"]}
TAIL = ["", " on phones", " for large orders", " after a retry", " at the weekend", " when two people edit at once", " for guests",
        " under load", " after an upgrade", " with long names", " at month end", " in other languages", " with no stock", " for new staff"]
pool = {k: [f"{v} {t}{x}" for v in VERB for t in THING[k] for x in TAIL] for k in P}
for v in pool.values():
    R.shuffle(v)


def plan(n):
    key = "SHOP" if n % 5 < 3 else "RIDE"
    st = R.choices(["done", "canceled", "backlog", "todo"], [60, 4, 30, 6])[0]
    e = R.choice([x for t, x in EP.items() if x["project_id"] == P[key]]) if R.random() < .6 else None
    return key, pool[key].pop(), dict(
        ago=70 + R.random() ** 1.5 * 2700, status=st, parent_id=e and e["id"], who=R.choice(ALL),
        priority=R.choices(["low", "medium", "high"], [4, 5, 2])[0],
        issue_type=R.choices(["task", "bug", "feature", "chore"], [6, 4, 3, 2])[0], estimate=R.choice([1, 1, 2, 2, 3]),
        label_ids=[LAB[R.choice(list(LAB))]] if R.random() < .2 else [])


jobs = [plan(n) for n in range(1930)]
with ThreadPoolExecutor(6) as ex:
    list(ex.map(lambda j: issue(j[0], j[1], **j[2]), jobs))

# Old work belongs to a sprint that has closed; this one is two-thirds spent.
S = {}
for k, p in P.items():
    req("PATCH", f"/projects/{p}", T["Ada"], json={"default_sprint_budget": 40})
    req("POST", f"/sprints/{req('GET', f'/sprints/current?project_id={p}', T['Ada'])['id']}/close", T["Ada"])
    s = req("GET", f"/sprints/current?project_id={p}", T["Ada"])
    S[k] = s["id"]
    if s["budget"] != 40:
        req("PATCH", f"/sprints/{s['id']}", T["Ada"], json={"budget": 40})
for k, n in (("SHOP", 9), ("RIDE", 5)):
    for _ in range(n):
        i = issue(k, pool[k].pop(), ago=60, who=R.choice(ALL), estimate=3, status="todo", priority="medium", sprint_id=S[k])
        patch(i, "Ada", status="done")

RIT = {k: req("POST", f"/projects/{p}/rituals", T["Ada"], json={
    "name": "look-it-over", "prompt": "Say what changed, how you know it works, and what could go wrong.",
    "trigger": "ticket_close", "approval_mode": "review", "conditions": {"estimate__gte": 5}})["id"] for k, p in P.items()}


def handed_in(key, title, who, note, desc, ago):
    i = issue(key, title, ago=ago + 40, who=who, estimate=5, priority="high", description=desc, sprint_id=S[key], status="todo")
    patch(i, who, status="in_progress")
    say(i, who, "Finished. Handing it in.")
    patch(i, who, status="in_review")
    req("POST", f"/rituals/{RIT[key]}/attest-issue/{i['id']}", T[who], json={"note": note})
    times.append((i["id"], ago + 40, ago))
    return i


yes = handed_in("SHOP", "Show the tax on every receipt", "Dormouse",
                "**What changed.** Every receipt now lists the tax for each line and the total.\n\n**How I know.** I made 212 old receipts again; every total matches.\n\n**What could go wrong.** Receipts from before 2024 have no tax saved, so they say \"not recorded\".",
                "Customers write in to ask how much tax they paid. Put it on the receipt.", 3)
no = handed_in("SHOP", "Show the delivery map on the order page", "Lark",
               "**What changed.** The order page shows where the courier is.\n\n**How I know.** I tried it in the office on fast wifi. I haven't tried it on a phone network.\n\n**What could go wrong.** The map is 4 MB, so it may be slow to appear.",
               "People ring us to ask where their order is. Show them.", 5)

# Questions: a comment, and the ticket given to Ada
q = issue("SHOP", "Decide which currency refunds are paid in", "Heron", 30, who="Heron", priority="high", status="todo", sprint_id=S["SHOP"],
          description="Some customers pay in euros and are refunded in pounds.")
say(q, "Heron", "Which currency should a refund be paid in: the shop's, or the one the customer paid in?\n\nI recommend the one the customer paid in. I'll start as soon as you say.")
patch(q, "Heron", assignee_id=ID["Ada"])
q2 = issue("RIDE", "Choose how long couriers can stay signed in", "Lark", 28, who="Lark", priority="medium", status="todo",
           description="At the moment they are signed out every hour.")
say(q2, "Lark", "Is a whole shift (12 hours) all right? I recommend it.")
patch(q2, "Lark", assignee_id=ID["Ada"])

lost = issue("SHOP", "Checkout session expires while the card is being confirmed", ago=900, who="Finch", priority="medium", status="backlog", issue_type="bug",
             description="If the bank takes more than two minutes, we log the customer out and they lose the basket.")
issue("SHOP", "Sign customers out after a password change", ago=700, who="Bo", priority="low", status="backlog")
issue("SHOP", "Payment page forgets the chosen country", ago=600, who="Cleo", priority="low", status="backlog", issue_type="bug")

# Under way now, each with a conversation
doing = []
for title, who, lines in [
    ("Let people pay without an account", "Heron", ["Guests can reach the pay button now.", "Next is saving the address for guests."]),
    ("Send the receipt before the page finishes loading", "Dormouse", ["Moved the email to a queue.", "It goes out in under a second on my machine."]),
    ("Remember the last search", "Bramble", ["Saved on the device, not the account.", "Should we forget it after a week? I'm assuming yes."]),
    ("Load the basket in one request", "Otter", ["Down from nine requests to two.", "The last one is the voucher check, which I can't move yet."]),
    ("Keep the basket when someone signs in", "Finch", ["Merging two baskets works.", "Two of the same item becomes one line with a count of two."]),
    ("Suggest a spelling when nothing is found", "Bramble", ["Works for one wrong letter.", "Two wrong letters gives silly answers, so I turned that off."]),
]:
    i = issue("SHOP", title, ago=50 - len(doing) * 3, who=who, priority="medium", estimate=3, status="todo", sprint_id=S["SHOP"], issue_type="feature")
    patch(i, who, status="in_progress")
    for x in lines:
        say(i, who, x)
    doing.append(i)

# Urgent work nobody has, and what is in the way of the sprint
urgent = issue("SHOP", "Card payments fail for some customers in Ireland", ago=20, priority="urgent", issue_type="bug", status="todo", sprint_id=S["SHOP"], estimate=3,
               label_ids=[LAB["customer"]], description="About one in twenty is refused with no reason given.")
urgent2 = issue("RIDE", "App closes itself when a parcel has no address", ago=16, priority="urgent", issue_type="bug", status="todo", sprint_id=S["RIDE"], estimate=2)
stuck = [issue("SHOP", t, ago=45, who=w, priority="high", estimate=3, status="todo", sprint_id=S["SHOP"])
         for t, w in (("Offer to save the card for next time", "Heron"), ("One-tap reorder", "Otter"))]
for s in stuck:
    req("POST", f"/issues/{urgent['id']}/relations", T["Ada"], json={"related_issue_id": s["id"], "relation_type": "blocks"})
banner = issue("SHOP", "Put up the holiday banner", ago=90, who="Cleo", priority="medium", status="todo", estimate=1, sprint_id=S["SHOP"])

gift = [issue("SHOP", t, ago=400 + n * 9, who=w, priority="low", status="backlog", parent_id=EP["Faster checkout"]["id"]) for n, (t, w) in enumerate([
    ("Gift card balance is wrong after a refund", None), ("Let people split a gift card over two orders", "Cleo"),
    ("Gift card email lands in spam", None), ("Show when a gift card runs out", "Finch"),
    ("Gift card codes are hard to type on a phone", None), ("Sell gift cards in euros", "Cleo")])]

new = [issue("SHOP", t, by, 1 + n * .3, issue_type=ty, description=d) for n, (t, by, ty, d) in enumerate([
    ("Return label prints on two pages", "Finch", "bug", "The barcode ends up on the second page."),
    ("Let people return part of an order", "Bo", "feature", "Now it's all or nothing."),
    ("Say how long a return will take", "Cleo", "feature", "It's the most common question we get."),
    ("Returned items never go back into stock", "Otter", "bug", "Stock stays too low until someone fixes it by hand."),
    ("Return form loses the reason when you go back", "Heron", "bug", "You have to type it again."),
    ("Printing a return label takes two pages", "Dormouse", "bug", "Same as the other label ticket: the barcode is on page two."),
    ("Photos of a damaged return are sideways", "Lark", "bug", "Only from some phones."),
    ("Try a friendlier title on the returns page", "Finch", "task", "Something warmer than \"Returns\"."),
    ("Weekly count of returns by reason", "Bramble", "feature", "So we can see what's going wrong."),
    ("Returns page has the old logo", "Otter", "chore", "The one from two years ago.")])]

t = lambda h: (NOW - timedelta(hours=h)).strftime("%Y-%m-%d %H:%M:%S.%f")
db = sqlite3.connect(DB, timeout=60)
db.execute("pragma busy_timeout=60000")
for i, made, touched in times:
    db.execute("update issues set created_at=?, updated_at=?, completed_at=case when completed_at is null then null else ? end where id=?",
               (t(made), t(touched), t(touched), i))
    db.execute("update issue_activities set created_at=? where issue_id=?", (t(made), i))
crafted = [yes, no, q, q2, *doing]
for n, i in enumerate(crafted):  # conversations happened over the last day, in order
    for m, (cid,) in enumerate(db.execute("select id from issue_comments where issue_id=? order by created_at", (i["id"],)).fetchall()):
        db.execute("update issue_comments set created_at=?, updated_at=? where id=?", (t(2 + n * 1.5 - m * .5), t(2 + n * 1.5 - m * .5), cid))
    db.execute("update issue_activities set created_at=? where issue_id=? and activity_type<>'CREATED'", (t(1.5 + n * 1.5), i["id"]))
    db.execute("update inbox_entries set created_at=? where issue_id=?", (t(1.5 + n * 1.5), i["id"]))
    db.execute("update issues set updated_at=? where id=?", (t(1.5 + n * 1.5), i["id"]))
db.execute("update sprints set closed_at=? where closed_at is not null", (t(65),))
db.execute("update sprints set activated_at=? where activated_at is not null and closed_at is null", (t(64),))
db.commit()
name = lambda i: i["identifier"]
json.dump({"people": ID, "projects": P, "sprint": S, "token": T, "epic": EP["Faster checkout"]["id"], "yes": name(yes), "no": name(no), "question": name(q),
           "question2": name(q2), "lost": name(lost), "gift": [name(i) for i in gift], "new": [name(i) for i in new], "repeat": [name(new[0]), name(new[5])],
           "doing": {name(i): said[name(i)] for i in doing}, "urgent": name(urgent), "stuck": [name(s) for s in stuck], "banner": name(banner)},
          open(DB.parent / "truth.json", "w"), indent=1)
print("seeded", db.execute("select count(*) from issues").fetchone()[0], "issues")
