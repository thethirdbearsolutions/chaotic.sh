# ADR-0011: One module keeps a start or a close that waits on somebody (CHT-2540)

* **Status**: Accepted
* **Date**: 2026-12-23

## Context

A refused start or close is kept as a request (ADR-0001), and the ticket
moves when its last ritual is answered. `IssueService` opened requests, moved
the ticket and called requests off; `RitualService` decided when the last
answer was in. Each called the other, through imports inside functions, and
comments in one described the private methods of the other. What states a
request has, and what may follow each, was written nowhere, and four bugs sat
between the two (CHT-2481, CHT-2517, CHT-2518, CHT-2537).

## Decision

`app/services/waiting_move.py` owns the whole of it: opening, renewing,
taking over, settling, calling off, moving the ticket on, undoing a claim
whose review was rejected, and telling people. Its states are a table at the
top of the file, and a change to what may follow what starts there.

`IssueService` and `RitualService` import the module and it imports neither;
`RitualService` does not import `IssueService`. `tests/test_waiting_move.py`
holds that. The module does need tickets to move, and moving one is
`IssueService.update`, so it says what it asks of them (`Tickets`) and
`IssueService` registers itself when it is imported.

The other way round, a ticket's change may ask people about its rituals: a new
owner is somebody else to answer a review. `ticket_changed` says that a ticket
changed, `who_is_asked` asks, and neither leads back to anything that moves a
ticket, however many modules are between (CHT-2699). So a ticket's change may
ask about rituals, and a ritual never calls the ticket's service.

An answer and the move it lets through are two transactions, on purpose: the
answer stands when the move is refused, as it is while the sprint is in
arrears. A server that stops between them makes the move when it starts again:
the request says that its ticket is still to move (`move_due`, CHT-2537).
`tests/test_waiting_move_stopped.py` stops both at every write.

## Consequences

* A new way to answer a ticket ritual calls `answered` in its transaction,
  `supersede_rejections` with it, and `go_on` after it.
* Importing anything from `app.services` imports `IssueService`, so it is
  always registered. A move without it raises, rather than being skipped.
* Nothing changed for anyone using Chaotic when the module was made.

## Alternatives considered

* **Pass the move in with each answer.** Every route that answers a ritual
  would have to know how to move a ticket.
* **One module for tickets and sprints.** A sprint's close has no asker, no
  takeover and nothing recorded per ritual (ADR-0009). They share a word.
