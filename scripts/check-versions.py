#!/usr/bin/env python3
"""Do this checkout and the versions people already have work together? (CHT-2762)

    just check-versions              the two newest releases
    just check-versions v0.2.1 ...   these

For each release, both ways round, with a real server on an empty database and
the real `chaotic` program:

  1. this checkout's command line against the release's server;
  2. the release's command line against this checkout's server.

What they do is tell the story in e2e/test_every_command.py, which runs every
command; a release brings its own copy. A command of ours that the release
never had may be refused by its server, but in plain words. Anything else that
fails is a promise broken. Takes a few minutes. It works in temporary
directories, and syncs this checkout as `just sync` does.
"""
import argparse
import ast
import json
import os
import re
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PNG = bytes.fromhex(
    "89504e470d0a1a0a0000000d4948445200000001000000010806000000" "1f15c4890000000d49444154789c6360000002000001"
    "e221bc330000000049454e44ae426082")
# A failure that says the program broke, not that it was refused.
BROKE = {"internal_error"}


def run(*args, cwd=ROOT, **kwargs):
    return subprocess.run(args, cwd=cwd, check=True, text=True, capture_output=True, **kwargs).stdout


def newest_releases(count: int) -> list[str]:
    tags = run("git", "tag", "--list", "v*", "--sort=-v:refname").split()
    return [t for t in tags if re.fullmatch(r"v\d+\.\d+\.\d+", t)][:count]


def has_story(tree: Path) -> bool:
    return (tree / "e2e/test_every_command.py").exists()


def story(tree: Path) -> list[tuple[str, dict, int]]:
    """(command, what to keep from its answer, exit code) for each line."""
    source = tree / "e2e/test_every_command.py"
    text = next(
        ast.literal_eval(node.value) for node in ast.parse(source.read_text()).body
        if isinstance(node, ast.Assign) and node.targets[0].id == "STORY")
    lines = []
    for line in text.strip().splitlines():
        command, _, keeps = line.partition(" => ")
        command, _, code = command.partition(" !")
        lines.append((command, dict(k.split("=") for k in keeps.split()), int(code or 0)))
    return lines


def commands(tree: Path) -> set[str]:
    """Every command this tree's `chaotic` has, options left out."""
    walk = ("import click, sys\nfrom cli.main import cli\n"
            "def go(c, p):\n"
            "    print(' '.join(p))\n"
            "    for n, s in getattr(c, 'commands', {}).items(): go(s, p + [n])\n"
            "go(cli, [])")
    return set(run(tree / "cli/.venv/bin/python", "-c", walk).splitlines()) - {""}


def clean_env(home: Path, **more) -> dict:
    """Nothing of this shell's: no key, server, team or session."""
    return {"PATH": os.environ["PATH"], "HOME": str(home), "LANG": "C.UTF-8", **more}


class Server:
    def __init__(self, tree: Path, work: Path):
        work.mkdir(parents=True)
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            self.port = s.getsockname()[1]
        self.url = f"http://127.0.0.1:{self.port}/api"
        self.log = work / "server.log"
        self.process = subprocess.Popen(
            [tree / "backend/.venv/bin/python", "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1",
             "--port", str(self.port), "--log-level", "warning", "--no-proxy-headers"],
            cwd=tree / "backend", stdout=self.log.open("w"), stderr=subprocess.STDOUT,
            env=clean_env(work, DATABASE_URL=f"sqlite+aiosqlite:///{work}/db.sqlite", BCRYPT_ROUNDS="4",
                          SECRET_KEY="check-versions-not-for-production", DEBUG="false"))

    def __enter__(self):
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        for _ in range(240):
            if self.process.poll() is not None:
                break
            try:
                opener.open(f"http://127.0.0.1:{self.port}/health", timeout=1)
                return self
            except OSError:
                time.sleep(0.25)
        self.__exit__()
        raise SystemExit(f"The server didn't start:\n{self.log.read_text()[-2000:]}")

    def __exit__(self, *_):
        self.process.terminate()
        try:
            self.process.wait(10)
        except subprocess.TimeoutExpired:
            self.process.kill()


def dig(value, path: str):
    for part in path.split("."):
        value = value[int(part)] if part.isdigit() else value[part]
    return value


def command_of(line: str, known: set[str]) -> str:
    """`issue show` of `issue show {one}`: the longest command it begins with."""
    words = line.split()
    return next((c for n in range(len(words), 0, -1) if (c := " ".join(words[:n])) in known), words[0])


