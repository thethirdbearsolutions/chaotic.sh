"""E2E contract tests: Documents, document-issue links, and document comments."""
import pytest
from cli.client import APIError


class TestDocumentCRUD:
    def test_create_document(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "Test Doc")
        assert doc["title"] == "Test Doc"
        assert "id" in doc

    def test_create_document_with_content(self, api_client, test_team):
        doc = api_client.create_document(
            test_team["id"], "Content Doc", content="# Hello\nWorld"
        )
        assert doc["title"] == "Content Doc"

    def test_get_document(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "Fetch Me")
        fetched = api_client.get_document(doc["id"])
        assert fetched["id"] == doc["id"]
        assert fetched["title"] == "Fetch Me"
        assert fetched["author_name"] is not None  # CHT-995: verify join("author")

    def test_get_documents(self, api_client, test_team):
        api_client.create_document(test_team["id"], "Doc A")
        api_client.create_document(test_team["id"], "Doc B")
        docs = api_client.get_documents(test_team["id"])
        assert isinstance(docs, list)
        assert len(docs) >= 2
        # CHT-995: verify join("author") populates author_name in list
        assert all(d.get("author_name") is not None for d in docs)

    def test_get_documents_search(self, api_client, test_team):
        api_client.create_document(test_team["id"], "Unique Pineapple Doc")
        docs = api_client.get_documents(test_team["id"], search="Pineapple")
        assert any("Pineapple" in d["title"] for d in docs)

    def test_update_document(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "Old Title")
        updated = api_client.update_document(doc["id"], title="New Title")
        assert updated["title"] == "New Title"

    def test_delete_document(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "To Delete")
        api_client.delete_document(doc["id"])
        with pytest.raises(APIError):
            api_client.get_document(doc["id"])

    def test_get_document_not_found(self, api_client):
        with pytest.raises(APIError):
            api_client.get_document("nonexistent-id")

    def test_create_document_unauthenticated(self, unauthenticated_client):
        with pytest.raises(APIError):
            unauthenticated_client.create_document("fake-team", "No Auth")


class TestDocumentFilterParams:
    """CHT-965: Tests for missing get_documents filter params."""

    def test_get_documents_filter_project_id(self, api_client, test_team, test_project):
        api_client.create_document(
            test_team["id"], "Project Doc", project_id=test_project["id"]
        )
        docs = api_client.get_documents(
            test_team["id"], project_id=test_project["id"]
        )
        assert isinstance(docs, list)
        assert len(docs) >= 1

    def test_get_documents_filter_sprint_id(self, api_client, test_team, test_project):
        current = api_client.get_current_sprint(test_project["id"])
        api_client.create_document(
            test_team["id"], "Sprint Doc", sprint_id=current["id"]
        )
        docs = api_client.get_documents(
            test_team["id"], sprint_id=current["id"]
        )
        assert isinstance(docs, list)
        assert len(docs) >= 1

    def test_get_documents_filter_project_and_search(self, api_client, test_team, test_project):
        api_client.create_document(
            test_team["id"], "Unique Mango Report",
            project_id=test_project["id"]
        )
        docs = api_client.get_documents(
            test_team["id"], project_id=test_project["id"], search="Mango"
        )
        assert any("Mango" in d["title"] for d in docs)


class TestDocumentIssueLinks:
    def test_link_document_to_issue(self, api_client, test_team, test_project):
        doc = api_client.create_document(test_team["id"], "Linked Doc")
        issue = api_client.create_issue(test_project["id"], "Linked Issue")
        result = api_client.link_document_to_issue(doc["id"], issue["id"])
        assert result is not None

    def test_get_document_issues(self, api_client, test_team, test_project):
        doc = api_client.create_document(test_team["id"], "Multi Link Doc")
        issue1 = api_client.create_issue(test_project["id"], "Link Issue 1")
        issue2 = api_client.create_issue(test_project["id"], "Link Issue 2")
        api_client.link_document_to_issue(doc["id"], issue1["id"])
        api_client.link_document_to_issue(doc["id"], issue2["id"])
        issues = api_client.get_document_issues(doc["id"])
        assert isinstance(issues, list)
        assert len(issues) >= 2
        # CHT-995: verify creator relation on linked issues
        assert all(i.get("creator_name") is not None for i in issues)

    def test_get_issue_documents(self, api_client, test_team, test_project):
        doc = api_client.create_document(test_team["id"], "Issue Doc")
        issue = api_client.create_issue(test_project["id"], "Doc Issue")
        api_client.link_document_to_issue(doc["id"], issue["id"])
        docs = api_client.get_issue_documents(issue["id"])
        assert isinstance(docs, list)
        assert len(docs) >= 1
        # CHT-995: verify author relation on linked documents
        assert all(d.get("author_name") is not None for d in docs)

    def test_unlink_document_from_issue(self, api_client, test_team, test_project):
        doc = api_client.create_document(test_team["id"], "Unlink Doc")
        issue = api_client.create_issue(test_project["id"], "Unlink Issue")
        api_client.link_document_to_issue(doc["id"], issue["id"])
        api_client.unlink_document_from_issue(doc["id"], issue["id"])
        issues = api_client.get_document_issues(doc["id"])
        assert not any(i["id"] == issue["id"] for i in issues)


