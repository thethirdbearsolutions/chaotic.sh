"""What really happened in a run, read from the database, not the reader.

    python3 check.py RUN_DIR LOG_DIR
Jobs 1, 4, 8 and 9 are about knowing something: their answers are printed
beside the truth for a person to judge.
"""
import collections, json, sqlite3, sys
run, log = sys.argv[1], sys.argv[2]
t = json.load(open(f"{run}/truth.json"))
db = sqlite3.connect(f"{run}/app.db"); db.row_factory = sqlite3.Row
who = {v: k for k, v in t["people"].items()}
sprint = t["sprint"]["SHOP"]
def I(k): return db.execute("select * from issues where identifier=?", (k,)).fetchone()
def f(k):
    i = I(k); return f"{i['status']}/{i['priority']}/{who.get(i['assignee_id'], '-')}{'/sprint' if i['sprint_id'] == sprint else ''}"
def comments(k): return [f"{who[r[0]]}: {r[1]}" for r in db.execute("select author_id, content from issue_comments where issue_id=? order by created_at", (I(k)["id"],))]
R = {}
a = db.execute("select * from ritual_attestations where issue_id=?", (I(t["yes"])["id"],)).fetchone()
r = db.execute("select * from ritual_rejections where issue_id=?", (I(t["no"])["id"],)).fetchone()
R["2"] = (bool(a and a["approved_by"]) and bool(r and "slow connection" in r["note"]), f"yes={bool(a and a['approved_by'])} {f(t['yes'])}; no={r and r['note']!r} {f(t['no'])}")
cq = comments(t["question"])
R["3"] = (who.get(I(t["question"])["assignee_id"]) == "Heron" and any("customer paid in" in c and c.startswith("Ada") for c in cq), f"{f(t['question'])} {cq[1:]}")
n = db.execute("select * from issues where title like '%ostcode box rejects%'").fetchall()
R["5"] = (len(n) == 1 and n[0]["issue_type"] == "BUG" and n[0]["priority"] == "HIGH" and who.get(n[0]["assignee_id"]) == "Bo" and n[0]["parent_id"] == t["epic"],
          "; ".join(f"{x['title']} {x['issue_type']} {f(x['identifier'])} parent={x['parent_id'] == t['epic']}" for x in n))
new = {k: I(k) for k in t["new"]}
chosen = [k for k, i in new.items() if i["priority"] != "NO_PRIORITY" and (i["status"] == "TODO" or i["sprint_id"])]
cleo = [k for k, i in new.items() if who.get(i["assignee_id"]) == "Cleo"]
gone = [k for k, i in new.items() if i["status"] == "CANCELED"]
R["6"] = (len(chosen) == 3 and len(cleo) == 2 and len(gone) == 1 and gone[0] in t["repeat"], f"chosen={chosen} cleo={cleo} cancelled={gone}")
g = [f(k) for k in t["gift"]]
R["7"] = (all("/HIGH/Bo" in x for x in g), str(dict(collections.Counter(g))))
b = I(t["banner"]); hist = [f"{x[0]}>{x[1]}" for x in db.execute("select old_value, new_value from issue_activities where issue_id=? and activity_type='STATUS_CHANGED' order by created_at", (b["id"],))]
R["10"] = (f(t["banner"]) == "TODO/MEDIUM/Cleo/sprint" and any("cancel" in h.lower() for h in hist), f"{f(t['banner'])} {hist}")
J = collections.defaultdict(lambda: collections.defaultdict(int)); notes = collections.defaultdict(list); T = {}
for l in open(f"{log}/log.jsonl"):
    e = json.loads(l); j = e["job"]; T.setdefault(j, [e["t"], 0])[1] = e["t"]
    J[j][e["do"]] += e.get("n", 1); J[j]["all"] += e.get("n", 0)
    if e["do"] in ("wonder", "done", "stuck", "pageerror", "dialog"): notes[j].append(f"{e['do']}: {e['text']}")
for j in sorted(J):
    ok = R.get(str(j)); c = J[j]
    print(f"\n## {j}  {'?' if ok is None else 'DONE' if ok[0] else 'NOT DONE'}  steps={c['all']} (keys {c['key']} typed {c['type']} clicks {c['click']} scroll {c['scroll']}) wondered {c['wonder']} {(T[j][1]-T[j][0])//1000}s")
    if ok: print("   server:", ok[1])
    for x in notes[j]: print("  ", x)
db2 = [r[0] for r in db.execute("select title from issues where created_at > (select max(created_at) from issues where identifier=?) and title not like '%ostcode%'", (t["new"][0],))]
if db2: print("\nextra issues made:", db2)
