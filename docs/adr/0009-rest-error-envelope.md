# ADR-0009: Every API error carries the MCP envelope, beside `detail` (CHT-2475)

* **Status**: Accepted
* **Date**: 2026-12-23

## Context

A REST error's `detail` is a string, an object or a list, depending on
the refusal, and every client had its own code to read all three. Most
refusals were only a string, so a client that had to tell two apart
matched on the words. ADR-0006 gave MCP one envelope; REST never got it.

`detail` itself cannot change: released command lines and phone apps
read it, and some match its text.

## Decision

Every error under `/api` has a second key, `error`, with the inner shape of
ADR-0006:

```json
{"detail": "Issue not found",
 "error": {"message": "Issue not found", "error_code": "issue_not_found"}}
```

* Both fields are always there. `message` is a sentence. `error_code` is
  a stable name: the refusal's own where it has one, else one from
  `app/api/errors.py`.
* `detail` is exactly what it was. What a refusal carries beyond the two
  (`pending_rituals`, `arrears_by`, a validation error's `loc`) stays
  there.
* An unknown path under `/api` is a 404 `no_such_route`, whatever the
  method. A GET used to get the web app's page with a 200, a write a 405.
* Outside `/api` nothing changes. OAuth and `/mcp` have shapes of their
  own, and a released command line compares the web app's whole 405 body
  to tell that its API URL is wrong.

A name, once given, does not change, even if the words do.

## Alternatives considered

* **`error_code` and `message` at the top level.** Released phone apps
  read a top-level `error_code`, and take one on a 403 or 404 to mean the
  refusal is not about the team. They would stop dropping the data of a
  team the person has left.
* **Make `detail` always an object.** One shape instead of two keys, but
  it breaks every released client.
* **A new API version.** Two of everything, for a change that can be
  added.
