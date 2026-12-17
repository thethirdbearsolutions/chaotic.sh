"""Relating a pair that already has a relation (CHT-2013).

Naming another issue in a description auto-creates a ``relates_to``
link (CHT-133). The (issue, related_issue) pair is UNIQUE, and
create_relation used to answer any existing pair with the unchanged
row, so a later "A blocks B" on that pair reported success and set
nothing. Now a plain ``relates_to`` is upgraded in place, and a
conflicting specific relation is refused with a 409.
"""
import pytest

from app.enums import IssueRelationType
from app.oxyde_models.issue import OxydeIssueRelation

pytestmark = pytest.mark.asyncio


async def _mk(client, headers, project, title, description=None):
    body = {"title": title}
    if description is not None:
        body["description"] = description
    r = await client.post(f"/api/projects/{project.id}/issues", headers=headers, json=body)
    assert r.status_code in (200, 201), r.text
    return r.json()


async def _relate(client, headers, src, dst, rtype):
    return await client.post(
        f"/api/issues/{src}/relations", headers=headers,
        json={"related_issue_id": dst, "relation_type": rtype},
    )


async def _rows(src, dst):
    return await OxydeIssueRelation.objects.filter(issue_id=src, related_issue_id=dst).all()


async def _auto_linked_pair(client, headers, project):
    """A names B in its description, so A -> B relates_to exists."""
    b = await _mk(client, headers, project, "B")
    a = await _mk(client, headers, project, "A", f"Needs {b['identifier']} first")
    rows = await _rows(a["id"], b["id"])
    assert [IssueRelationType(r.relation_type) for r in rows] == [IssueRelationType.RELATES_TO]
    return a, b, rows[0]


@pytest.mark.parametrize("rtype", ["blocks", "duplicates"])
async def test_auto_relates_to_is_upgraded(client, auth_headers, test_project, db, rtype):
    a, b, auto = await _auto_linked_pair(client, auth_headers, test_project)

    r = await _relate(client, auth_headers, a["id"], b["id"], rtype)

    assert r.status_code == 201, r.text
    assert r.json()["relation_type"] == rtype
    assert r.json()["id"] == auto.id
    rows = await _rows(a["id"], b["id"])
    assert [(row.id, IssueRelationType(row.relation_type)) for row in rows] == [
        (auto.id, IssueRelationType(rtype)),
    ]
    listed = await client.get(f"/api/issues/{a['id']}/relations", headers=auth_headers)
    assert [x["relation_type"] for x in listed.json() if x["related_issue_id"] == b["id"]] == [rtype]


async def test_upgraded_block_takes_effect_in_ready(client, auth_headers, test_project, db):
    """The point of the block: B stops being ready while A is open."""
    a, b, _ = await _auto_linked_pair(client, auth_headers, test_project)
    assert (await _relate(client, auth_headers, a["id"], b["id"], "blocks")).status_code == 201

    r = await client.get(
        f"/api/projects/{test_project.id}/issues/ready", headers=auth_headers,
        params={"include_assigned": True},
    )
    assert r.status_code == 200, r.text
    ready = {i["id"] for i in r.json()}
    assert a["id"] in ready
    assert b["id"] not in ready


async def test_relates_to_on_a_specific_pair_is_a_no_op(client, auth_headers, test_project, db):
    a = await _mk(client, auth_headers, test_project, "A")
    b = await _mk(client, auth_headers, test_project, "B")
    first = await _relate(client, auth_headers, a["id"], b["id"], "blocks")
    assert first.status_code == 201

    r = await _relate(client, auth_headers, a["id"], b["id"], "relates_to")

    assert r.status_code == 201, r.text
    assert r.json()["relation_type"] == "blocks"
    assert r.json()["id"] == first.json()["id"]


