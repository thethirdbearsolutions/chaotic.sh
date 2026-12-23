"""Tests for issue cross-reference auto-linking (CHT-133).

When an issue description or comment mentions another issue by identifier
(e.g., CHT-123), a 'relates_to' link should be automatically created.
"""
import pytest
import pytest_asyncio
from app.services import issue_relations
from app.services.issue_service import IssueService
from app.oxyde_models.issue import OxydeIssue
from app.oxyde_models.project import OxydeProject
from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
from app.enums import IssueRelationType, TeamRole


@pytest_asyncio.fixture
async def issue_service(db):
    """Create an IssueService instance."""
    return IssueService()


async def _next_issue_number(project):
    """Increment project issue_count in DB and return new number."""
    from oxyde import execute_raw
    await execute_raw(
        "UPDATE projects SET issue_count = issue_count + 1 WHERE id = ?",
        [project.id],
    )
    refreshed = await OxydeProject.objects.get(id=project.id)
    return refreshed.issue_count


@pytest_asyncio.fixture
async def second_issue(db, test_project, test_user):
    """Create a second test issue."""
    num = await _next_issue_number(test_project)
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-{num}",
        number=num,
        title="Second Issue",
        description="Another issue",
        creator_id=test_user.id,
    )
    return issue


@pytest_asyncio.fixture
async def third_issue(db, test_project, test_user):
    """Create a third test issue."""
    num = await _next_issue_number(test_project)
    issue = await OxydeIssue.objects.create(
        project_id=test_project.id,
        identifier=f"{test_project.key}-{num}",
        number=num,
        title="Third Issue",
        description="Yet another issue",
        creator_id=test_user.id,
    )
    return issue


class TestCreateCrossReferences:
    """Tests for issue_relations.create_cross_references()."""

    @pytest.mark.asyncio
    async def test_creates_relates_to_link(self, issue_service, test_issue, second_issue):
        """Mentioning an issue identifier creates a relates_to relation."""
        text = f"This is related to {second_issue.identifier}"
        relations = await issue_relations.create_cross_references(test_issue.id, text)

        assert len(relations) == 1
        assert relations[0].issue_id == test_issue.id
        assert relations[0].related_issue_id == second_issue.id
        assert relations[0].relation_type == IssueRelationType.RELATES_TO

    @pytest.mark.asyncio
    async def test_multiple_references(self, issue_service, test_issue, second_issue, third_issue):
        """Multiple identifiers in text create multiple relations."""
        text = f"See {second_issue.identifier} and {third_issue.identifier}"
        relations = await issue_relations.create_cross_references(test_issue.id, text)

        assert len(relations) == 2
        related_ids = {r.related_issue_id for r in relations}
        assert second_issue.id in related_ids
        assert third_issue.id in related_ids

    @pytest.mark.asyncio
    async def test_skips_self_reference(self, issue_service, test_issue):
        """Mentioning the source issue's own identifier should not create a relation."""
        text = f"Updated {test_issue.identifier} to fix the bug"
        relations = await issue_relations.create_cross_references(test_issue.id, text)

        assert len(relations) == 0

    @pytest.mark.asyncio
    async def test_skips_nonexistent_identifier(self, issue_service, test_issue):
        """Mentioning a non-existent identifier should not create a relation."""
        text = "See FAKE-999 for details"
        relations = await issue_relations.create_cross_references(test_issue.id, text)

        assert len(relations) == 0

    @pytest.mark.asyncio
    async def test_skips_duplicate_relation(self, issue_service, test_issue, second_issue):
        """Should not create a duplicate relation if one already exists."""
        text = f"Related to {second_issue.identifier}"
        relations1 = await issue_relations.create_cross_references(test_issue.id, text)
        assert len(relations1) == 1

        # Same reference again should be skipped
        relations2 = await issue_relations.create_cross_references(test_issue.id, text)
        assert len(relations2) == 0

    @pytest.mark.asyncio
    async def test_skips_reverse_duplicate(self, issue_service, test_issue, second_issue):
        """Should not create A->B if B->A already exists."""
        # Create B -> A first
        text1 = f"Related to {test_issue.identifier}"
        await issue_relations.create_cross_references(second_issue.id, text1)

        # Now A -> B should be skipped
        text2 = f"Related to {second_issue.identifier}"
        relations = await issue_relations.create_cross_references(test_issue.id, text2)
        assert len(relations) == 0

    @pytest.mark.asyncio
    async def test_case_insensitive(self, issue_service, test_issue, second_issue):
        """Lowercase identifiers should still match."""
        text = f"see {second_issue.identifier.lower()} for context"
        relations = await issue_relations.create_cross_references(test_issue.id, text)

        assert len(relations) == 1

    @pytest.mark.asyncio
    async def test_empty_text(self, issue_service, test_issue):
        """Empty or None text should return empty list."""
        assert await issue_relations.create_cross_references(test_issue.id, "") == []
        assert await issue_relations.create_cross_references(test_issue.id, None) == []

    @pytest.mark.asyncio
    async def test_no_identifiers_in_text(self, issue_service, test_issue):
        """Text without identifiers should return empty list."""
        text = "Just a plain comment with no references"
        relations = await issue_relations.create_cross_references(test_issue.id, text)
        assert len(relations) == 0

    @pytest.mark.asyncio
    async def test_duplicate_mentions_only_creates_one(self, issue_service, test_issue, second_issue):
        """Same identifier mentioned twice should only create one relation."""
        text = f"{second_issue.identifier} is mentioned again: {second_issue.identifier}"
        relations = await issue_relations.create_cross_references(test_issue.id, text)

        assert len(relations) == 1

    @pytest.mark.asyncio
    async def test_skips_cross_team_reference(self, db, issue_service, test_issue, test_user):
        """Mentioning an issue from another team should not create a relation."""
        # Create a second team and project
        other_team = await OxydeTeam.objects.create(name="Other Team", key="OTHER", description="Another team")

        other_member = await OxydeTeamMember.objects.create(team_id=other_team.id, user_id=test_user.id, role=TeamRole.OWNER)

        other_project = await OxydeProject.objects.create(
            team_id=other_team.id,
            name="Secret Project",
            key="SEC",
            description="A secret project",
            color="#ff0000",
        )

        other_project.issue_count = 1
        other_issue = await OxydeIssue.objects.create(
            project_id=other_project.id,
            identifier="SEC-1",
            number=1,
            title="Secret Issue",
            description="Top secret",
            creator_id=test_user.id,
        )

        # Reference the other team's issue — should be silently ignored
        text = f"See {other_issue.identifier} for details"
        relations = await issue_relations.create_cross_references(test_issue.id, text)

        assert len(relations) == 0


