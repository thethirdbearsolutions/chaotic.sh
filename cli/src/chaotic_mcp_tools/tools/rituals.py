"""Ritual tools."""
from __future__ import annotations

from typing import Annotated

from pydantic import Field

from ..backend import Backend
from ..constants import AWAITING_APPROVAL_NEXT_SPRINT, TEAM_FIELD_DESC, awaiting_next
from ..errors import ToolInputError

_TICKET_TRIGGERS = ("ticket_close", "ticket_claim")

# Backends hand rituals over in wire form (the enum's value), so this map
# only matters for a row that arrived in NAME form from somewhere older.
# Explicit rather than NAME.lower(): that fold worked only because every
# current member happens to satisfy it -- DocumentActivityType.CREATED
# is "doc_created" and would break it silently (CHT-1354).
_KNOWN_TRIGGERS = {
    "EVERY_SPRINT": "every_sprint",
    "TICKET_CLOSE": "ticket_close",
    "TICKET_CLAIM": "ticket_claim",
}


def _trigger_of(rit: dict) -> str:
    """A ritual's trigger as the enum's VALUE, whatever form it arrives in.
    Falls back to the raw string for a value the map doesn't know, so an
    unrecognised trigger still reaches the sprint branch rather than
    raising here."""
    raw = rit.get("trigger") or ""
    return _KNOWN_TRIGGERS.get(raw, raw)


async def _find_ritual(backend: Backend, project_id: str, name: str) -> dict:
    """Resolve a ritual by name (case-insensitively), or by id."""
    rituals = list(await backend.list_rituals(project_id) or [])
    if not rituals:
        raise ToolInputError("This project has no rituals configured.")

    for rit in rituals:
        if rit.get("id") == name:
            return rit
    lowered = name.lower()
    matches = [r for r in rituals if (r.get("name") or "").lower() == lowered]
    if len(matches) == 1:
        return matches[0]
    if len(matches) > 1:
        raise ToolInputError(f"Ambiguous ritual name '{name}'.")

    known = ", ".join(sorted(r["name"] for r in rituals))
    raise ToolInputError(f"No ritual named '{name}'. This project's rituals: {known}.")


async def _artifact_of(backend: Backend, rit: dict, document: str | None, url: str | None) -> tuple[str | None, str | None]:
    """(document_id, url) for the attestation request. A ritual that
    declares an artifact is refused here, with its prompt, when the
    matching argument is missing -- the server would refuse it too, but
    the caller has no other way to see what is asked. A `document` is
    resolved like every other document argument (id, prefix, or title).
    """
    kind = rit.get("artifact")
    if kind == "document" and not document:
        raise ToolInputError(
            f"Ritual '{rit['name']}' requires a document you wrote for it: pass `document` "
            f"(id or title). It asks: \"{rit.get('prompt')}\"."
        )
    if kind == "url" and not (url and url.strip()):
        raise ToolInputError(
            f"Ritual '{rit['name']}' requires a URL to the artifact: pass `url`. "
            f"It asks: \"{rit.get('prompt')}\"."
        )
    document_id = await backend.resolve_document(document) if document else None
    return document_id, (url.strip() if url else None)


def _require_note(rit: dict, note: str | None) -> None:
    """Reject a missing note the way the CLI does -- quoting the ritual's
    own prompt, because that prompt is the question the note has to
    answer and the caller has no other way to see it.
    """
    if rit.get("note_required", True) and not (note and note.strip()):
        raise ToolInputError(
            f"Ritual '{rit['name']}' requires a note. It asks: \"{rit.get('prompt')}\". "
            "Pass `note` with your answer."
        )


def _needs_identifier(rit: dict, identifier: str | None) -> None:
    if not identifier:
        raise ToolInputError(
            f"Ritual '{rit['name']}' is a {_trigger_of(rit)} ritual -- pass "
            "`identifier` naming the ticket it gates."
        )


