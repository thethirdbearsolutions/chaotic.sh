"""Rewrite a bundle file in place, for tests that need a hostile bundle."""
import json


def tamper(path, file, fn) -> None:
    p = path / file
    rows = [json.loads(line) for line in p.read_text().splitlines()]
    p.write_text("".join(json.dumps(r) + "\n" for r in fn(rows)))
