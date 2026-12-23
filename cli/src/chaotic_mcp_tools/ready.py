"""What to say when nothing is ready (CHT-2357).

A project whose ``ready_statuses`` is ``todo`` keeps its backlog out of
``issue ready``. An empty answer there can mean that nobody has chosen
anything, so the CLI and the ``issue_ready`` tool say that, with the size
of the backlog, instead of returning a bare empty list or the backlog
itself. A project on the default gets the answer it always got.
"""
from __future__ import annotations

TODO_ONLY = "todo"


def todo_only(project: dict) -> bool:
    """Whether only todo counts as ready in ``project``. An older server
    sends no ``ready_statuses``: its projects list the backlog too."""
    return project.get("ready_statuses") == TODO_ONLY


def labels_message(projects: list[dict]) -> str | None:
    """What an empty answer says where the backlog counts too: which
    labels are left out, if any (CHT-2150)."""
    names = list(dict.fromkeys(n for p in projects for n in p.get("never_ready_labels") or []))
    if not names:
        return None
    quoted = ", ".join(f"'{n}'" for n in names)
    return f"Nothing is ready. Tickets labelled {quoted} are left out until someone takes the label off."


def keeps_labels_out(project: dict) -> bool:
    """Whether some label's tickets are never ready in ``project`` (CHT-2150)."""
    return bool(project.get("never_ready_labels"))


# Projects named in one count: a query takes at most 100 values and 4,000
# characters, and an id is 36.
_PROJECTS_PER_COUNT = 50


def count_wheres(status: str, *, mine: bool, project_ids: list[str] | None = None) -> list[str]:
    """The issue queries whose totals add up to one status as ``issue
    ready`` sees it: no epics, the caller's own under ``mine``, and
    team-wide only the projects in ``project_ids``. Ids, because a key can
    also be another project's name."""
    clauses = [f"status={status}", "type!=epic"]
    if mine:
        clauses.append("assignee=me")
    base = " ".join(clauses)
    if not project_ids:
        return [base]
    return [
        f"{base} project={','.join(project_ids[i:i + _PROJECTS_PER_COUNT])}"
        for i in range(0, len(project_ids), _PROJECTS_PER_COUNT)
    ]


def nothing_ready_message(
    todo: int, backlog: int, *, mine: bool, include_assigned: bool, team_wide: bool, labels: bool = False,
) -> str:
    """What an empty answer says where only todo counts. Team-wide it
    speaks only for the projects set that way: others may have todo
    tickets that are assigned or blocked. ``labels``: one of them keeps a
    label's tickets out (CHT-2150)."""
    of_yours = " of yours" if mine else ""
    if todo:
        why = "blocked" if mine or include_assigned else "assigned or blocked"
        if labels:
            why = f"{why.replace(' or ', ', ')} or kept out by a label"
        first = f"Nothing chosen{of_yours} is free to start: {todo} in todo, all {why}."
    else:
        first = f"Nothing{of_yours} is chosen."
    text = f"{first} {backlog}{of_yours} in the backlog."
    return f"In the projects where only todo counts as ready: {text}" if team_wide else text