def tell(client: Path, server: Path, work: Path, may_lack: set[str]) -> tuple[list[str], list[str]]:
    """CLIENT's story against SERVER: what went wrong, and what was refused
    as it may be, because it is in MAY_LACK."""
    home = work / "home"
    with Server(server, work) as at:
        home.mkdir()
        png = work / "dot.png"
        png.write_bytes(PNG)
        soon = (datetime.now(timezone.utc) + timedelta(days=3)).strftime("%Y-%m-%dT%H:%M:%SZ")
        kept = {"soon": soon, "url": at.url, "png": str(png), "tmp": str(work)}
        env = clean_env(home, CHAOTIC_HOME=str(home), CHAOTIC_API_URL=at.url, CHAOTIC_NO_UPDATE_CHECK="1",
                        BROWSER="true")
        known = commands(client)
        wrong, refused = [], []
        for line, keeps, code in story(client):
            new = command_of(line, known) in may_lack
            try:
                args = [a.format(**kept) for a in shlex.split(line)]
            except KeyError as e:
                # What a refused command would have given.
                (refused if new else wrong).append(f"chaotic {line}: not run, nothing gave {e}")
                continue
            try:
                done = subprocess.run([client / "cli/.venv/bin/chaotic", *args, "--json"], cwd=home, env=env, text=True,
                                      capture_output=True, stdin=subprocess.DEVNULL, timeout=60)
            except subprocess.TimeoutExpired:
                wrong.append(f"chaotic {line}: no answer in a minute")
                continue
            try:
                value = json.loads(done.stdout)
            except ValueError:
                wrong.append(f"chaotic {line}: exit {done.returncode}, not JSON: {(done.stdout + done.stderr)[-400:]!r}")
                continue
            if done.returncode != code:
                error = value.get("error") if isinstance(value, dict) else None
                said = f"chaotic {line}: exit {done.returncode}, {json.dumps(value)[:400]}"
                clean = new and error and value.get("error_code") not in BROKE and "Traceback" not in done.stderr
                (refused if clean else wrong).append(said)
                continue
            for name, path in keeps.items():
                try:
                    kept[name] = dig(value, path)
                except (KeyError, IndexError, TypeError):
                    wrong.append(f"chaotic {line}: no {path} in {json.dumps(value)[:400]}")
        if "Traceback" in at.log.read_text():
            wrong.append(f"the server broke: {at.log.read_text()[-1500:]}")
    return wrong, refused


def install(tree: Path) -> None:
    """As `just sync` does, for this checkout is somebody's to work in: with
    the dev extra left out, uv would take its test packages away."""
    run("uv", "sync", "--locked", "--quiet", "--extra", "dev", cwd=tree / "backend")
    run("uv", "sync", "--locked", "--quiet", cwd=tree / "cli")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("releases", nargs="*", metavar="TAG", help="such as v0.3.0 (default: the two newest)")
    parser.add_argument("--keep", action="store_true", help="keep the temporary directory, server logs included")
    args = parser.parse_args()
    tags = args.releases or newest_releases(2)
    if not tags:
        raise SystemExit("No releases here: `git fetch --tags` first.")
    work = Path(tempfile.mkdtemp(prefix="chaotic-versions-"))
    try:
        print(f"This checkout with {' and '.join(tags)}. Installing them first.", flush=True)
        trees = {}
        for tag in tags:
            trees[tag] = work / tag
            trees[tag].mkdir()
            archive = subprocess.run(["git", "archive", f"refs/tags/{tag}"], cwd=ROOT, check=True, capture_output=True)
            subprocess.run(["tar", "-x", "-C", trees[tag]], input=archive.stdout, check=True)
        for tree in (ROOT, *trees.values()):
            install(tree)
        ours = commands(ROOT)
        pairs = []
        for tag, tree in trees.items():
            pairs.append((f"our command line, {tag}'s server", ROOT, tree, work / f"ours-{tag}", ours - commands(tree)))
            if has_story(tree):
                pairs.append((f"{tag}'s command line, our server", tree, ROOT, work / f"{tag}-ours", set()))
            else:
                print(f"{tag} is from before the story (v0.2.0), so its command line isn't tried.", flush=True)
        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(lambda p: tell(*p[1:]), pairs))
        broken = False
        for (name, *_), (wrong, refused) in zip(pairs, results):
            print(f"\n{'FAIL' if wrong else 'ok'}  {name}")
            for line in wrong:
                print(f"  - {line}")
            if refused:
                print(f"  {len(refused)} commands newer than that server were refused, as they may be:")
                for line in refused:
                    print(f"    {line[:200]}")
            broken |= bool(wrong)
        return int(broken)
    except subprocess.CalledProcessError as e:
        raise SystemExit(f"{' '.join(map(str, e.cmd))} failed:\n{e.stderr or ''}") from e
    finally:
        if args.keep:
            print(f"\nKept: {work}")
        else:
            shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    sys.exit(main())