class TestCrossReferencesViaApi:
    """Integration tests for cross-references via API endpoints."""

    @pytest.mark.asyncio
    async def test_comment_creates_cross_reference(self, client, auth_headers, test_issue, second_issue):
        """Creating a comment with an issue reference should auto-link."""
        response = await client.post(
            f"/api/issues/{test_issue.id}/comments",
            json={"content": f"This is related to {second_issue.identifier}"},
            headers=auth_headers,
        )
        assert response.status_code == 201

        # Check that the relation was created
        rel_response = await client.get(
            f"/api/issues/{test_issue.id}/relations",
            headers=auth_headers,
        )
        assert rel_response.status_code == 200
        relations = rel_response.json()
        assert len(relations) == 1
        assert relations[0]["related_issue_identifier"] == second_issue.identifier
        assert relations[0]["relation_type"] == "relates_to"

    @pytest.mark.asyncio
    async def test_issue_create_with_description_reference(self, client, auth_headers, test_project, second_issue):
        """Creating an issue with a reference in the description should auto-link."""
        response = await client.post(
            f"/api/projects/{test_project.id}/issues",
            json={
                "title": "New Issue",
                "description": f"Follow-up to {second_issue.identifier}",
            },
            headers=auth_headers,
        )
        assert response.status_code == 201
        new_issue_id = response.json()["id"]

        # Check that the relation was created
        rel_response = await client.get(
            f"/api/issues/{new_issue_id}/relations",
            headers=auth_headers,
        )
        assert rel_response.status_code == 200
        relations = rel_response.json()
        assert len(relations) == 1
        assert relations[0]["related_issue_identifier"] == second_issue.identifier

    @pytest.mark.asyncio
    async def test_issue_update_description_creates_reference(self, client, auth_headers, test_issue, second_issue):
        """Updating an issue description with a reference should auto-link."""
        response = await client.patch(
            f"/api/issues/{test_issue.id}",
            json={"description": f"Now references {second_issue.identifier}"},
            headers=auth_headers,
        )
        assert response.status_code == 200

        # Check that the relation was created
        rel_response = await client.get(
            f"/api/issues/{test_issue.id}/relations",
            headers=auth_headers,
        )
        assert rel_response.status_code == 200
        relations = rel_response.json()
        assert len(relations) == 1
        assert relations[0]["related_issue_identifier"] == second_issue.identifier


