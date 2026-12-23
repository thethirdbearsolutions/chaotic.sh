"""What stands in a ticket's way (CHT-1249): shared by
`chaotic await issue ID --until-unblocked` and `chaotic wake`."""
from __future__ import annotations

import unicodedata

CLOSED = ("done", "canceled")


class Blockers:
    """What has stood in one ticket's way, as of the last look.

    Each look reads the whole state, so nothing depends on having been
    awake when a blocker closed: a wait that slept through it, or one run
    again in a new session, answers the same."""

    def __init__(self, issue: dict):
        self.issue = issue
        self.now: list[dict] = []
        self.waited_on: dict[str, dict] = {}  # every blocker seen open, by id, as last seen
        self.closed_before: set[str] = set()  # closed already at the first look
        self.looked = False
        self.as_of: float | None = None  # when the last good look was, for a wait
        self.stale = False  # whether a look has failed since

    def look(self, issue: dict, relations: list[dict]) -> None:
        first, self.issue, self.looked = not self.looked, issue, True
        self.now = [
            {
                "id": r["related_issue_id"],
                "identifier": r.get("related_issue_identifier"),
                "title": r.get("related_issue_title"),
                "status": r.get("related_issue_status"),
            }
            for r in relations if r.get("relation_type") == "blocked_by"
        ]
        if first:
            self.closed_before = {b["id"] for b in self.now if b["status"] in CLOSED}
        self.waited_on.update({b["id"]: b for b in self.now if b["status"] not in CLOSED or b["id"] in self.waited_on})

    @property
    def open(self) -> list[dict]:
        return [b for b in self.now if b["status"] not in CLOSED]

    def closed(self, status: str) -> list[dict]:
        return [
            {**b, "while_waiting": b["id"] in self.waited_on or b["id"] not in self.closed_before}
            for b in self.now if b["status"] == status
        ]

    @property
    def removed(self) -> list[dict]:
        """Waited on, and no longer a blocker at all: the link was taken
        away, or the ticket deleted. Its status is as last seen."""
        here = {b["id"] for b in self.now}
        return [b for i, b in self.waited_on.items() if i not in here]

    def answer(self) -> dict:
        """The --json contract (cli/README.md, "Until unblocked")."""
        return {
            "unblocked": not self.open,
            "issue_id": self.issue["id"],
            "issue_identifier": self.issue.get("identifier"),
            "issue_title": self.issue.get("title"),
            "issue_status": self.issue.get("status"),
            "done": self.closed("done"),
            "canceled": self.closed("canceled"),
            "removed": self.removed,
            "still_open": self.open,
        }


def _plain(text) -> str:
    """Someone else's text on one line, with no control characters."""
    line = " ".join("".join(c if unicodedata.category(c) != "Cc" else " " for c in text or "").split())
    return line if len(line) <= 60 else line[:59] + "…"


def name_blockers(blockers: list[dict], status: bool = False) -> str:
    return ", ".join(
        f"{b['identifier']} \"{_plain(b['title'])}\"" + (f" [{b['status']}]" if status else "")
        for b in blockers
    )