async def ritual_pending(
    backend: Backend,
    identifier: Annotated[
        str | None,
        Field(description="Issue identifier for ticket-level rituals, e.g. CHT-123. "
                          "Omit for the project's sprint rituals.")
    ] = None,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Show which rituals are blocking you, and what each one asks.

    Without `identifier`: the project's pending sprint rituals. With it: the
    ones that gate claiming or closing that ticket. Each has its `prompt`
    (what your note must answer), `approval_mode`, and any `attestation`.

    A sprint ritual takes one answer, for the whole team. `who_may_answer`
    says from whom, and `claim` who is answering it (ritual_claim).

    `approval_notes`, when present, is what people said when approving this
    ticket's rituals, such as which option they picked: read it before you
    carry on.
    """
    if identifier:
        # Resolved AFTER the branch: a ticket's rituals are found from the
        # issue itself, so requiring project context here made the call
        # fail for a caller with no current project even though nothing
        # on this path uses it (CHT-1351).
        iss = await backend.get_issue(identifier)
        pending = await backend.get_pending_issue_rituals(iss["id"]) or {}
        rituals = pending.get("pending_rituals", []) or []
        result = {
            "scope": "ticket",
            "identifier": identifier,
            "pending_rituals": rituals,
            "unattested": [r["name"] for r in rituals if not r.get("attestation")],
        }
        # The inbox tells whoever asked; this is for whoever picks the
        # ticket up next (CHT-2359).
        notes = [
            {"ritual": r["name"], "approved_by": a.get("approved_by_name"), "note": a["approval_note"]}
            for r in pending.get("completed_rituals") or []
            if (a := r.get("attestation") or {}).get("approval_note")
        ]
        if notes:
            result["approval_notes"] = notes
        return result

    project_id, _ = await backend.resolve_project(project, team)
    status = await backend.get_limbo_status(project_id) or {}
    rituals = status.get("pending_rituals", []) or []
    return {
        "scope": "sprint",
        "in_limbo": bool(status.get("in_limbo")),
        **({"room_id": status["room_id"]} if status.get("room_id") else {}),
        "pending_rituals": rituals,
        "unattested": [r["name"] for r in rituals if not r.get("attestation")],
    }


async def ritual_list(
    backend: Backend,
    include_inactive: Annotated[
        bool,
        Field(description="Include deactivated rituals as well as active ones.")
    ] = False,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """List a project's rituals: name, trigger, prompt, approval mode and conditions.

    `ticket_close` and `ticket_claim` rituals gate a ticket; the others gate
    the sprint.

    `conditions` limit a ticket ritual to the tickets that match, e.g.
    {"estimate__gte": 3}. Keys are field__operator (fields estimate,
    priority, issue_type, status, labels, and assignee and sprint by id;
    operators eq, in (a list), gte/lte (estimate only), contains (labels),
    isnull) and all must hold. A
    ticket with no estimate fails estimate__gte/lte, so "big or unestimated"
    takes a second ritual on {"estimate__isnull": true}. No tool creates or
    edits a ritual: use the CLI, `chaotic ritual create` / `ritual update
    --conditions`.
    """
    project_id, _ = await backend.resolve_project(project, team)
    rituals = await backend.list_rituals(project_id, include_inactive=include_inactive)
    return {"rituals": list(rituals or [])}


def _with_warnings(out: dict) -> dict:
    """`out` with its attestation's `warnings` at the top, and nothing
    about them when there are none (CHT-2425, CHT-2426). Reading the limbo
    status after a sprint answer retries what failed, so a sprint that has
    moved on since has nothing to warn of."""
    attestation = {k: v for k, v in out["attestation"].items() if k != "warnings"}
    warnings = out["attestation"].get("warnings") or []
    if out.get("still_in_limbo") is False:
        warnings = []
    return {**out, "attestation": attestation, **({"warnings": warnings} if warnings else {})}


async def ritual_attest(
    backend: Backend,
    ritual: Annotated[str, Field(description="Ritual name (or id), from ritual_pending/ritual_list.")],
    note: Annotated[
        str | None,
        Field(description="Your attestation note -- the answer to the ritual's prompt. "
                          "Rendered as Markdown for the people who read it, so make it "
                          "skimmable: when the prompt asks several things, give each its "
                          "own short labeled line or bullet rather than one paragraph. "
                          "Required unless the ritual sets note_required=false.")
    ] = None,
    identifier: Annotated[
        str | None,
        Field(description="Issue identifier, for ticket-level rituals. Looked up "
                          "automatically when the ritual is ticket-scoped.")
    ] = None,
    document: Annotated[
        str | None,
        Field(description="For a ritual whose artifact is `document`: the document you wrote "
                          "for it (id, id prefix, or exact title). The server checks it is "
                          "yours and written for this sprint/ticket.")
    ] = None,
    url: Annotated[
        str | None,
        Field(description="For a ritual whose artifact is `url`: the link to the artifact "
                          "(a PR review comment, a report).")
    ] = None,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Attest a ritual: confirm you did the thing it asks about.

    Pass `identifier` for a ticket's close or claim ritual; omit it for a
    sprint ritual. By approval_mode (see ritual_list):

    - `auto`: anyone on the team may answer, and attesting clears it.
    - `review`: anyone on the team may answer, and somebody else then approves
      it, so don't wait for a sign-off first; write an honest note. `next` says who.
    - `gate`: refused. Only a human can clear it, with ritual_complete.

    `approved` says which happened and `next` what comes next.

    A ritual with an `artifact` also needs `document` or `url`; a note alone
    does not clear it.

    `warnings`, when present: the answer is saved, but the ticket or sprint
    it should have moved did not move, and why.
    """
    project_id, _ = await backend.resolve_project(project, team)
    rit = await _find_ritual(backend, project_id, ritual)
    _require_note(rit, note)
    document_id, url = await _artifact_of(backend, rit, document, url)

    if _trigger_of(rit) in _TICKET_TRIGGERS:
        _needs_identifier(rit, identifier)
        iss = await backend.get_issue(identifier)
        result = await backend.attest_ritual_for_issue(
            rit["id"], iss["id"], note, document_id=document_id, url=url,
        )
        out = {
            "scope": "ticket",
            "ritual": rit["name"],
            "identifier": identifier,
            "approved": bool(result.get("approved_at")),
            "attestation": result,
        }
        if not out["approved"]:
            out["next"] = awaiting_next(result)
        return _with_warnings(out)

    result = await backend.attest_ritual(rit["id"], project_id, note, document_id=document_id, url=url)
    status = await backend.get_limbo_status(project_id) or {}
    out = {
        "scope": "sprint",
        "ritual": rit["name"],
        "approved": bool(result.get("approved_at")),
        "still_in_limbo": bool(status.get("in_limbo")),
        "remaining": [r["name"] for r in (status.get("pending_rituals") or [])],
        "attestation": result,
    }
    if not out["approved"]:
        out["next"] = AWAITING_APPROVAL_NEXT_SPRINT
    return _with_warnings(out)


async def ritual_claim(
    backend: Backend,
    ritual: Annotated[str, Field(description="Name (or id) of a sprint ritual, from ritual_pending.")],
    to: Annotated[
        str | None,
        Field(description="Hand on the one you hold, to this teammate (id, email, name or handle).")
    ] = None,
    release: Annotated[bool, Field(description="Let go of the one you hold, so that anyone can take it.")] = False,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Say that you are answering a ritual of the sprint in limbo, so that
    nobody else does. Then answer it with ritual_attest (a gate, which only
    a person can answer, with ritual_complete).

    It holds for 30 minutes, and claiming again renews it. Until then only
    you can answer it. ritual_pending shows who has which, under `claim`.

    `claim.room_id`, when set, is the limbo's room (see `room`), where the others were told.
    """
    if to and release:
        raise ToolInputError("Pass `to` or `release`, not both.")
    project_id, team_id = await backend.resolve_project(project, team)
    rit = await _find_ritual(backend, project_id, ritual)
    if release:
        return {"ritual": rit["name"], **await backend.release_ritual(rit["id"])}
    user_id = await backend.resolve_assignee(to, team_id, project_id) if to else None
    return {"ritual": rit["name"], "claim": await backend.claim_ritual(rit["id"], user_id)}


async def ritual_complete(
    backend: Backend,
    ritual: Annotated[str, Field(description="Ritual name (or id), from ritual_pending/ritual_list.")],
    note: Annotated[str | None, Field(description="Optional note about the completion.")] = None,
    identifier: Annotated[
        str | None,
        Field(description="Issue identifier, for ticket-level rituals.")
    ] = None,
    document: Annotated[
        str | None,
        Field(description="For a ritual whose artifact is `document`: the document you wrote "
                          "for it (id, id prefix, or exact title). The server checks it is "
                          "yours and written for this sprint/ticket.")
    ] = None,
    url: Annotated[
        str | None,
        Field(description="For a ritual whose artifact is `url`: the link to the artifact "
                          "(a PR review comment, a report).")
    ] = None,
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Answer a ritual somebody else waits on: sign off a `gate`, which only
    a human may, or approve a ticket's `review`, for a human or, where the
    ritual lets owners answer, whoever looks after the ticket's part. Look
    at the work first; ritual_reject sends it back. Never your own work.

    Expect a permission error if it isn't yours to answer.
    `warnings` is as in ritual_attest.
    """
    project_id, _ = await backend.resolve_project(project, team)
    rit = await _find_ritual(backend, project_id, ritual)
    if _trigger_of(rit) in _TICKET_TRIGGERS and rit.get("approval_mode") == "review":
        _needs_identifier(rit, identifier)
        if document or url:
            raise ToolInputError("Approving a review takes no `document` or `url`: whoever attests it adds those.")
        iss = await backend.get_issue(identifier)
        result = await backend.approve_ritual_for_issue(rit["id"], iss["id"], note)
        return _with_warnings({"scope": "ticket", "ritual": rit["name"],
                               "identifier": identifier, "attestation": result})
    document_id, url = await _artifact_of(backend, rit, document, url)

    if _trigger_of(rit) in _TICKET_TRIGGERS:
        _needs_identifier(rit, identifier)
        iss = await backend.get_issue(identifier)
        result = await backend.complete_gate_ritual_for_issue(
            rit["id"], iss["id"], note, document_id=document_id, url=url,
        )
        return _with_warnings({"scope": "ticket", "ritual": rit["name"],
                               "identifier": identifier, "attestation": result})

    result = await backend.complete_gate_ritual(rit["id"], project_id, note, document_id=document_id, url=url)
    status = await backend.get_limbo_status(project_id) or {}
    return _with_warnings({
        "scope": "sprint",
        "ritual": rit["name"],
        "still_in_limbo": bool(status.get("in_limbo")),
        "remaining": [r["name"] for r in (status.get("pending_rituals") or [])],
        "attestation": result,
    })


async def ritual_reject(
    backend: Backend,
    ritual: Annotated[str, Field(description="Ritual name (or id), from ritual_pending/ritual_list.")],
    identifier: Annotated[str, Field(description="Issue identifier of the ticket the ritual gates, e.g. CHT-123.")],
    note: Annotated[
        str,
        Field(description="Why it is rejected (required). The attester reads this to know what to fix."),
    ],
    project: Annotated[
        str | None,
        Field(description="Project id, key, or name. Defaults to the current project.")
    ] = None,
    team: Annotated[str | None, Field(description=TEAM_FIELD_DESC)] = None,
) -> dict:
    """Reject a ticket's GATE request or REVIEW attestation, with a reason.
    For whoever may approve it (see ritual_complete).

    The ticket does not move. A REVIEW attestation is withdrawn, so the
    attester attests again; a GATE request stays open until they ask again.
    The reason reaches them in the inbox and in ritual_pending's
    `last_rejection`. One already decided is a conflict saying who decided
    it and when.
    """
    if not (note and note.strip()):
        raise ToolInputError("A rejection needs a reason: pass `note` saying what to fix.")
    project_id, _ = await backend.resolve_project(project, team)
    rit = await _find_ritual(backend, project_id, ritual)
    if _trigger_of(rit) not in _TICKET_TRIGGERS:
        raise ToolInputError(
            f"Ritual '{rit['name']}' is a {_trigger_of(rit)} ritual; only a ticket's "
            "close/claim rituals can be rejected."
        )
    iss = await backend.get_issue(identifier)
    result = await backend.reject_ritual_for_issue(rit["id"], iss["id"], note.strip())
    return {"scope": "ticket", "ritual": rit["name"], "identifier": identifier, "rejection": result}