class TestDocumentComments:
    def test_create_document_comment(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "Commentable Doc")
        comment = api_client.create_document_comment(doc["id"], "Nice doc!")
        assert comment["content"] == "Nice doc!"
        assert "id" in comment
        assert comment.get("author_name") is not None  # CHT-995: verify author

    def test_get_document_comments(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "Multi Comment Doc")
        api_client.create_document_comment(doc["id"], "Comment A")
        api_client.create_document_comment(doc["id"], "Comment B")
        comments = api_client.get_document_comments(doc["id"])
        assert isinstance(comments, list)
        assert len(comments) >= 2
        # CHT-995: verify join("author") populates author_name
        assert all(c.get("author_name") is not None for c in comments)


class TestDocumentRevisions:
    """CHT-1243: contract tests for document revision history."""

    def test_create_writes_v1(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "Versioned", content="v1 body")
        revs = api_client.get_document_revisions(doc["id"])
        assert [r["version"] for r in revs] == [1]
        assert revs[0]["title"] == "Versioned"
        assert revs[0]["author_name"] is not None  # join("author") on real DB

    def test_body_edits_append_revisions(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "Evolving", content="v1 body")
        api_client.update_document(doc["id"], content="v2 body")
        api_client.update_document(doc["id"], title="Renamed")

        revs = api_client.get_document_revisions(doc["id"])
        assert [r["version"] for r in revs] == [3, 2, 1]

        v2 = api_client.get_document_revision(doc["id"], 2)
        assert v2["content"] == "v2 body"
        v3 = api_client.get_document_revision(doc["id"], 3)
        assert v3["title"] == "Renamed"

    def test_metadata_edit_does_not_bump(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "Stable", content="Body")
        api_client.update_document(doc["id"], icon="📘")
        revs = api_client.get_document_revisions(doc["id"])
        assert [r["version"] for r in revs] == [1]

    def test_revision_not_found(self, api_client, test_team):
        doc = api_client.create_document(test_team["id"], "x")
        with pytest.raises(APIError):
            api_client.get_document_revision(doc["id"], 99)


class TestProjectScopedAgentDocumentCommands:
    """CHT-1947, CHT-1949: a project-scoped agent (a session identity is
    usually one) can show, update and comment on its project's documents
    through the `doc` commands. Each resolved its argument through the
    team-wide listing, which the server refuses such an agent (CHT-1780),
    so every one failed with "Not authorized to access this team". The
    current project is deliberately unset: a fresh session identity has
    none (CHT-1950)."""

    def _doc(self, key, team_id, *args):
        from unittest.mock import patch
        from click.testing import CliRunner
        from cli.main import cli as chaotic_cli
        from conftest import TEST_BASE_URL

        with patch("cli.client.get_api_url", return_value=TEST_BASE_URL), \
             patch("cli.client.get_token", return_value=None), \
             patch("cli.client.get_api_key", return_value=key), \
             patch("cli.main.get_token", return_value=None), \
             patch("cli.main.get_api_key", return_value=key), \
             patch("cli.main.get_current_team", return_value=team_id), \
             patch("cli.main.get_current_project", return_value=None):
            return CliRunner().invoke(chaotic_cli, ["doc", *args])

    def test_show_update_and_comment_by_prefix_and_title(self, api_client, test_team, test_project):
        agent = api_client.create_project_agent(test_project["id"], "Rival")
        key, team_id = agent["api_key"], test_team["id"]
        # A team-level document the agent may not see, sharing the prefix
        # space: it must not make the prefix ambiguous or leak its title.
        api_client.create_document(team_id, "Team only")

        created = self._doc(key, team_id, "create", "Agent playbook", "--icon", "📘",
                            "--project", test_project["id"], "--content", "v1", "--json")
        assert created.exit_code == 0, created.output
        doc = api_client.get_documents(team_id, project_id=test_project["id"])[0]
        prefix = doc["id"][:8]

        shown = self._doc(key, team_id, "show", prefix, "--json")
        assert shown.exit_code == 0, shown.output
        assert "Agent playbook" in shown.output and "Not authorized" not in shown.output

        updated = self._doc(key, team_id, "update", doc["id"], "--content", "v2")
        assert updated.exit_code == 0, updated.output
        assert api_client.get_document(doc["id"])["content"] == "v2"

        commented = self._doc(key, team_id, "comment", "Agent playbook", "looks right")
        assert commented.exit_code == 0, commented.output
        assert [c["content"] for c in api_client.get_document_comments(doc["id"])] == ["looks right"]

        # `doc list` with no current project, and `--all`, are team-wide:
        # the agent lists its own project instead (CHT-1949).
        for args in ([], ["--all"]):
            listed = self._doc(key, team_id, "list", *args, "--json")
            assert listed.exit_code == 0, listed.output
            assert "Agent playbook" in listed.output and "Team only" not in listed.output

        missing = self._doc(key, team_id, "show", "Team only")
        assert missing.exit_code != 0
        assert "No document found" in missing.output and "Not authorized" not in missing.output
