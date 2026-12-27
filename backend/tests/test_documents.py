"""Tests for document API endpoints."""
import pytest
import pytest_asyncio
from app.oxyde_models.document import OxydeDocument, OxydeDocumentComment
from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
from app.oxyde_models.user import OxydeUser
from app.enums import TeamRole
from app.utils.security import get_password_hash, create_access_token


@pytest.mark.asyncio
class TestDocumentCRUD:
    """Tests for document CRUD operations."""

    async def test_create_document(self, client, auth_headers, test_team):
        """Test creating a document."""
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers,
            json={
                "title": "Test Document",
                "content": "Test content",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["title"] == "Test Document"
        assert data["content"] == "Test content"
        assert data["team_id"] == test_team.id

    async def test_create_document_not_member(self, client, auth_headers2, test_team):
        """Test creating document when not a team member."""
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers2,
            json={"title": "Unauthorized", "content": "Test"},
        )
        assert response.status_code == 403

    async def test_create_document_with_project(self, client, auth_headers, test_team, test_project):
        """Test creating document with project association."""
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers,
            json={
                "title": "Project Doc",
                "content": "Content",
                "project_id": test_project.id,
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["project_id"] == test_project.id

    async def test_create_document_with_sprint(self, client, auth_headers, test_team, test_project, test_sprint):
        """Test creating document with sprint association."""
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers,
            json={
                "title": "Sprint Doc",
                "content": "Content",
                "project_id": test_project.id,
                "sprint_id": test_sprint.id,
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["sprint_id"] == test_sprint.id

    async def test_create_document_with_invalid_sprint(self, client, auth_headers, test_team):
        """Test creating document with non-existent sprint."""
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers,
            json={
                "title": "Doc",
                "content": "Content",
                "sprint_id": "00000000-0000-0000-0000-000000000009",
            },
        )
        assert response.status_code == 400
        assert "Sprint not found" in response.json()["detail"]

    async def test_create_document_minimal(self, client, auth_headers, test_team):
        """Test creating document with only required fields."""
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers,
            json={
                "title": "Minimal Doc",
                "content": "Just content",
            },
        )
        assert response.status_code == 201
        data = response.json()
        assert data["title"] == "Minimal Doc"
        assert data["content"] == "Just content"
        assert data["project_id"] is None
        assert data["sprint_id"] is None

    async def test_create_document_sprint_wrong_project(
        self, client, auth_headers, test_team, test_project, test_sprint, db
    ):
        """Test creating document with sprint from different project."""
        from app.oxyde_models.project import OxydeProject

        # Create a second project
        project2 = await OxydeProject.objects.create(team_id=test_team.id, name="Other Project", key="OTH")

        # test_sprint belongs to test_project, but we specify project2
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers,
            json={
                "title": "Sprint Doc",
                "content": "Content",
                "project_id": project2.id,
                "sprint_id": test_sprint.id,  # This sprint belongs to test_project
            },
        )
        assert response.status_code == 400
        assert "Sprint must belong to the document's project" in response.json()["detail"]

    async def test_list_documents(self, client, auth_headers, test_team, db, test_user):
        """Test listing documents."""
        doc1 = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Doc 1", content="Content 1")
        doc2 = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Doc 2", content="Content 2")

        response = await client.get(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 2
        # Verify both documents we created are in the response
        titles = [d["title"] for d in data]
        assert "Doc 1" in titles
        assert "Doc 2" in titles

    async def test_list_documents_not_member(self, client, auth_headers2, test_team):
        """Test listing documents when not a team member."""
        response = await client.get(
            f"/api/teams/{test_team.id}/documents",
            headers=auth_headers2,
        )
        assert response.status_code == 403

    async def test_list_documents_by_project(self, client, auth_headers, test_team, test_project, db, test_user):
        """Test listing documents filtered by project."""
        doc = await OxydeDocument.objects.create(
            team_id=test_team.id,
            author_id=test_user.id,
            project_id=test_project.id,
            title="Project Doc",
            content="Content",
        )

        response = await client.get(
            f"/api/teams/{test_team.id}/documents?project_id={test_project.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        # Verify our document is in results and has correct project
        assert any(d["title"] == "Project Doc" and d["project_id"] == test_project.id for d in data)

    async def test_list_documents_by_sprint(self, client, auth_headers, test_team, test_project, test_sprint, db, test_user):
        """Test listing documents filtered by sprint."""
        doc = await OxydeDocument.objects.create(
            team_id=test_team.id,
            author_id=test_user.id,
            project_id=test_project.id,
            sprint_id=test_sprint.id,
            title="Sprint Doc",
            content="Content",
        )

        response = await client.get(
            f"/api/teams/{test_team.id}/documents?sprint_id={test_sprint.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        # Verify our document is in results and has correct sprint
        assert any(d["title"] == "Sprint Doc" and d["sprint_id"] == test_sprint.id for d in data)

    async def test_list_documents_sprint_not_found(self, client, auth_headers, test_team):
        """Test listing documents with non-existent sprint."""
        response = await client.get(
            f"/api/teams/{test_team.id}/documents?sprint_id=00000000-0000-0000-0000-000000000009",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Sprint not found" in response.json()["detail"]

    async def test_search_takes_the_words_in_any_order(self, client, auth_headers, test_team):
        for title in ("Release plan for the spring", "Release notes", "A plan"):
            made = await client.post(f"/api/teams/{test_team.id}/documents", headers=auth_headers, json={"title": title})
            assert made.status_code == 201
        for search, found in (("spring release", ["Release plan for the spring"]), ("plan  RELEASE", ["Release plan for the spring"]), ("release autumn", []), ("  ", ["A plan", "Release notes", "Release plan for the spring"])):
            response = await client.get(f"/api/teams/{test_team.id}/documents", params={"search": search}, headers=auth_headers)
            assert sorted(d["title"] for d in response.json()) == found, search

    async def test_a_search_longer_than_any_title_finds_nothing(self, client, auth_headers, test_team):
        await client.post(f"/api/teams/{test_team.id}/documents", headers=auth_headers, json={"title": "Release plan"})
        for search, found in ((" ".join(f"w{n}" for n in range(1200)), 0), ("release " * 1200, 1)):
            response = await client.get(f"/api/teams/{test_team.id}/documents", params={"search": search}, headers=auth_headers)
            assert (response.status_code, len(response.json())) == (200, found)

    async def test_list_documents_search(self, client, auth_headers, test_team, db, test_user):
        """Test searching documents."""
        doc = await OxydeDocument.objects.create(
            team_id=test_team.id,
            author_id=test_user.id,
            title="Unique Search Term Document",
            content="Content",
        )

        response = await client.get(
            f"/api/teams/{test_team.id}/documents?search=Unique%20Search%20Term",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        # Verify the specific document we created is found
        assert any(d["title"] == "Unique Search Term Document" for d in data)

    async def test_get_document(self, client, auth_headers, test_document):
        """Test getting document by ID."""
        response = await client.get(
            f"/api/documents/{test_document.id}",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == test_document.id
        assert data["title"] == test_document.title

    async def test_get_document_not_found(self, client, auth_headers):
        """Test getting non-existent document."""
        response = await client.get(
            "/api/documents/00000000-0000-0000-0000-000000000004",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_get_document_not_member(self, client, auth_headers2, test_document):
        """Test getting document when not a team member."""
        response = await client.get(
            f"/api/documents/{test_document.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_update_document(self, client, auth_headers, test_document):
        """Test updating a document."""
        response = await client.patch(
            f"/api/documents/{test_document.id}",
            headers=auth_headers,
            json={"title": "Updated Title", "content": "Updated content"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["title"] == "Updated Title"
        assert data["content"] == "Updated content"

    async def test_update_document_not_found(self, client, auth_headers):
        """Test updating non-existent document."""
        response = await client.patch(
            "/api/documents/00000000-0000-0000-0000-000000000004",
            headers=auth_headers,
            json={"title": "Updated"},
        )
        assert response.status_code == 404

    async def test_update_document_not_member(self, client, auth_headers2, test_document):
        """Test updating document when not a team member."""
        response = await client.patch(
            f"/api/documents/{test_document.id}",
            headers=auth_headers2,
            json={"title": "Unauthorized Update"},
        )
        assert response.status_code == 404

    async def test_update_document_add_sprint(self, client, auth_headers, test_document, test_project, test_sprint):
        """Test adding sprint to document."""
        await client.patch(
            f"/api/documents/{test_document.id}",
            headers=auth_headers,
            json={"project_id": test_project.id},
        )
        response = await client.patch(
            f"/api/documents/{test_document.id}",
            headers=auth_headers,
            json={"sprint_id": test_sprint.id},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["sprint_id"] == test_sprint.id

    async def test_update_document_invalid_sprint(self, client, auth_headers, test_document, test_project):
        """Test updating document with non-existent sprint."""
        await client.patch(
            f"/api/documents/{test_document.id}",
            headers=auth_headers,
            json={"project_id": test_project.id},
        )
        response = await client.patch(
            f"/api/documents/{test_document.id}",
            headers=auth_headers,
            json={"sprint_id": "00000000-0000-0000-0000-000000000009"},
        )
        assert response.status_code == 400
        assert "Sprint not found" in response.json()["detail"]

    async def test_delete_document(self, client, auth_headers, test_team, db, test_user):
        """Test deleting a document."""
        doc = await OxydeDocument.objects.create(team_id=test_team.id, author_id=test_user.id, title="Delete Me", content="Content")

        response = await client.delete(
            f"/api/documents/{doc.id}",
            headers=auth_headers,
        )
        assert response.status_code == 204

    async def test_delete_document_not_found(self, client, auth_headers):
        """Test deleting non-existent document."""
        response = await client.delete(
            "/api/documents/00000000-0000-0000-0000-000000000004",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_delete_document_not_author(self, client, auth_headers2, test_document, db, test_user2, test_team):
        """Test deleting document when not the author (and not admin)."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        response = await client.delete(
            f"/api/documents/{test_document.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 403
        assert "Only author or admin" in response.json()["detail"]


@pytest.mark.asyncio
class TestDocumentIssueLinks:
    """Tests for document-issue linking."""

    async def test_get_document_issues_empty(self, client, auth_headers, test_document):
        """Test getting issues for document with no links."""
        response = await client.get(
            f"/api/documents/{test_document.id}/issues",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data == []

    async def test_get_document_issues_not_found(self, client, auth_headers):
        """Test getting issues for non-existent document."""
        response = await client.get(
            "/api/documents/00000000-0000-0000-0000-000000000004/issues",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_get_document_issues_not_member(self, client, auth_headers2, test_document):
        """Test getting issues when not a team member."""
        response = await client.get(
            f"/api/documents/{test_document.id}/issues",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_link_document_to_issue(self, client, auth_headers, test_document, test_issue):
        """Test linking document to issue."""
        await client.patch(
            f"/api/documents/{test_document.id}",
            headers=auth_headers,
            json={"project_id": test_issue.project_id},
        )
        response = await client.post(
            f"/api/documents/{test_document.id}/issues/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 201
        assert "linked" in response.json()["message"].lower()

    async def test_link_document_not_found(self, client, auth_headers, test_issue):
        """Test linking non-existent document."""
        response = await client.post(
            f"/api/documents/00000000-0000-0000-0000-000000000004/issues/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Document not found" in response.json()["detail"]

    async def test_link_issue_not_found(self, client, auth_headers, test_document):
        """Test linking to non-existent issue."""
        response = await client.post(
            f"/api/documents/{test_document.id}/issues/00000000-0000-0000-0000-000000000003",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Issue not found" in response.json()["detail"]

    async def test_link_document_not_member(self, client, auth_headers2, test_document, test_issue):
        """Test linking when not a team member."""
        response = await client.post(
            f"/api/documents/{test_document.id}/issues/{test_issue.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_unlink_document_from_issue(self, client, auth_headers, test_document, test_issue):
        """Test unlinking document from issue."""
        await client.patch(
            f"/api/documents/{test_document.id}",
            headers=auth_headers,
            json={"project_id": test_issue.project_id},
        )
        await client.post(
            f"/api/documents/{test_document.id}/issues/{test_issue.id}",
            headers=auth_headers,
        )
        response = await client.delete(
            f"/api/documents/{test_document.id}/issues/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 204

    async def test_unlink_document_not_found(self, client, auth_headers, test_issue):
        """Test unlinking non-existent document."""
        response = await client.delete(
            f"/api/documents/00000000-0000-0000-0000-000000000004/issues/{test_issue.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_unlink_issue_not_found(self, client, auth_headers, test_document):
        """Test unlinking from non-existent issue."""
        response = await client.delete(
            f"/api/documents/{test_document.id}/issues/00000000-0000-0000-0000-000000000003",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_link_document_to_issue_cross_team(
        self, client, auth_headers, test_team, test_user, test_document, db
    ):
        """Test that linking document to issue from different team is forbidden."""
        from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
        from app.enums import TeamRole
        from app.oxyde_models.project import OxydeProject
        from app.oxyde_models.issue import OxydeIssue

        # Create a second team
        team2 = await OxydeTeam.objects.create(name="Other Team", key="OTH")

        # Add test_user as member of team2
        member = await OxydeTeamMember.objects.create(team_id=team2.id, user_id=test_user.id, role=TeamRole.ADMIN)

        # Create project and issue in team2
        project2 = await OxydeProject.objects.create(team_id=team2.id, name="Other Project", key="OTH2")

        issue2 = await OxydeIssue.objects.create(
            project_id=project2.id,
            creator_id=test_user.id,
            number=1,
            identifier="OTH2-1",
            title="Other Issue",
        )

        # Try to link test_document (from test_team) to issue2 (from team2)
        response = await client.post(
            f"/api/documents/{test_document.id}/issues/{issue2.id}",
            headers=auth_headers,
        )
        assert response.status_code == 403
        assert "same team" in response.json()["detail"]


@pytest.mark.asyncio
class TestDocumentLabels:
    """Tests for document labels."""

    async def test_get_document_labels_empty(self, client, auth_headers, test_document):
        """Test getting labels for document with no labels."""
        response = await client.get(
            f"/api/documents/{test_document.id}/labels",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert data == []

    async def test_get_document_labels_not_found(self, client, auth_headers):
        """Test getting labels for non-existent document."""
        response = await client.get(
            "/api/documents/00000000-0000-0000-0000-000000000004/labels",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_get_document_labels_not_member(self, client, auth_headers2, test_document):
        """Test getting labels when not a team member."""
        response = await client.get(
            f"/api/documents/{test_document.id}/labels",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_add_label_to_document(self, client, auth_headers, test_document, test_label):
        """Test adding a label to a document."""
        response = await client.post(
            f"/api/documents/{test_document.id}/labels/{test_label.id}",
            headers=auth_headers,
        )
        assert response.status_code == 201
        assert "added" in response.json()["message"].lower()

    async def test_add_label_document_not_found(self, client, auth_headers, test_label):
        """Test adding label to non-existent document."""
        response = await client.post(
            f"/api/documents/00000000-0000-0000-0000-000000000004/labels/{test_label.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Document not found" in response.json()["detail"]

    async def test_add_label_not_found(self, client, auth_headers, test_document):
        """Test adding non-existent label to document."""
        response = await client.post(
            f"/api/documents/{test_document.id}/labels/00000000-0000-0000-0000-000000000006",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Label not found" in response.json()["detail"]

    async def test_add_label_not_member(self, client, auth_headers2, test_document, test_label):
        """Test adding label when not a team member."""
        response = await client.post(
            f"/api/documents/{test_document.id}/labels/{test_label.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_add_label_cross_team(
        self, client, auth_headers, test_document, db, test_user
    ):
        """Test adding label from different team."""
        from app.oxyde_models.team import OxydeTeam, OxydeTeamMember
        from app.enums import TeamRole
        from app.oxyde_models.label import OxydeLabel

        # Create a second team
        team2 = await OxydeTeam.objects.create(name="Other Team", key="OTH")

        # Add test_user as member of team2
        member = await OxydeTeamMember.objects.create(team_id=team2.id, user_id=test_user.id, role=TeamRole.ADMIN)

        # Create label in team2
        label2 = await OxydeLabel.objects.create(team_id=team2.id, name="Other Label")

        # Try to add label2 (from team2) to test_document (from test_team)
        response = await client.post(
            f"/api/documents/{test_document.id}/labels/{label2.id}",
            headers=auth_headers,
        )
        assert response.status_code == 400
        assert "same team" in response.json()["detail"]

    async def test_remove_label_from_document(self, client, auth_headers, test_document, test_label):
        """Test removing a label from a document."""
        # First add the label
        await client.post(
            f"/api/documents/{test_document.id}/labels/{test_label.id}",
            headers=auth_headers,
        )
        # Then remove it
        response = await client.delete(
            f"/api/documents/{test_document.id}/labels/{test_label.id}",
            headers=auth_headers,
        )
        assert response.status_code == 204

    async def test_remove_label_document_not_found(self, client, auth_headers, test_label):
        """Test removing label from non-existent document."""
        response = await client.delete(
            f"/api/documents/00000000-0000-0000-0000-000000000004/labels/{test_label.id}",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_remove_label_not_member(self, client, auth_headers2, test_document, test_label):
        """Test removing label when not a team member."""
        response = await client.delete(
            f"/api/documents/{test_document.id}/labels/{test_label.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 404


@pytest.mark.asyncio
class TestDocumentComments:
    """Tests for document comments."""

    async def test_create_comment(self, client, auth_headers, test_document):
        """Test creating a comment on a document."""
        response = await client.post(
            f"/api/documents/{test_document.id}/comments",
            headers=auth_headers,
            json={"content": "This is a comment"},
        )
        assert response.status_code == 201
        data = response.json()
        assert data["content"] == "This is a comment"
        assert data["document_id"] == test_document.id

    async def test_create_comment_document_not_found(self, client, auth_headers):
        """Test creating comment on non-existent document."""
        response = await client.post(
            "/api/documents/00000000-0000-0000-0000-000000000004/comments",
            headers=auth_headers,
            json={"content": "Comment"},
        )
        assert response.status_code == 404

    async def test_create_comment_not_member(self, client, auth_headers2, test_document):
        """Test creating comment when not a team member."""
        response = await client.post(
            f"/api/documents/{test_document.id}/comments",
            headers=auth_headers2,
            json={"content": "Unauthorized comment"},
        )
        assert response.status_code == 404

    async def test_list_comments(self, client, auth_headers, test_document, db, test_user):
        """Test listing comments on a document."""
        comment = await OxydeDocumentComment.objects.create(
            document_id=test_document.id,
            author_id=test_user.id,
            content="Test comment",
        )

        response = await client.get(
            f"/api/documents/{test_document.id}/comments",
            headers=auth_headers,
        )
        assert response.status_code == 200
        data = response.json()
        assert len(data) >= 1
        assert any(c["content"] == "Test comment" for c in data)

    async def test_list_comments_document_not_found(self, client, auth_headers):
        """Test listing comments on non-existent document."""
        response = await client.get(
            "/api/documents/00000000-0000-0000-0000-000000000004/comments",
            headers=auth_headers,
        )
        assert response.status_code == 404

    async def test_list_comments_not_member(self, client, auth_headers2, test_document):
        """Test listing comments when not a team member."""
        response = await client.get(
            f"/api/documents/{test_document.id}/comments",
            headers=auth_headers2,
        )
        assert response.status_code == 404

    async def test_update_comment(self, client, auth_headers, test_document, db, test_user):
        """Test updating a comment."""
        comment = await OxydeDocumentComment.objects.create(
            document_id=test_document.id,
            author_id=test_user.id,
            content="Original content",
        )

        response = await client.patch(
            f"/api/documents/{test_document.id}/comments/{comment.id}",
            headers=auth_headers,
            json={"content": "Updated content"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["content"] == "Updated content"

    async def test_update_comment_document_not_found(self, client, auth_headers):
        """Test updating comment on non-existent document."""
        response = await client.patch(
            "/api/documents/00000000-0000-0000-0000-000000000004/comments/00000000-0000-0000-0000-00000000cc01",
            headers=auth_headers,
            json={"content": "Updated"},
        )
        assert response.status_code == 404
        assert "Document not found" in response.json()["detail"]

    async def test_update_comment_not_found(self, client, auth_headers, test_document):
        """Test updating non-existent comment."""
        response = await client.patch(
            f"/api/documents/{test_document.id}/comments/00000000-0000-0000-0000-00000000cc01",
            headers=auth_headers,
            json={"content": "Updated"},
        )
        assert response.status_code == 404
        assert "Comment not found" in response.json()["detail"]

    async def test_update_comment_not_author(self, client, auth_headers2, test_document, db, test_user, test_user2, test_team):
        """Test updating comment by non-author."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        comment = await OxydeDocumentComment.objects.create(
            document_id=test_document.id,
            author_id=test_user.id,
            content="Original",
        )

        response = await client.patch(
            f"/api/documents/{test_document.id}/comments/{comment.id}",
            headers=auth_headers2,
            json={"content": "Hijacked!"},
        )
        assert response.status_code == 403
        assert "Only the author" in response.json()["detail"]

    async def test_delete_comment(self, client, auth_headers, test_document, db, test_user):
        """Test deleting a comment."""
        comment = await OxydeDocumentComment.objects.create(
            document_id=test_document.id,
            author_id=test_user.id,
            content="Delete me",
        )

        response = await client.delete(
            f"/api/documents/{test_document.id}/comments/{comment.id}",
            headers=auth_headers,
        )
        assert response.status_code == 204

    async def test_delete_comment_document_not_found(self, client, auth_headers):
        """Test deleting comment on non-existent document."""
        response = await client.delete(
            "/api/documents/00000000-0000-0000-0000-000000000004/comments/00000000-0000-0000-0000-00000000cc01",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Document not found" in response.json()["detail"]

    async def test_delete_comment_not_found(self, client, auth_headers, test_document):
        """Test deleting non-existent comment."""
        response = await client.delete(
            f"/api/documents/{test_document.id}/comments/00000000-0000-0000-0000-00000000cc01",
            headers=auth_headers,
        )
        assert response.status_code == 404
        assert "Comment not found" in response.json()["detail"]

    async def test_delete_comment_not_author(self, client, auth_headers2, test_document, db, test_user, test_user2, test_team):
        """Test deleting comment by non-author."""
        from app.oxyde_models.team import OxydeTeamMember
        from app.enums import TeamRole

        member = await OxydeTeamMember.objects.create(team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER)

        comment = await OxydeDocumentComment.objects.create(
            document_id=test_document.id,
            author_id=test_user.id,
            content="Don't delete me",
        )

        response = await client.delete(
            f"/api/documents/{test_document.id}/comments/{comment.id}",
            headers=auth_headers2,
        )
        assert response.status_code == 403
        assert "Only the author" in response.json()["detail"]


# ============================================================================
# Project-linked document access control tests (CHT-857)
# Covers project_id access check branches in get, update, delete, comments, etc.
# ============================================================================


@pytest_asyncio.fixture
async def other_team_for_docs(db):
    """Team that test_user is NOT a member of."""
    team = await OxydeTeam.objects.create(name="Docs Other Team", key="DOT", description="Other team")
    return team


@pytest_asyncio.fixture
async def cross_team_user(db, other_team_for_docs):
    """User on other_team (not test_team)."""
    user = await OxydeUser.objects.create(
        email="docs-cross@example.com",
        hashed_password=get_password_hash("test"),
        name="Cross Team User",
    )
    member = await OxydeTeamMember.objects.create(
        team_id=other_team_for_docs.id, user_id=user.id, role=TeamRole.OWNER
    )
    return user


@pytest_asyncio.fixture
async def cross_team_headers(cross_team_user):
    """Auth headers for cross-team user."""
    token = create_access_token(data={"sub": cross_team_user.id})
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def project_document(db, test_team, test_project, test_user):
    """Document linked to a project (not just team-level)."""
    doc = await OxydeDocument.objects.create(
        team_id=test_team.id,
        author_id=test_user.id,
        project_id=test_project.id,
        title="Project Document",
        content="Content linked to project",
    )
    return doc


@pytest_asyncio.fixture
async def agent_user_for_docs(db, test_team, test_user):
    """Agent user scoped to test_team."""
    user = await OxydeUser.objects.create(
        email="docs-agent@example.com",
        hashed_password=get_password_hash("test"),
        name="Docs Agent",
        is_agent=True,
        parent_user_id=test_user.id,
        agent_team_id=test_team.id,
    )
    return user


@pytest_asyncio.fixture
async def agent_headers_for_docs(agent_user_for_docs):
    """Auth headers for agent user."""
    token = create_access_token(data={"sub": agent_user_for_docs.id})
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
class TestProjectDocumentAccessControl:
    """Test access control for project-linked documents (CHT-857).

    Covers the project_id branch in get/update/delete/comments endpoints.
    """

    async def test_get_project_document_cross_team_denied(
        self, client, cross_team_headers, project_document
    ):
        """GET /documents/{id} returns 404 for cross-team user on project doc."""
        response = await client.get(
            f"/api/documents/{project_document.id}",
            headers=cross_team_headers,
        )
        assert response.status_code == 404

    async def test_update_project_document_cross_team_denied(
        self, client, cross_team_headers, project_document
    ):
        """PATCH /documents/{id} returns 404 for cross-team user on project doc."""
        response = await client.patch(
            f"/api/documents/{project_document.id}",
            headers=cross_team_headers,
            json={"title": "Hacked"},
        )
        assert response.status_code == 404

    async def test_delete_project_document_cross_team_denied(
        self, client, cross_team_headers, project_document
    ):
        """DELETE /documents/{id} returns 404 for cross-team user (team membership check)."""
        response = await client.delete(
            f"/api/documents/{project_document.id}",
            headers=cross_team_headers,
        )
        assert response.status_code == 404
        assert response.json()["detail"] == "Document not found"

    async def test_get_project_document_issues_cross_team_denied(
        self, client, cross_team_headers, project_document
    ):
        """GET /documents/{id}/issues returns 404 for cross-team user."""
        response = await client.get(
            f"/api/documents/{project_document.id}/issues",
            headers=cross_team_headers,
        )
        assert response.status_code == 404

    async def test_get_project_document_labels_cross_team_denied(
        self, client, cross_team_headers, project_document
    ):
        """GET /documents/{id}/labels returns 404 for cross-team user."""
        response = await client.get(
            f"/api/documents/{project_document.id}/labels",
            headers=cross_team_headers,
        )
        assert response.status_code == 404

    async def test_get_project_document_comments_cross_team_denied(
        self, client, cross_team_headers, project_document
    ):
        """GET /documents/{id}/comments returns 404 for cross-team user."""
        response = await client.get(
            f"/api/documents/{project_document.id}/comments",
            headers=cross_team_headers,
        )
        assert response.status_code == 404

    async def test_create_comment_on_project_document_cross_team_denied(
        self, client, cross_team_headers, project_document
    ):
        """POST /documents/{id}/comments returns 404 for cross-team user."""
        response = await client.post(
            f"/api/documents/{project_document.id}/comments",
            headers=cross_team_headers,
            json={"content": "Unauthorized comment"},
        )
        assert response.status_code == 404

    async def test_delete_comment_on_project_document_cross_team_denied(
        self, client, auth_headers, cross_team_headers, project_document, db, test_user
    ):
        """DELETE /documents/{id}/comments/{id} returns 404 for cross-team user."""
        # Create a comment first
        comment = await OxydeDocumentComment.objects.create(
            document_id=project_document.id,
            author_id=test_user.id,
            content="Test comment",
        )

        response = await client.delete(
            f"/api/documents/{project_document.id}/comments/{comment.id}",
            headers=cross_team_headers,
        )
        assert response.status_code == 404

    async def test_agent_must_include_icon(
        self, client, agent_headers_for_docs, test_team
    ):
        """POST /documents by agent without icon returns 400."""
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=agent_headers_for_docs,
            json={"title": "Agent Doc", "content": "No icon"},
        )
        assert response.status_code == 400
        assert "emoji icon" in response.json()["detail"]

    async def test_agent_with_icon_succeeds(
        self, client, agent_headers_for_docs, test_team
    ):
        """POST /documents by agent with icon succeeds."""
        response = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=agent_headers_for_docs,
            json={"title": "Agent Doc", "content": "With icon", "icon": "📝"},
        )
        assert response.status_code == 201

    async def test_list_documents_project_filter_cross_team_denied(
        self, client, cross_team_headers, test_team, test_project
    ):
        """GET /documents?project_id= returns 403 for cross-team user."""
        response = await client.get(
            f"/api/teams/{test_team.id}/documents?project_id={test_project.id}",
            headers=cross_team_headers,
        )
        assert response.status_code == 403


# --- Service-level coverage tests (CHT-924) ---

@pytest.mark.asyncio
async def test_document_service_link_issue_not_found(db):
    """link_issue raises ValueError when document or issue doesn't exist (covers L218)."""
    from app.services.document_service import DocumentService

    service = DocumentService()
    with pytest.raises(ValueError, match="Document or issue not found"):
        await service.link_issue("00000000-0000-0000-0000-000000000004", "00000000-0000-0000-0000-000000000003")


@pytest.mark.asyncio
async def test_document_service_link_issue_idempotent(db, test_document, test_issue):
    """link_issue is idempotent — linking twice doesn't raise (covers L231)."""
    from app.services.document_service import DocumentService

    # Ensure doc has a project (same team as issue)
    test_document.project_id = test_issue.project_id
    await test_document.save(update_fields={"project_id"})

    service = DocumentService()
    await service.link_issue(test_document.id, test_issue.id)
    # Link again — should be a no-op, not an error
    await service.link_issue(test_document.id, test_issue.id)


@pytest.mark.asyncio
async def test_document_service_add_label_idempotent(db, test_document):
    """add_label is idempotent — adding twice doesn't raise (covers L280)."""
    from app.services.document_service import DocumentService
    from app.oxyde_models.label import OxydeLabel

    # Create a label
    label = await OxydeLabel.objects.create(name="test-label", team_id=test_document.team_id)

    service = DocumentService()
    await service.add_label(test_document.id, label.id)
    # Add again — should be a no-op
    await service.add_label(test_document.id, label.id)


@pytest.mark.asyncio
class TestDocumentRevisions:
    """Tests for document revision history (CHT-1243)."""

    async def _create(self, client, auth_headers, team_id, **body):
        resp = await client.post(
            f"/api/teams/{team_id}/documents",
            headers=auth_headers,
            json=body,
        )
        assert resp.status_code == 201
        return resp.json()["id"]

    async def test_create_writes_initial_revision(self, client, auth_headers, test_team):
        """Creating a document via the API writes a v1 revision."""
        doc_id = await self._create(
            client, auth_headers, test_team.id,
            title="Versioned Doc", content="Initial body",
        )

        list_resp = await client.get(
            f"/api/documents/{doc_id}/revisions", headers=auth_headers,
        )
        assert list_resp.status_code == 200
        revs = list_resp.json()
        assert len(revs) == 1
        assert revs[0]["version"] == 1
        assert revs[0]["title"] == "Versioned Doc"

    async def test_update_content_appends_revision(self, client, auth_headers, test_team):
        """Each content edit appends a new revision row."""
        doc_id = await self._create(
            client, auth_headers, test_team.id,
            title="Evolving", content="v1 body",
        )

        await client.patch(
            f"/api/documents/{doc_id}",
            headers=auth_headers,
            json={"content": "v2 body"},
        )
        await client.patch(
            f"/api/documents/{doc_id}",
            headers=auth_headers,
            json={"content": "v3 body"},
        )

        revs = (await client.get(
            f"/api/documents/{doc_id}/revisions", headers=auth_headers,
        )).json()
        assert [r["version"] for r in revs] == [3, 2, 1]

        v1 = (await client.get(
            f"/api/documents/{doc_id}/revisions/1", headers=auth_headers,
        )).json()
        v3 = (await client.get(
            f"/api/documents/{doc_id}/revisions/3", headers=auth_headers,
        )).json()
        assert v1["content"] == "v1 body"
        assert v3["content"] == "v3 body"

    async def test_update_unchanged_body_no_new_revision(self, client, auth_headers, test_team):
        """Patches that don't touch title/content don't bump the version."""
        doc_id = await self._create(
            client, auth_headers, test_team.id,
            title="Stable", content="Body", icon="📘",
        )

        await client.patch(
            f"/api/documents/{doc_id}",
            headers=auth_headers,
            json={"icon": "📕"},
        )
        # Re-PATCHing the same content shouldn't snapshot either.
        await client.patch(
            f"/api/documents/{doc_id}",
            headers=auth_headers,
            json={"content": "Body"},
        )

        revs = (await client.get(
            f"/api/documents/{doc_id}/revisions", headers=auth_headers,
        )).json()
        assert len(revs) == 1
        assert revs[0]["version"] == 1

    async def test_title_change_alone_bumps_revision(self, client, auth_headers, test_team):
        """Title-only edits get snapshotted (we capture title too)."""
        doc_id = await self._create(
            client, auth_headers, test_team.id,
            title="Old", content="Body",
        )

        await client.patch(
            f"/api/documents/{doc_id}",
            headers=auth_headers,
            json={"title": "New"},
        )
        revs = (await client.get(
            f"/api/documents/{doc_id}/revisions", headers=auth_headers,
        )).json()
        assert [r["title"] for r in revs] == ["New", "Old"]

    async def test_get_revision_not_found(self, client, auth_headers, test_team):
        """Requesting a non-existent version returns 404."""
        doc_id = await self._create(
            client, auth_headers, test_team.id, title="x", content="y",
        )

        resp = await client.get(
            f"/api/documents/{doc_id}/revisions/99", headers=auth_headers,
        )
        assert resp.status_code == 404

    async def test_revision_access_requires_team_membership(
        self, client, auth_headers2, test_team, auth_headers,
    ):
        """A non-team-member can't read a doc's revisions."""
        doc_id = await self._create(
            client, auth_headers, test_team.id,
            title="Private", content="Secret",
        )

        resp = await client.get(
            f"/api/documents/{doc_id}/revisions", headers=auth_headers2,
        )
        assert resp.status_code == 404

    async def test_revisions_cascade_on_document_delete(
        self, client, auth_headers, test_team, db,
    ):
        """Deleting a document removes its revision rows."""
        from app.oxyde_models.document import OxydeDocumentRevision

        doc_id = await self._create(
            client, auth_headers, test_team.id, title="Doomed", content="v1",
        )
        await client.patch(
            f"/api/documents/{doc_id}",
            headers=auth_headers,
            json={"content": "v2"},
        )
        assert await OxydeDocumentRevision.objects.filter(
            document_id=doc_id
        ).count() == 2

        delete_resp = await client.delete(
            f"/api/documents/{doc_id}", headers=auth_headers,
        )
        assert delete_resp.status_code == 204
        assert await OxydeDocumentRevision.objects.filter(
            document_id=doc_id
        ).count() == 0

    async def test_revision_records_editor_attribution(
        self, client, auth_headers, auth_headers2, test_team, test_user, test_user2, db,
    ):
        """The revision's author_id is the user who made the edit, not the doc author."""
        # Make test_user2 a team member so they can edit.
        await OxydeTeamMember.objects.create(
            team_id=test_team.id, user_id=test_user2.id, role=TeamRole.MEMBER,
        )

        doc_id = await self._create(
            client, auth_headers, test_team.id, title="Shared", content="by user1",
        )

        # user2 edits.
        await client.patch(
            f"/api/documents/{doc_id}",
            headers=auth_headers2,
            json={"content": "by user2"},
        )
        revs = (await client.get(
            f"/api/documents/{doc_id}/revisions", headers=auth_headers,
        )).json()
        by_version = {r["version"]: r for r in revs}
        assert by_version[1]["author_id"] == test_user.id
        assert by_version[2]["author_id"] == test_user2.id

    async def test_revision_with_deleted_author_returns_null_name(
        self, client, auth_headers, test_team, db,
    ):
        """If the author was deleted, author_name is None (not 500)."""
        from app.oxyde_models.document import OxydeDocumentRevision

        doc_id = await self._create(
            client, auth_headers, test_team.id, title="T", content="C",
        )

        # Null out the revision's author (simulates ON DELETE SET NULL).
        await OxydeDocumentRevision.objects.filter(
            document_id=doc_id
        ).update(author_id=None)

        resp = await client.get(
            f"/api/documents/{doc_id}/revisions", headers=auth_headers,
        )
        assert resp.status_code == 200
        assert resp.json()[0]["author_name"] is None

    async def test_revisions_limit_capped(
        self, client, auth_headers, test_team,
    ):
        """A wildly-large limit gets clamped, not blindly issued to the DB."""
        doc_id = await self._create(
            client, auth_headers, test_team.id, title="T", content="C",
        )
        # The cap is 10_000; requesting absurd values should still
        # succeed and return whatever exists.
        resp = await client.get(
            f"/api/documents/{doc_id}/revisions?limit=99999999",
            headers=auth_headers,
        )
        assert resp.status_code == 200
        assert len(resp.json()) == 1


@pytest.mark.asyncio
class TestCreateDocumentProjectScopedAgent:
    """CHT-1273: a project-scoped agent (agent_project_id set) must be able
    to create docs in its own project. create_document
    previously gated on can_read_team_data, which such agents always fail."""

    async def _project_agent(self, project_id, email="pagent@agent.local"):
        from app.oxyde_models.project import OxydeProject

        team_id = (await OxydeProject.objects.get(id=project_id)).team_id
        agent = await OxydeUser.objects.create(
            email=email, hashed_password="", name="PAgent",
            is_agent=True, agent_project_id=project_id, agent_team_id=team_id,
        )
        headers = {"Authorization": f"Bearer {create_access_token(data={'sub': agent.id})}"}
        return agent, headers

    async def test_project_scoped_agent_can_create_doc_in_its_project(self, client, db, test_team, test_project):
        _, headers = await self._project_agent(test_project.id)
        resp = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=headers,
            json={"title": "Agent Doc", "content": "x", "project_id": test_project.id, "icon": "📄"},
        )
        assert resp.status_code == 201
        assert resp.json()["project_id"] == test_project.id

    async def test_project_scoped_agent_cannot_create_teamwide_doc(self, client, db, test_team, test_project):
        # A team-wide doc (no project_id) still requires team access, which a
        # project-scoped agent lacks — the fix must not over-permit.
        _, headers = await self._project_agent(test_project.id, email="pagent2@agent.local")
        resp = await client.post(
            f"/api/teams/{test_team.id}/documents",
            headers=headers,
            json={"title": "TeamWide", "content": "x", "icon": "📄"},
        )
        assert resp.status_code == 403

    async def test_project_scoped_agent_cannot_cross_team_via_project_id(self, client, db, test_team, test_project):
        """CHT-1273 review CRITICAL: project_id (body) must belong to the URL-path
        team. A project-scoped agent must NOT POST to a different team T2 with its
        own project_id (in T1) and land a doc in T2."""
        other_team = await OxydeTeam.objects.create(name="Other T", key="OTT")
        _, headers = await self._project_agent(test_project.id, email="xagent@agent.local")
        resp = await client.post(
            f"/api/teams/{other_team.id}/documents",  # a team the agent has nothing to do with
            headers=headers,
            json={"title": "Cross", "content": "x", "project_id": test_project.id, "icon": "📄"},
        )
        # test_project belongs to test_team, not other_team -> rejected pre-auth.
        assert resp.status_code == 400

    async def test_human_cannot_cross_team_via_project_id(self, client, auth_headers, db, test_team, test_project):
        """Same guard for humans: cannot attach a doc to a project from a
        different team via a path-team/body-project mismatch."""
        other_team = await OxydeTeam.objects.create(name="Other H", key="OTH")
        resp = await client.post(
            f"/api/teams/{other_team.id}/documents",
            headers=auth_headers,
            json={"title": "CrossH", "content": "x", "project_id": test_project.id},
        )
        assert resp.status_code in (400, 403)