class TestCrossReferenceCodeSpans:
    """CHT-801: identifiers inside code spans must NOT be auto-linked."""

    async def test_skips_reference_in_fenced_code(self, issue_service, test_issue, second_issue):
        text = f"example:\n```\n{second_issue.identifier}\n```"
        relations = await issue_relations.create_cross_references(test_issue.id, text)
        assert relations == []

    async def test_skips_reference_in_inline_code(self, issue_service, test_issue, second_issue):
        text = f"run `{second_issue.identifier}` to see it"
        relations = await issue_relations.create_cross_references(test_issue.id, text)
        assert relations == []

    async def test_links_only_references_outside_code(
        self, issue_service, test_issue, second_issue, third_issue
    ):
        # second_issue in prose -> linked; third_issue in inline code -> skipped
        text = f"related to {second_issue.identifier} but not `{third_issue.identifier}`"
        relations = await issue_relations.create_cross_references(test_issue.id, text)
        linked = {r.related_issue_id for r in relations}
        assert second_issue.id in linked
        assert third_issue.id not in linked

    async def test_stripping_does_not_weld_digits_into_a_wrong_identifier(
        self, issue_service, test_issue, second_issue
    ):
        # CHT-801 review: a stripped span between digits must not weld them.
        # "CHT-`x`2" must NOT collapse to second_issue's identifier and link
        # it. Spans are replaced with a space, so the fragments stay apart.
        key, num = second_issue.identifier.rsplit("-", 1)
        welded = f"{key}-`x`{num}"  # delete-stripping would have made second_issue.identifier
        relations = await issue_relations.create_cross_references(test_issue.id, welded)
        assert second_issue.id not in {r.related_issue_id for r in relations}


@pytest.mark.asyncio
class TestCommentUpdateCrossReferences:
    """CHT-803: editing a comment re-runs cross-referencing (consistent with
    comment creation and description updates)."""

    async def _relation_exists(self, src_id, dst_id):
        from app.oxyde_models.issue import OxydeIssueRelation
        return await OxydeIssueRelation.objects.filter(
            issue_id=src_id, related_issue_id=dst_id,
        ).first() is not None

    async def test_editing_comment_creates_cross_reference(
        self, client, auth_headers, test_issue, second_issue
    ):
        # Comment with no reference -> no relation yet.
        r = await client.post(
            f"/api/issues/{test_issue.id}/comments",
            headers=auth_headers, json={"content": "no reference yet"},
        )
        assert r.status_code in (200, 201), r.text
        cid = r.json()["id"]
        assert not await self._relation_exists(test_issue.id, second_issue.id)

        # Edit it to add a reference -> relation should now exist.
        r2 = await client.patch(
            f"/api/issues/{test_issue.id}/comments/{cid}",
            headers=auth_headers, json={"content": f"actually see {second_issue.identifier}"},
        )
        assert r2.status_code == 200, r2.text
        assert await self._relation_exists(test_issue.id, second_issue.id)

    async def test_editing_comment_skips_code_span_reference(
        self, client, auth_headers, test_issue, second_issue
    ):
        # CHT-801 through the edit path: a reference inside inline code isn't linked.
        r = await client.post(
            f"/api/issues/{test_issue.id}/comments",
            headers=auth_headers, json={"content": "start"},
        )
        cid = r.json()["id"]
        r2 = await client.patch(
            f"/api/issues/{test_issue.id}/comments/{cid}",
            headers=auth_headers, json={"content": f"code: `{second_issue.identifier}`"},
        )
        assert r2.status_code == 200, r2.text
        assert not await self._relation_exists(test_issue.id, second_issue.id)
