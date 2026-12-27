#!/usr/bin/env python3
"""Print the GitHub release notes for a chaotic-cli version: what its
section of cli/CHANGELOG.md says before the first "###" heading, and a
link to the rest. Exits 1 if the section is missing or says nothing, so
that a release without a changelog stops before anything is published.

    python scripts/release-notes.py 0.2.1
"""
import re
import sys
from pathlib import Path

CHANGELOG = Path(__file__).resolve().parents[1] / "cli" / "CHANGELOG.md"
URL = "https://github.com/thethirdbearsolutions/chaotic.sh/blob/v{0}/cli/CHANGELOG.md"


def notes(version: str, changelog: str) -> str | None:
    section = re.search(rf"^## \[{re.escape(version)}\][^\n]*\n(.*?)(?=^## \[|\Z)", changelog, re.M | re.S)
    if not section or not section.group(1).strip():
        return None
    opening = re.split(r"^### ", section.group(1), maxsplit=1, flags=re.M)[0].strip()
    return "\n\n".join(filter(None, [opening, f"Full notes: {URL.format(version)}"]))


if __name__ == "__main__":
    version = sys.argv[1]
    text = notes(version, CHANGELOG.read_text(encoding="utf-8"))
    if text is None:
        sys.exit(f"cli/CHANGELOG.md says nothing under [{version}]")
    print(text)
