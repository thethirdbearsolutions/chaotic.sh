"""Moving attachments from the disk into the bucket (CHT-2714)."""
import asyncio
import contextlib
import hashlib
import os
import signal
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import AsyncMock, patch

import httpx
import pytest
import pytest_asyncio
from oxyde import execute_raw

import app.main as main_module
from app.api import attachments as attachments_api
from app.db import transactions
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.stored_file import OxydeStoredFile
from app.services import attachment_bucket, attachment_move, s3
from app.services.attachment_move import run, say_which_bucket
from app.services.attachment_service import AttachmentService, BlobStore
from app.services.s3 import S3, StorageUnavailable

from .test_attachment_bucket import (  # noqa: F401 -- the fixtures
    DAY, GRACE, _answer, _begun_long_ago, _content, _down, _storage_is, bucket, settings_env,
)
from .test_attachments import JPEG, PNG, _temp_files, _upload

pytestmark = pytest.mark.asyncio

BACKEND = Path(__file__).resolve().parents[1]
NAMES = ("ENDPOINT", "BUCKET", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY")


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _key(data):
    return f"{_sha(data)[:2]}/{_sha(data)}"


def _on_disk(*files):
    return [BlobStore().path_for(_sha(data)).is_file() for data in files]


def _clear_disk():
    for data in (PNG, JPEG):
        BlobStore().path_for(_sha(data)).unlink()


@pytest_asyncio.fixture
async def old(client, auth_headers, test_issue, bucket, settings_env):  # noqa: F811
    """Two files attached before there was a bucket, one of them twice.
    The settings are on again, and the server was restarted since."""
    was = {f"CHAOTIC_S3_{name}": os.environ[f"CHAOTIC_S3_{name}"] for name in NAMES}
    settings_env(**dict.fromkeys(was, ""))
    files = [(await _upload(client, auth_headers, test_issue.id, data)).json() for data in (PNG, JPEG, PNG)]
    settings_env(**was)
    assert bucket.keys() == [] and _on_disk(PNG, JPEG) == [True, True]

    say_which_bucket()

    async def opens():
        """Every attachment, not from the cache."""
        cache = BlobStore().root / "cache"
        for path in cache.iterdir() if cache.exists() else []:
            path.unlink()
        served = [await _content(client, auth_headers, file) for file in files]
        assert [s.status_code for s in served] == [200] * 3
        assert [s.content for s in served] == [PNG, JPEG, PNG]
    return opens


class TestMove:
    async def test_every_file_is_copied_and_none_deleted(self, old, bucket, capsys):  # noqa: F811
        assert await run() == 0

        assert bucket.keys() == sorted([_key(PNG), _key(JPEG)]) and bucket.read(_key(PNG)) == PNG
        assert _on_disk(PNG, JPEG) == [True, True] and _temp_files() == []
        assert await OxydeStoredFile.objects.count() == 2
        assert "Copied to the bucket and checked: 2 files" in capsys.readouterr().out
        await old()

    async def test_again_it_sends_nothing(self, old, monkeypatch, capsys):
        await run()
        monkeypatch.setattr(S3, "put", None)

        assert await run() == 0
        assert "0 files" in (out := capsys.readouterr().out) and "Already there: 2." in out

    async def test_a_damaged_copy_is_sent_again(self, old, bucket):  # noqa: F811
        await run()
        bucket.write(_key(PNG), b"x" * len(PNG))

        assert await run() == 0 and bucket.read(_key(PNG)) == PNG

    async def test_a_damaged_file_on_the_disk_is_said_and_not_sent(
        self, old, bucket, capsys, test_issue,  # noqa: F811
    ):
        BlobStore().path_for(_sha(PNG)).write_bytes(b"x" * len(PNG))

        assert await run() == 1
        assert bucket.keys() == [_key(JPEG)]
        out = capsys.readouterr().out
        assert f"{test_issue.identifier}: shot.png, {test_issue.identifier}: shot.png (the file on the disk is damaged" in out

    async def test_a_file_that_is_nowhere_is_named_by_its_ticket(self, old, bucket, capsys, test_issue):  # noqa: F811
        BlobStore().path_for(_sha(JPEG)).unlink()

        assert await run() == 1
        out = capsys.readouterr().out
        assert "Neither on the disk nor in the bucket:" in out and f"{test_issue.identifier}: shot.png" in out
        assert bucket.keys() == [_key(PNG)]

    async def test_a_file_nobody_uses_is_not_copied(self, old, bucket):  # noqa: F811
        await OxydeAttachment.objects.filter(sha256=_sha(JPEG)).delete()

        assert await run() == 0 and bucket.keys() == [_key(PNG)]

    async def test_an_outage_stops_it_and_it_can_go_on(self, old, bucket, monkeypatch, capsys):  # noqa: F811
        monkeypatch.setattr(attachment_move, "_ASK_AFTER", 1)
        with _storage_is(_down):
            assert await run() == 1
        assert "Run this again to go on" in capsys.readouterr().out and _on_disk(PNG, JPEG) == [True, True]

        assert await run() == 0 and len(bucket.keys()) == 2

    async def test_a_row_without_its_object_is_no_copy(self, old, bucket):  # noqa: F811
        """As when it was killed between the two."""
        with pytest.raises(StorageUnavailable), _storage_is(_down):
            await AttachmentService().bucket.put(
                BlobStore().path_for(_sha(PNG)), sha256=_sha(PNG), size=len(PNG))
        assert await OxydeStoredFile.objects.count() == 1

        assert await run() == 0 and len(bucket.keys()) == 2

    async def test_a_file_the_database_forgot_is_written_down_again(self, old, bucket):  # noqa: F811
        """After a backup from before the move was restored."""
        await run()
        _clear_disk()
        await OxydeStoredFile.objects.filter(sha256=_sha(PNG)).delete()
        await OxydeStoredFile.objects.filter(sha256=_sha(JPEG)).update(bucket="https://s3.example.com/old")
        await old()

        assert await run() == 0
        rows = await OxydeStoredFile.objects.all()
        assert {r.sha256 for r in rows} == {_sha(PNG), _sha(JPEG)}
        assert {r.bucket for r in rows} == {AttachmentService().bucket.name}

    @pytest.mark.parametrize("missing", [NAMES, NAMES[:1]])
    async def test_without_a_whole_bucket_it_does_nothing(self, old, settings_env, missing, capsys):  # noqa: F811
        settings_env(**{f"CHAOTIC_S3_{name}": "" for name in missing})

        assert await run() == 1
        assert "CHAOTIC_S3" in capsys.readouterr().out and _on_disk(PNG, JPEG) == [True, True]

    async def test_one_the_storage_refuses_to_show_is_not_called_lost(self, old, settings_env, capsys):  # noqa: F811
        await run()
        _clear_disk()
        settings_env(CHAOTIC_S3_SECRET_ACCESS_KEY="wrong")
        capsys.readouterr()

        assert await run() == 1
        out = capsys.readouterr().out
        assert "Neither" not in out and "Failed: 2 files" in out and "403" in out

    async def test_nor_one_in_another_bucket(self, old, bucket, capsys):  # noqa: F811
        await run()
        _clear_disk()
        for data in (PNG, JPEG):
            bucket.delete(_key(data))
        await OxydeStoredFile.objects.filter(size__gt=0).update(bucket="https://s3.example.com/old")
        capsys.readouterr()

        assert await run() == 1
        out = capsys.readouterr().out
        assert "Neither" not in out and "in another bucket: https://s3.example.com/old" in out

    async def test_nor_one_that_is_damaged_there(self, old, bucket, capsys):  # noqa: F811
        await run()
        _clear_disk()
        bucket.write(_key(PNG), b"x" * len(PNG))
        capsys.readouterr()

        assert await run() == 1
        out = capsys.readouterr().out
        assert "Neither" not in out and "damaged in the bucket, and not on the disk" in out

    async def test_a_storage_that_loses_what_it_takes(self, old, monkeypatch, capsys):
        async def take(*args, **kwargs):
            pass

        monkeypatch.setattr(S3, "put", take)

        assert await run() == 1
        out = capsys.readouterr().out
        assert "checked: 0 files" in out and "took it, and then did not have it" in out

    @pytest.mark.parametrize("after", [1, 2])
    async def test_a_file_that_never_gets_through_does_not_hold_up_the_rest(
        self, old, bucket, monkeypatch, capsys, after,  # noqa: F811
    ):
        monkeypatch.setattr(attachment_move, "_ASK_AFTER", after)
        first = min(_sha(PNG), _sha(JPEG))
        real = S3.put

        async def put(self, key, path, *, sha256):
            if sha256 == first:
                raise StorageUnavailable("too slow")
            await real(self, key, path, sha256=sha256)

        monkeypatch.setattr(S3, "put", put)

        assert await run() == 1
        assert len(bucket.keys()) == 1 and "too slow" in capsys.readouterr().out

    async def test_a_file_gets_longer_than_a_request(self, old, bucket, monkeypatch):  # noqa: F811
        monkeypatch.setattr(s3, "TOTAL_SECONDS", 0)

        assert await run() == 0 and len(bucket.keys()) == 2

    async def test_it_needs_no_room_on_the_disk(self, old, bucket, monkeypatch):  # noqa: F811
        def full(*args, **kwargs):
            raise OSError(28, "No space left on device")

        monkeypatch.setattr(Path, "mkdir", full)
        root = BlobStore().root
        before = sorted(root.rglob("*"))

        assert await run() == 0 and len(bucket.keys()) == 2
        assert sorted(root.rglob("*")) == before

    async def test_a_database_of_another_version(self, old, bucket):  # noqa: F811
        """As its own process, which opens the database itself."""
        await execute_raw("DELETE FROM oxyde_migrations WHERE name = (SELECT MAX(name) FROM oxyde_migrations)")

        ran = subprocess.run([sys.executable, "-m", "app.services.attachment_move", "move"], cwd=BACKEND,
                             env=os.environ, capture_output=True, text=True)

        assert ran.returncode == 1 and "chaotic system upgrade" in ran.stdout and "Traceback" not in ran.stderr
        assert bucket.keys() == []


class TestClear:
    async def test_the_disk_is_cleared_and_everything_opens(self, old, capsys):
        await run()

        assert await run("clear") == 0

        assert _on_disk(PNG, JPEG) == [False, False]
        assert "Deleted from the disk: 2 files" in capsys.readouterr().out
        await old()
        assert await run("clear") == 0  # nothing left to do
        assert await run() == 0

    @pytest.mark.parametrize("how, why", [
        ("not copied", "not in the bucket"), ("gone", "not in the bucket"), ("damaged", "damaged in the bucket"),
    ])
    async def test_one_file_that_is_not_there_and_nothing_is_deleted(
        self, old, bucket, how, why, capsys,  # noqa: F811
    ):
        if how != "not copied":
            await run()
        if how == "gone":
            bucket.delete(_key(PNG))
        if how == "damaged":
            bucket.write(_key(PNG), b"x" * len(PNG))
        assert await run("clear") == 1
        assert _on_disk(PNG, JPEG) == [True, True]
        out = capsys.readouterr().out
        assert "so none was deleted" in out and "Deleted from the disk: 0 files" in out and why in out

    @pytest.mark.parametrize("from_call", [1, 2, 4])
    async def test_an_outage(self, old, monkeypatch, capsys, from_call):
        """At the first question, as the files are read, as they are deleted."""
        await run()
        real, calls = S3._send, []

        def send(self, *args, **kwargs):
            calls.append(args)
            if len(calls) >= from_call:
                raise StorageUnavailable("ConnectError")
            return real(self, *args, **kwargs)

        monkeypatch.setattr(S3, "_send", send)

        assert await run("clear") == 1
        assert _on_disk(PNG, JPEG) == [True, True]
        out = capsys.readouterr().out
        assert "Deleted from the disk: 0 files" in out and "ConnectError" in out

    async def test_a_bucket_that_is_this_very_directory(self, old, capsys):
        """A mount of it, say. Every check would find each file there."""
        root = BlobStore().root

        def serves_the_directory(request):
            path = root / request.url.path.removeprefix("/files/")
            if request.method == "PUT":
                return httpx.Response(200)
            if not path.is_file():
                return _answer(404, b"<Error><Code>NoSuchKey</Code></Error>")
            answer = _answer(200, path.read_bytes())
            answer.headers["last-modified"] = "Sat, 26 Dec 2026 00:00:00 GMT"
            return answer

        with _storage_is(serves_the_directory):
            assert await run() == 0
            assert await run("clear") == 1

        assert _on_disk(PNG, JPEG) == [True, True]
        assert "look like the same place" in capsys.readouterr().out

    async def test_a_file_that_the_server_could_not_fetch_in_time_is_kept(self, old, monkeypatch, capsys):
        await run()
        real = S3.get

        async def slow(self, key, path, **kwargs):
            await asyncio.sleep(0)
            if (self.seconds or s3.TOTAL_SECONDS) < 60:
                raise StorageUnavailable("it took longer than 30 seconds")
            return await real(self, key, path, **kwargs)

        monkeypatch.setattr(S3, "get", slow)

        assert await run() == 0
        assert await run("clear") == 1
        assert _on_disk(PNG, JPEG) == [True, True] and "longer than 30 seconds" in capsys.readouterr().out

    async def test_not_while_the_server_reads_the_disk_alone(self, old, settings_env, capsys):  # noqa: F811
        await run()
        was = {f"CHAOTIC_S3_{name}": os.environ[f"CHAOTIC_S3_{name}"] for name in NAMES}
        settings_env(**dict.fromkeys(was, ""))
        say_which_bucket()  # it was started like this
        settings_env(**was)

        assert await run("clear") == 1
        assert "Restart it" in capsys.readouterr().out and _on_disk(PNG, JPEG) == [True, True]

    async def test_nor_while_it_uses_another_bucket(self, old, settings_env):  # noqa: F811
        await run()
        settings_env(CHAOTIC_S3_BUCKET="other")
        say_which_bucket()
        settings_env(CHAOTIC_S3_BUCKET="files")

        assert await run("clear") == 1 and _on_disk(PNG, JPEG) == [True, True]

    @pytest.mark.parametrize("starts_with_it", [True, False])
    async def test_a_server_says_so_as_it_starts(self, old, settings_env, starts_with_it):  # noqa: F811
        note = BlobStore().root / attachment_move._IN_USE
        if starts_with_it:
            note.unlink()
        else:
            settings_env(**{f"CHAOTIC_S3_{name}": "" for name in NAMES})

        with patch.object(main_module.settings, "secret_key", "a-real-secret-for-this-test"), \
             patch.object(main_module, "mcp_lifespan", contextlib.nullcontext), \
             patch.object(main_module, "init_oxyde", new=AsyncMock()), \
             patch.object(main_module, "close_oxyde", new=AsyncMock()):
            async with main_module.lifespan(main_module.app):
                assert note.exists() is starts_with_it

    async def test_it_does_not_read_everything_first_only_to_refuse(self, old, monkeypatch):
        await run()
        (BlobStore().root / attachment_move._IN_USE).unlink()
        monkeypatch.setattr(S3, "_send", None)  # any question to the storage would fail

        assert await run("clear") == 1

    async def test_the_note_is_right_or_none(self, old, settings_env, monkeypatch):  # noqa: F811
        note = BlobStore().root / attachment_move._IN_USE
        right = note.read_text()

        def full(*args, **kwargs):
            raise OSError(28, "No space left on device")

        with monkeypatch.context() as patched:
            patched.setattr(Path, "write_text", full)
            say_which_bucket()  # nothing to write
        assert note.read_text() == right

        settings_env(CHAOTIC_S3_BUCKET="")
        with monkeypatch.context() as patched:
            patched.setattr(Path, "unlink", full)
            say_which_bucket()
        assert note.read_text() == ""

        note.write_text(right)
        say_which_bucket()  # some settings are missing
        assert not note.exists()

    async def test_stopped_it_still_says_how_many(self, old, monkeypatch, capsys):
        await run()
        real, asked = attachment_bucket.AttachmentBucket.written, []

        async def written(self, sha256):
            asked.append(sha256)
            if len(asked) == 2:
                raise asyncio.CancelledError
            return await real(self, sha256)

        monkeypatch.setattr(attachment_bucket.AttachmentBucket, "written", written)
        with pytest.raises(asyncio.CancelledError):
            await run("clear")
        assert "Deleted from the disk: 1 file (" in capsys.readouterr().out

    @pytest.mark.parametrize("change", ["restarted without it", "gone", "written again", "damaged row", "let go"])
    async def test_what_changed_since_it_was_checked_is_kept(
        self, old, bucket, monkeypatch, change, capsys,  # noqa: F811
    ):
        await run()
        real, asked = attachment_bucket.AttachmentBucket.written, []

        async def written(self, sha256):
            """Between the check of all and the first deletion."""
            if not asked:
                if change == "restarted without it":
                    (BlobStore().root / attachment_move._IN_USE).unlink()
                if change == "gone":
                    bucket.delete(_key(PNG))
                if change == "written again":
                    bucket.write(_key(PNG), b"x" * len(PNG))
                    bucket.written(_key(PNG), -1)
                if change == "damaged row":
                    await OxydeStoredFile.objects.filter(sha256=_sha(PNG)).update(deleting_at=datetime.now(timezone.utc))
                if change == "let go":
                    await OxydeAttachment.objects.filter(sha256=_sha(PNG)).delete()
            asked.append(sha256)
            return await real(self, sha256)

        monkeypatch.setattr(attachment_bucket.AttachmentBucket, "written", written)

        assert await run("clear") == (0 if change == "let go" else 1)
        assert _on_disk(PNG, JPEG) == [True, change == "restarted without it"]
        out = capsys.readouterr().out
        assert f"Deleted from the disk: {'0 files' if change == 'restarted without it' else '1 file'} (" in out

    async def test_the_look_and_the_deletion_are_under_the_writer_lock(self, old, monkeypatch):
        await run()
        real, locked = Path.unlink, []

        def unlink(self, missing_ok=False):
            if self.name in (_sha(PNG), _sha(JPEG)):
                locked.append(transactions.active())
            real(self, missing_ok=missing_ok)

        monkeypatch.setattr(Path, "unlink", unlink)
        await run("clear")
        assert locked == [True, True]

    async def test_a_file_that_cannot_be_deleted_does_not_stop_the_rest(self, old, monkeypatch, capsys):
        await run()
        real = Path.unlink

        def unlink(self, missing_ok=False):
            if self.name == min(_sha(PNG), _sha(JPEG)):
                raise PermissionError(13, "Permission denied")
            real(self, missing_ok=missing_ok)

        monkeypatch.setattr(Path, "unlink", unlink)

        assert await run("clear") == 1
        out = capsys.readouterr().out
        assert "Deleted from the disk: 1 file (" in out and "Permission denied" in out

    @pytest.mark.parametrize("when", ["before it is opened", "before it is sent"])
    async def test_a_file_deleted_as_it_is_read_opens_all_the_same(
        self, old, client, auth_headers, monkeypatch, when,
    ):
        await run()
        owner, name = ((AttachmentService, "file_of") if when == "before it is opened"
                       else (AttachmentService, "open_file"))
        real = getattr(owner, name)

        async def then_deleted(self, attachment):
            found = await real(self, attachment)
            BlobStore().path_for(attachment.sha256).unlink(missing_ok=True)
            return found

        monkeypatch.setattr(owner, name, then_deleted)
        await old()

    async def test_a_file_deleted_each_time_is_not_called_gone(self, old, client, auth_headers, monkeypatch):
        row = await OxydeAttachment.objects.filter(sha256=_sha(PNG)).first()

        async def file_of(self, attachment):
            return BlobStore().root / "no-such-file"

        monkeypatch.setattr(AttachmentService, "file_of", file_of)
        assert (await client.get(f"/api/attachments/{row.id}/content", headers=auth_headers)).status_code == 503

    async def test_a_download_keeps_no_file_open(self, old, client, auth_headers, monkeypatch):
        row = await OxydeAttachment.objects.filter(sha256=_sha(PNG)).first()
        opened = []
        real = AttachmentService.open_file

        async def open_file(self, attachment):
            opened.append(await real(self, attachment))
            return opened[-1]

        monkeypatch.setattr(AttachmentService, "open_file", open_file)
        for more in ({}, {"Range": "bytes=2-5"}, {"Range": "bytes=999999-"}, {"Range": "nonsense"}):
            await client.get(f"/api/attachments/{row.id}/content", headers={**auth_headers, **more})
        assert len(opened) == 4 and all(file.closed for file in opened)

    async def test_one_open_file_is_enough_while_it_is_sent(self, tmp_path):
        (tmp_path / "x").write_bytes(PNG)
        file, open_then, sent = open(tmp_path / "x", "rb"), [], b""
        (tmp_path / "x").unlink()

        async def send(message):
            nonlocal sent
            if message["type"] == "http.response.body":
                open_then.append(not file.closed)
                sent += message["body"]

        await attachments_api._OpenFileResponse(file, media_type="image/png")(
            {"type": "http", "method": "GET", "headers": []}, None, send)
        assert sent == PNG and not any(open_then)

    async def test_part_of_a_file_can_still_be_asked_for(self, old, client, auth_headers):
        row = await OxydeAttachment.objects.filter(sha256=_sha(PNG)).first()
        part = await client.get(f"/api/attachments/{row.id}/content", headers={**auth_headers, "Range": "bytes=2-5"})

        assert part.status_code == 206 and part.content == PNG[2:6]


_STEPS = """
import os, signal, sys
from app.services import attachment_move, attachment_bucket
from app.services.s3 import S3

step, seen = int(sys.argv[1]), 0

def killed_around(owner, name):
    real = getattr(owner, name)
    def count():
        global seen
        seen += 1
        if seen == step:
            os.kill(os.getpid(), signal.SIGKILL)
    async def wrapped(*a, **k):
        count()
        done = await real(*a, **k)
        count()
        return done
    setattr(owner, name, wrapped)

killed_around(S3, "put")
killed_around(S3, "get")
killed_around(attachment_bucket.AttachmentBucket, "_expect")
killed_around(attachment_move.Mover, "_delete_from_disk")
attachment_move.command_line(sys.argv[2:])
"""


async def test_killed_at_any_step_every_file_opens_and_it_can_go_on(old, bucket):  # noqa: F811
    """As a process of its own, killed at each step in turn."""
    for step in range(1, 100):
        ran = subprocess.run([sys.executable, "-c", _STEPS, str(step), "move"], cwd=BACKEND, env=os.environ,
                             capture_output=True, text=True)
        await old()
        assert _on_disk(PNG, JPEG) == [True, True]
        if ran.returncode != -signal.SIGKILL:
            break
    assert ran.returncode == 0, ran.stdout + ran.stderr
    assert step > 5 and len(bucket.keys()) == 2
    assert "Already there: 2" in ran.stdout


async def test_killed_while_it_clears_the_disk(old, bucket):  # noqa: F811
    await run()
    seen = set()
    for step in range(1, 100):
        ran = subprocess.run([sys.executable, "-c", _STEPS, str(step), "clear"], cwd=BACKEND, env=os.environ,
                             capture_output=True, text=True)
        await old()
        seen.add(tuple(_on_disk(PNG, JPEG)))
        if ran.returncode != -signal.SIGKILL:
            break
    assert ran.returncode == 0, ran.stdout + ran.stderr
    assert len(seen) == 3 and _on_disk(PNG, JPEG) == [False, False]  # all, one, none
