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


def count_where(status: str, *, mine: bool, project_keys: list[str] | None = None) -> str:
    """The issue query that counts one status as ``issue ready`` sees it:
    no epics, the caller's own under ``mine``, and team-wide only the
    projects in ``project_keys``."""
    clauses = [f"status={status}", "type!=epic"]
    if mine:
        clauses.append("assignee=me")
    if project_keys:
        clauses.append(f"project={','.join(project_keys)}")
    return " ".join(clauses)


def nothing_ready_message(
    todo: int, backlog: int, *, mine: bool, include_assigned: bool, team_wide: bool,
) -> str:
    """One or two sentences for an empty answer where only todo counts."""
    of_yours = " of yours" if mine else ""
    if todo:
        why = "blocked" if mine or include_assigned else "assigned or blocked"
        first = f"Nothing chosen{of_yours} is free to start: {todo} in todo, all {why}."
    else:
        first = f"Nothing{of_yours} is chosen."
    where = "the backlog of the projects where only todo counts as ready" if team_wide else "the backlog"
    return f"{first} {backlog}{of_yours} in {where}."
