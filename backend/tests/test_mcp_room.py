"""The `room` tool, on the hosted server (CHT-2655)."""
import pytest

from app.enums import InboxEntryKind
from app.mcp_server import tools
from app.oxyde_models.document import OxydeDocumentComment
from app.oxyde_models.inbox import OxydeInboxEntry
from app.schemas.room import RoomOpen
from app.services import room_service
from app.services.mention_handles import id_handle

from .mcp_principal import api_key_principal, bind, unbind


def _as(user):
    class Acting:
        def __enter__(self):
            self.token = bind(api_key_principal(user))

        def __exit__(self, *_):
            unbind(self.token)
    return Acting()


@pytest.fixture
async def bob(user2_in_team):
    user2_in_team.name = "Bob"
    await user2_in_team.save(update_fields={"name"})
    return user2_in_team


@pytest.fixture
async def open_room(test_user, test_project):
    document = await room_service.open_room(test_user, test_project, RoomOpen(reason="Which format?", about="Two disagree."))
    return document.id


def said(answer):
    return [c["content"] for c in answer["comments"]]


async def test_a_conversation(open_room, test_user, bob):
    with _as(test_user):
        await tools.room(room=open_room, say="ISO?")
    with _as(bob):
        [listed] = (await tools.room())["rooms"]
        assert (listed["id"], listed["you_are_in"], listed["comment_count"]) == (open_room, False, 1)

        read = await tools.room(room=open_room)
        assert (said(read), read["about"], read["you_are_in"]) == (["ISO?"], "Two disagree.", False)
        assert read["here"] == [test_user.name]

        spoke = await tools.room(room=open_room, say="Yes, ISO.", after=read["after"])
        assert spoke["comment_count"] == 2
        assert (said(spoke), spoke["you_are_in"], spoke["here"]) == ([], True, [test_user.name, bob.name])
    with _as(test_user):
        assert "error" not in await tools.room(room=open_room, say="Settled.")
    with _as(bob):
        news = await tools.room(room=open_room, after=spoke["after"])
        assert said(news) == ["Yes, ISO.", "Settled."]
        assert said(await tools.room(room=open_room, after=news["after"])) == []
        left = await tools.room(room=open_room, leave=True)
        assert (left["you_are_in"], left["here"]) == (False, [test_user.name])
        assert "comments" not in left


async def test_two_with_one_name_are_told_apart(open_room, test_user, bob):
    """CHT-2697: and the handle is one that reaches them."""
    bob.name = test_user.name
    await bob.save(update_fields={"name"})
    with _as(test_user):
        await tools.room(room=open_room, say="ISO?")
    with _as(bob):
        spoke = await tools.room(room=open_room, say="Yes.")
        read = await tools.room(room=open_room)
    ours, theirs = (f"{u.name} @{id_handle(u)}" for u in (test_user, bob))
    assert spoke["here"] == read["here"] == [ours, theirs]
    assert [c["author_name"] for c in read["comments"]] == [ours, theirs]
    # As shown, it is a mention: nothing else needs typing.
    with _as(test_user):
        assert "warnings" not in await tools.room(room=open_room, say=f"{theirs}, can you?")
    assert await OxydeInboxEntry.objects.filter(recipient_user_id=bob.id, kind=InboxEntryKind.MENTION).count() == 1


async def test_one_answer_calls_each_by_one_name(open_room, test_user, bob):
    """A namesake who only commented counts for who is here too, and one
    who was called and hasn't come is named the same way."""
    await OxydeDocumentComment.objects.create(document_id=open_room, author_id=bob.id, content="From outside")
    await OxydeDocumentComment.objects.create(document_id=open_room, content="Gone since")
    bob.name = test_user.name
    await bob.save(update_fields={"name"})
    ours, theirs = (f"{u.name} @{id_handle(u)}" for u in (test_user, bob))
    with _as(test_user):
        read = await tools.room(room=open_room)
        assert read["here"] == [ours]
        assert [c["author_name"] for c in read["comments"]] == [theirs, "Deleted user"]
        assert (await tools.room(room=open_room, after=read["after"]))["here"] == [ours]


async def test_whoever_is_called_is_told_apart(test_user, bob, test_project):
    bob.name = test_user.name
    await bob.save(update_fields={"name"})
    called = await room_service.open_room(test_user, test_project, RoomOpen(reason="Who?", wanted=[id_handle(bob)]))
    with _as(test_user):
        [listed] = (await tools.room())["rooms"]
        assert listed["called"] == [f"{bob.name} @{id_handle(bob)}"]
        assert listed["here"] == [f"{test_user.name} @{id_handle(test_user)}"] and called.id == listed["id"]


