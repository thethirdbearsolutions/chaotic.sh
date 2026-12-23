# Assay

Puts the same work through several web clients of this server and counts what it takes.
Everything runs on this machine with made-up data. Nothing here changes the clients.

| | |
|---|---|
| `JOBS.md` | The ten jobs, in plain words. Give readers this and nothing else. |
| `seed.py` | One made-up shop: two projects, about 2,000 issues, things waiting. Run once; everyone gets a copy. |
| `serve.sh` | One client on its own copy of the data. |
| `open.sh`, `drive.mjs`, `b` | A real browser a reader drives from the shell. Every key, typed character, click and scroll is one step. |
| `check.py` | What really happened, read from the database, beside what the reader said. |
| `rough.mjs` | Slow, dropped and refused calls, two people on one issue, a long title, an empty project, quick double changes. |
| `look.mjs` | The same four screens, dark and light. |
| `film.mjs`, `cut.py` | Three jobs in each client, side by side. |

```bash
export W=/workspace/w NODE_PATH=$(npm root -g)      # a checkout of each client in $W/NAME, built
assay/serve.sh $W/main 25000 $W/seed &              # empty server
$W/main/backend/.venv/bin/python assay/seed.py http://127.0.0.1:25000 $W/seed/app.db
sqlite3 $W/seed/app.db "vacuum into '$W/data/app.db'"; cp $W/seed/truth.json $W/data/
mkdir -p $W/reader && cp assay/b assay/JOBS.md $W/reader/
assay/open.sh main a1                               # prints the port a reader drives: ./b 27011 look
python3 assay/check.py $W/runs/a1 $W/reader/a1
```

A new client needs a line in the tables at the top of `rough.mjs`, `look.mjs` and `film.mjs`.
Use a fresh copy of the data (a new `serve.sh`) for every reader, `rough` and `film` run.

Worth knowing: the driver accepts the browser's own "are you sure?" pop-ups by itself and
logs them as `dialog`, so a reader never sees one. Before you start, check that no older
driver still holds the port.