async def test_conflicting_specific_relation_is_refused(client, auth_headers, test_project, db):
    a = await _mk(client, auth_headers, test_project, "A")
    b = await _mk(client, auth_headers, test_project, "B")
    first = await _relate(client, auth_headers, a["id"], b["id"], "blocks")
    assert first.status_code == 201

    r = await _relate(client, auth_headers, a["id"], b["id"], "duplicates")

    assert r.status_code == 409, r.text
    detail = r.json()["detail"]
    assert detail["error_code"] == "relation_conflict"
    assert detail["relation_id"] == first.json()["id"]
    assert detail["existing_relation_type"] == "blocks"
    assert "'blocks'" in detail["message"]
    rows = await _rows(a["id"], b["id"])
    assert [IssueRelationType(row.relation_type) for row in rows] == [IssueRelationType.BLOCKS]


async def test_duplicates_asked_to_become_blocks_is_refused(client, auth_headers, test_project, db):
    a = await _mk(client, auth_headers, test_project, "A")
    b = await _mk(client, auth_headers, test_project, "B")
    assert (await _relate(client, auth_headers, a["id"], b["id"], "duplicates")).status_code == 201

    r = await _relate(client, auth_headers, a["id"], b["id"], "blocks")

    assert r.status_code == 409, r.text
    assert r.json()["detail"]["existing_relation_type"] == "duplicates"
    rows = await _rows(a["id"], b["id"])
    assert [IssueRelationType(row.relation_type) for row in rows] == [IssueRelationType.DUPLICATES]


async def test_relates_to_on_a_duplicates_pair_is_a_no_op(client, auth_headers, test_project, db):
    a = await _mk(client, auth_headers, test_project, "A")
    b = await _mk(client, auth_headers, test_project, "B")
    first = await _relate(client, auth_headers, a["id"], b["id"], "duplicates")

    r = await _relate(client, auth_headers, a["id"], b["id"], "relates_to")

    assert r.status_code == 201, r.text
    assert r.json()["relation_type"] == "duplicates"
    assert r.json()["id"] == first.json()["id"]


async def test_upgrade_stores_the_enum_name(client, auth_headers, test_project, db):
    """Raw-SQL readers (the ready query, the cycle walk) match the stored
    .name, so the upgrade must write that, for both specific types."""
    from oxyde import execute_raw

    for rtype in ("blocks", "duplicates"):
        a, b, auto = await _auto_linked_pair(client, auth_headers, test_project)
        assert (await _relate(client, auth_headers, a["id"], b["id"], rtype)).status_code == 201
        rows = await execute_raw("SELECT relation_type FROM issue_relations WHERE id = ?", [auto.id])
        assert rows[0]["relation_type"] == rtype.upper()


async def test_reverse_direction_block_replaces_the_auto_link(client, auth_headers, test_project, db):
    """A names B, then B blocks A: the block is a new row (the other
    direction), and the auto-link A relates_to B, now redundant, is
    removed (CHT-2015), so A's relations show only "blocked by B"."""
    a, b, auto = await _auto_linked_pair(client, auth_headers, test_project)

    r = await _relate(client, auth_headers, b["id"], a["id"], "blocks")

    assert r.status_code == 201, r.text
    assert r.json()["id"] != auto.id
    assert [IssueRelationType(x.relation_type) for x in await _rows(b["id"], a["id"])] == [
        IssueRelationType.BLOCKS,
    ]
    assert await _rows(a["id"], b["id"]) == []
    listed = await client.get(f"/api/issues/{a['id']}/relations", headers=auth_headers)
    assert listed.status_code == 200, listed.text
    assert [x["relation_type"] for x in listed.json()] == ["blocked_by"]


async def test_reverse_direction_duplicate_replaces_the_auto_link(client, auth_headers, test_project, db):
    a, b, _ = await _auto_linked_pair(client, auth_headers, test_project)

    r = await _relate(client, auth_headers, b["id"], a["id"], "duplicates")

    assert r.status_code == 201, r.text
    assert await _rows(a["id"], b["id"]) == []


