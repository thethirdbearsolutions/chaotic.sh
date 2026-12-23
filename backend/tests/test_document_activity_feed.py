"""The project document feed is scoped in SQL (CHT-2242).

It used to load every document in the project, bodies included, to
collect their ids, on every `chaotic await` poll.
"""

import pytest

from app.oxyde_models.project import OxydeProject
from app.schemas.document import DocumentCreate
from app.services import issue_history
from app.services.document_service import DocumentService

pytestmark = pytest.mark.asyncio


async def _doc(team_id, user_id, title, project_id=None):
    return await DocumentService().create(
        DocumentCreate(title=title, content="body " * 50, project_id=project_id), team_id, user_id,
    )


async def test_project_feed_has_only_that_projects_documents(db, test_team, test_project, test_user):
    other = await OxydeProject.objects.create(team_id=test_team.id, name="Other", key="OTH")
    mine = [await _doc(test_team.id, test_user.id, f"mine {i}", test_project.id) for i in range(3)]
    await _doc(test_team.id, test_user.id, "theirs", other.id)
    await _doc(test_team.id, test_user.id, "team-level")

    feed = await DocumentService().list_team_activities(test_team.id, 0, 50, project_id=test_project.id)

    assert {a.document_id for a in feed} == {d.id for d in mine}
    assert [a.created_at for a in feed] == sorted((a.created_at for a in feed), reverse=True)
    assert all(a.document is not None and a.document.project_id == test_project.id for a in feed)
    assert all(a.user is not None and a.user.id == test_user.id for a in feed)


async def test_project_feed_pages(db, test_team, test_project, test_user):
    for i in range(5):
        await _doc(test_team.id, test_user.id, f"doc {i}", test_project.id)
    service = DocumentService()
    whole = await issue_history.list_team_activities(test_team.id, 0, 50, project_id=test_project.id)
    first = await issue_history.list_team_activities(test_team.id, 0, 2, project_id=test_project.id)
    second = await issue_history.list_team_activities(test_team.id, 2, 2, project_id=test_project.id)
    assert [a.id for a in first + second] == [a.id for a in whole[:4]]


async def test_project_feed_of_a_project_without_documents_is_empty(db, test_team, test_project, test_user):
    await _doc(test_team.id, test_user.id, "team-level")
    assert await DocumentService().list_team_activities(test_team.id, 0, 50, project_id=test_project.id) == []


async def test_project_feed_stays_in_its_team(db, test_team, test_project, test_user):
    """A team_id that doesn't own the project gets nothing, as before."""
    await _doc(test_team.id, test_user.id, "mine", test_project.id)
    assert await DocumentService().list_team_activities("not-this-team", 0, 50, project_id=test_project.id) == []


async def test_project_feed_does_not_load_the_projects_documents(db, test_team, test_project, test_user, monkeypatch):
    """No separate documents query: only the feed's own join reads them."""
    from app.oxyde_models.document import OxydeDocument

    await _doc(test_team.id, test_user.id, "mine", test_project.id)

    def refuse(*args, **kwargs):
        raise AssertionError("the project feed queried the documents table directly")

    monkeypatch.setattr(OxydeDocument.objects, "filter", refuse)
    feed = await DocumentService().list_team_activities(test_team.id, 0, 50, project_id=test_project.id)
    assert len(feed) == 1