async def test_say_and_leave_at_once(open_room, bob):
    with _as(bob):
        answer = await tools.room(room=open_room, say="Fine by me.", leave=True)
    assert answer["you_are_in"] is False and answer["said_id"]


async def test_a_deleted_comment_skips_and_repeats_nothing(open_room, bob):
    rows = [await OxydeDocumentComment.objects.create(document_id=open_room, content=f"{n}") for n in range(4)]
    with _as(bob):
        read = await tools.room(room=open_room)
        assert said(read) == ["0", "1", "2", "3"]
        for gone in (rows[0], rows[3]):  # one before it, and the very one `after` came from
            await gone.delete()
        await OxydeDocumentComment.objects.create(document_id=open_room, content="4")
        assert said(await tools.room(room=open_room, after=read["after"])) == ["4"]


async def test_two_sessions_on_one_connector_hear_each_other(open_room, bob):
    """They have one account, so whose words are whose cannot be told."""
    with _as(bob):
        one = await tools.room(room=open_room, say="One here. Who takes the docs?")
        await tools.room(room=open_room, say="Two here. I do.")
        heard = await tools.room(room=open_room, after=one["after"])
    assert "Two here. I do." in said(heard)
    # The name is the same, so the id says which is whose.
    assert heard["comments"][0]["id"] == one["said_id"]


async def test_a_mistyped_time_ahead_does_not_hide_what_comes_later(open_room, bob):
    with _as(bob):
        silent = await tools.room(room=open_room, after="2099-01-01")
        assert said(silent) == []
        assert silent["after"] == silent["opened_at"]
        await tools.room(room=open_room, say="Anybody?")
        assert said(await tools.room(room=open_room, after=silent["after"])) == ["Anybody?"]


async def test_who_was_called_and_has_not_come(test_user, test_project, bob):
    document = await room_service.open_room(
        test_user, test_project, RoomOpen(reason="Standup", wanted=["bob"]))
    with _as(bob):
        assert (await tools.room(room=document.id))["called"] == [bob.name]
        assert (await tools.room(room=document.id, say="Here."))["called"] == []


async def test_a_cut_list_of_rooms_says_so(test_user, test_project, bob, monkeypatch):
    from chaotic_mcp_tools.tools import rooms

    monkeypatch.setattr(rooms, "MOST", 1)
    for reason in ("One", "Two"):
        await room_service.open_room(test_user, test_project, RoomOpen(reason=reason))
    with _as(bob):
        listed = await tools.room()
    assert (listed["count"], listed["truncated"]) == (1, True)


async def test_a_long_room_comes_in_parts(open_room, bob):
    for n in range(230):
        await OxydeDocumentComment.objects.create(document_id=open_room, content=f"{n}")
    with _as(bob):
        latest = await tools.room(room=open_room)
        assert said(latest) == [f"{n}" for n in range(180, 230)]
        assert latest["earlier"] == 180
        # From when it opened: all of it, in order, none twice.
        seen, after = [], latest["opened_at"]
        while True:
            part = await tools.room(room=open_room, after=after)
            seen += said(part)
            after = part["after"]
            if "more" not in part:
                break
        assert seen == [f"{n}" for n in range(230)]


async def test_an_ended_room_can_be_read_but_not_spoken_in(open_room, test_user, bob):
    from app.services.document_service import DocumentService

    await room_service.end(await DocumentService().get_by_id(open_room), test_user, "ISO.")
    with _as(bob):
        read = await tools.room(room=open_room)
        assert read["outcome"] == "ISO."
        refused = await tools.room(room=open_room, say="Wait")
        assert "ended" in refused["error"]["message"]
        assert (await tools.room(room=open_room))["comment_count"] == read["comment_count"]
        assert (await tools.room())["rooms"] == []


@pytest.mark.parametrize("args, about", [
    ({"say": "hi"}, "which room"), ({"after": "2026-12-25T10:00:00Z"}, "which room"), ({"leave": True}, "which room"),
    ({"room": " "}, "blank"), ({"room": "x", "say": " "}, "blank"), ({"room": "x", "after": "12"}, "is a time"),
])
async def test_what_it_refuses(args, about, test_project, bob):
    with _as(bob):
        error = (await tools.room(**args))["error"]
    assert error["error_code"] == "tool_input" and about in error["message"]


async def test_a_mention_that_reaches_nobody_is_said(open_room, bob):
    with _as(bob):
        assert "nobody-here" in str((await tools.room(room=open_room, say="@nobody-here look"))["warnings"])
