# ADR-0009: One module closes, holds and rotates sprints (CHT-1409)

* **Status**: Accepted
* **Date**: 2026-12-23

## Context

A sprint in limbo and "a sprint ritual is still unanswered" are one state,
but two services kept it. `SprintService` closed a sprint by asking
`RitualService` what was pending; `RitualService` noticed the last answer
and called `SprintService` back to rotate; that called `RitualService` again
to move the round-robin groups on. Each imported the other inside function
bodies to avoid a cycle. What a rotation consists of was written twice, and
a fix to one path missed the other: the race guard (CHT-1404) and activating
the next sprint in the same transaction (CHT-1721) each reached one path
first and the other later.

## Decision

`app/services/sprint_rotation.py` owns the whole of it:

* `request_close(sprint)`: rotate, or enter limbo if a sprint ritual is
  pending.
* `finish_limbo(sprint)`: rotate a sprint out of limbo.
* `finish_limbo_if_done(sprint_id)`: the one question "does it still wait on
  anything?". Answering, changing or deleting a sprint ritual, or changing
  its group, ends here (CHT-2503); `check_limbo` asks again on every read,
  which covers whatever doesn't.
* `_rotate`: what both steps end in. The only place a sprint's round-robin
  groups advance.

Each step is claimed with one conditional `UPDATE ... RETURNING`, and
everything it entails commits with it.

`SprintService` and `RitualService` import the module; it imports neither,
and they don't import each other. `tests/test_sprint_rotation.py` holds that.

`sprints.limbo` stays a flag on the sprint row (the question CHT-557 asked).
It is one bit about a sprint, at most one sprint per project has it, and the
conditional UPDATE needs status and limbo in the same row. What the sprint
waits *on* is computed from its rituals and attestations, so a table of its
own would hold nothing but a copy that could go stale.

## Consequences

* A new way to answer a sprint ritual has one function to call.
* `SprintService.close_sprint` and `complete_limbo` remain as one-line calls
  for the routes.
* Nothing changes for anyone using Chaotic, and no migration is needed.

## Alternatives considered

* **Leave both services and share a helper for the rotation.** The cycle
  stays, and so does the question of which service notices the last answer.
* **A `sprint_limbo` table with a row per ritual, as tickets have.** A ticket
  intent records who asked and what was offered; a sprint's close has
  neither question. See above.