async def test_upgrade_also_drops_a_reverse_relates_to(client, auth_headers, test_project, db):
    """Relates-to both ways (one auto, one by hand), then the auto one is
    upgraded to blocks: the reverse relates_to goes too."""
    a, b, auto = await _auto_linked_pair(client, auth_headers, test_project)
    # Both directions, as rows written before CHT-2015 can be.
    await OxydeIssueRelation.objects.create(
        issue_id=b["id"], related_issue_id=a["id"], relation_type=IssueRelationType.RELATES_TO,
    )

    r = await _relate(client, auth_headers, a["id"], b["id"], "blocks")

    assert r.status_code == 201, r.text
    assert r.json()["id"] == auto.id
    assert await _rows(b["id"], a["id"]) == []


async def test_relates_to_on_a_pair_related_the_other_way_is_a_no_op(client, auth_headers, test_project, db):
    """A relates_to is undirected: asked for B -> A when A -> B exists
    (any type), it returns that row and adds none, so the pair is not
    listed twice; and it deletes nothing (CHT-2015)."""
    a, b, auto = await _auto_linked_pair(client, auth_headers, test_project)

    r = await _relate(client, auth_headers, b["id"], a["id"], "relates_to")

    assert r.status_code == 201, r.text
    assert r.json()["id"] == auto.id
    assert await _rows(b["id"], a["id"]) == []
    assert [x.id for x in await _rows(a["id"], b["id"])] == [auto.id]


async def test_relates_to_after_a_reverse_block_adds_nothing(client, auth_headers, test_project, db):
    a, b, _ = await _auto_linked_pair(client, auth_headers, test_project)
    block = await _relate(client, auth_headers, b["id"], a["id"], "blocks")

    r = await _relate(client, auth_headers, a["id"], b["id"], "relates_to")

    assert r.json()["id"] == block.json()["id"]
    # Seen from A, the row it got back is B blocking it (PR #684 review).
    body = r.json()
    assert (body["issue_id"], body["related_issue_id"]) == (a["id"], b["id"])
    assert body["relation_type"] == "blocked_by" and body["direction"] == "incoming"
    assert body["related_issue_identifier"] == b["identifier"]
    listed = await client.get(f"/api/issues/{a['id']}/relations", headers=auth_headers)
    assert [x["relation_type"] for x in listed.json()] == ["blocked_by"]


async def test_upgrade_that_closes_a_cycle_is_refused(client, auth_headers, test_project, db):
    a, b, auto = await _auto_linked_pair(client, auth_headers, test_project)
    assert (await _relate(client, auth_headers, b["id"], a["id"], "blocks")).status_code == 201

    r = await _relate(client, auth_headers, a["id"], b["id"], "blocks")

    assert r.status_code == 400, r.text
    assert "blocking cycle" in r.json()["detail"].lower()
    # B blocks A removed the auto-link (CHT-2015), and the refused block
    # wrote nothing in its place.
    assert await _rows(a["id"], b["id"]) == []


async def test_a_refused_block_keeps_the_reverse_relates_to(client, auth_headers, test_project, db):
    """PR #684 review: the drop runs after the cycle check, so a refused
    block deletes nothing. A blocks C blocks B, B auto-linked from A..."""
    a, b, auto = await _auto_linked_pair(client, auth_headers, test_project)
    c = (await client.post(f"/api/projects/{test_project.id}/issues", json={"title": "C"}, headers=auth_headers)).json()
    assert (await _relate(client, auth_headers, a["id"], c["id"], "blocks")).status_code == 201
    assert (await _relate(client, auth_headers, c["id"], b["id"], "blocks")).status_code == 201

    r = await _relate(client, auth_headers, b["id"], a["id"], "blocks")

    assert r.status_code == 400, r.text
    assert [x.id for x in await _rows(a["id"], b["id"])] == [auto.id]
