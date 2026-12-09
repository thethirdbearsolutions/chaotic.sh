"""Every write route declares the action it performs (CHT-1437).

``app/api/write_actions.py`` maps each (method, path) that takes a write to
its action. These tests walk the served app, including the included /api
router (``iter_route_contexts``, as tests/test_out_of_scope_is_not_found.py
does), and fail when a write route has no entry, when an entry names a
route that is no longer served, or when a name is not ``noun.verb``.
"""

from app.api.write_actions import ACTION_NAME, WRITE_ACTIONS, WRITE_METHODS


def _served_writes() -> set[tuple[str, str]]:
    from fastapi.routing import iter_route_contexts

    from app.main import app

    found = set()
    for rc in iter_route_contexts(app.routes):
        for method in rc.methods or ():
            if method in WRITE_METHODS:
                found.add((method, rc.path))
    return found


def test_every_write_route_declares_an_action():
    missing = sorted(_served_writes() - set(WRITE_ACTIONS))
    assert not missing, f"write routes with no action in write_actions.py: {missing}"


def test_registry_names_no_route_that_is_not_served():
    stale = sorted(set(WRITE_ACTIONS) - _served_writes())
    assert not stale, f"write_actions.py entries for routes that do not exist: {stale}"


def test_action_names_are_noun_dot_verb():
    bad = {key: name for key, name in WRITE_ACTIONS.items() if not ACTION_NAME.fullmatch(name)}
    assert not bad, f"action names that are not noun.verb: {bad}"
