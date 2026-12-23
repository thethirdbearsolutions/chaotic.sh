"""The line that `issue ready` and `issue start` add: the pace someone
asked for (CHT-2372), then how the week's quota stands (CHT-2371). The
server writes it (app/services/quota_service.py);
here each surface says how to report a fresh reading when it is stale."""
from __future__ import annotations

ASK_AGENT = (
    "That reading is old. If you can see your own usage limits, report the current number with quota_report."
)
ASK_CLI = "That reading is old. Report the current number with: chaotic quota report <percent used>"


def quota_line(status: dict | None, ask: str) -> str | None:
    """What to show for a ``QuotaStatus``; None when there is nothing."""
    line = (status or {}).get("line")
    if not line:
        return None
    return f"{line} {ask}" if status.get("stale") else line
