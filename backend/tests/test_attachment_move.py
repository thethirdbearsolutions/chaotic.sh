"""Moving attachments from the disk into the bucket (CHT-2714)."""
import hashlib
import os
import signal
import subprocess
import sys
from pathlib import Path

import pytest
import pytest_asyncio

from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.stored_file import OxydeStoredFile
from app.services import attachment_move
from app.services.attachment_move import run, say_which_bucket
from app.services.attachment_service import AttachmentService, BlobStore
from app.services.s3 import S3, StorageUnavailable

from .test_attachment_bucket import (  # noqa: F401 -- the fixtures
    DAY, GRACE, _begun_long_ago, _content, _down, _storage_is, bucket, settings_env, storage,
)
from .test_attachments import JPEG, PNG, _temp_files, _upload

pytestmark = pytest.mark.asyncio

NAMES = ("ENDPOINT", "BUCKET", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY")


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _key(data):
    return f"{_sha(data)[:2]}/{_sha(data)}"


def _on_disk(*files):
    return [BlobStore().path_for(_sha(data)).is_file() for data in files]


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
        assert await run("move") == 0

        assert bucket.keys() == sorted([_key(PNG), _key(JPEG)]) and bucket.read(_key(PNG)) == PNG
        assert _on_disk(PNG, JPEG) == [True, True] and _temp_files() == []
        assert await OxydeStoredFile.objects.count() == 2
        assert "Copied to the bucket and checked: 2 files" in capsys.readouterr().out
        await old()

    async def test_again_it_sends_nothing(self, old, monkeypatch, capsys):
        await run("move")
        monkeypatch.setattr(S3, "put", None)

        assert await run("move") == 0
        assert "0 files" in (out := capsys.readouterr().out) and "Already there: 2." in out

    async def test_a_damaged_copy_is_sent_again(self, old, bucket):  # noqa: F811
        await run("move")
        bucket.write(_key(PNG), b"x" * len(PNG))

        assert await run("move") == 0 and bucket.read(_key(PNG)) == PNG

    async def test_a_damaged_file_on_the_disk_is_said_and_not_sent(self, old, bucket, capsys):  # noqa: F811
        BlobStore().path_for(_sha(PNG)).write_bytes(b"x" * len(PNG))

        assert await run("move") == 1
        assert bucket.keys() == [_key(JPEG)]
        assert f"{_sha(PNG)}: the file on the disk is damaged" in capsys.readouterr().out

    async def test_a_file_that_is_nowhere_is_named_by_its_ticket(self, old, bucket, capsys, test_issue):  # noqa: F811
        BlobStore().path_for(_sha(JPEG)).unlink()

        assert await run("move") == 1
        out = capsys.readouterr().out
        assert "Neither on the disk nor in the bucket:" in out and f"{test_issue.identifier}: shot.png" in out
        assert bucket.keys() == [_key(PNG)]

    async def test_a_file_nobody_uses_is_not_copied(self, old, bucket):  # noqa: F811
        await OxydeAttachment.objects.filter(sha256=_sha(JPEG)).delete()

        assert await run("move") == 0 and bucket.keys() == [_key(PNG)]

    async def test_an_outage_stops_it_and_it_can_go_on(self, old, bucket, monkeypatch, capsys):  # noqa: F811
        monkeypatch.setattr(attachment_move, "_GIVE_UP_AFTER", 1)
        with _storage_is(_down):
            assert await run("move") == 1
        assert "Run this again to go on" in capsys.readouterr().out and _on_disk(PNG, JPEG) == [True, True]

        assert await run("move") == 0 and len(bucket.keys()) == 2

    async def test_a_row_without_its_object_is_no_copy(self, old, bucket):  # noqa: F811
        """As when it was killed between the two."""
        with pytest.raises(StorageUnavailable), _storage_is(_down):
            await AttachmentService().bucket.put(
                BlobStore().path_for(_sha(PNG)), sha256=_sha(PNG), size=len(PNG))
        assert await OxydeStoredFile.objects.count() == 1

        assert await run("move") == 0 and len(bucket.keys()) == 2

    async def test_a_file_the_database_forgot_is_written_down_again(self, old, bucket):  # noqa: F811
        """After a backup from before the move was restored."""
        await run("move")
        await run("clear", yes=True)
        await OxydeStoredFile.objects.filter(sha256=_sha(PNG)).delete()
        await OxydeStoredFile.objects.filter(sha256=_sha(JPEG)).update(bucket="https://s3.example.com/old")
        await old()

        assert await run("move") == 0
        rows = await OxydeStoredFile.objects.all()
        assert {r.sha256 for r in rows} == {_sha(PNG), _sha(JPEG)}
        assert {r.bucket for r in rows} == {AttachmentService().bucket.name}

    @pytest.mark.parametrize("missing", [NAMES, NAMES[:1]])
    async def test_without_a_whole_bucket_it_does_nothing(self, old, settings_env, missing, capsys):  # noqa: F811
        settings_env(**{f"CHAOTIC_S3_{name}": "" for name in missing})

        assert await run("move") == 1 and await run("clear", yes=True) == 1
        assert "CHAOTIC_S3" in capsys.readouterr().out and _on_disk(PNG, JPEG) == [True, True]


class TestClear:
    async def test_the_disk_is_cleared_and_everything_opens(self, old, capsys):
        await run("move")
        await old()

        assert await run("clear", yes=True) == 0

        assert _on_disk(PNG, JPEG) == [False, False]
        assert "Deleted from the disk: 2 files" in capsys.readouterr().out
        await old()
        assert await run("clear", yes=True) == 0  # nothing left to do

    @pytest.mark.parametrize("answer, gone", [("y", True), ("", False), ("no", False), (EOFError, False)])
    async def test_it_asks(self, old, monkeypatch, answer, gone):
        await run("move")

        def ask(question):
            if answer is EOFError:
                raise EOFError
            return answer

        monkeypatch.setattr("builtins.input", ask)
        assert await run("clear") == 0
        assert _on_disk(PNG, JPEG) == [not gone, not gone]

    @pytest.mark.parametrize("how", ["not copied", "gone", "damaged", "outage"])
    async def test_one_file_not_in_the_bucket_and_nothing_is_deleted(self, old, bucket, how, capsys):  # noqa: F811
        if how != "not copied":
            await run("move")
        if how == "gone":
            bucket.delete(_key(PNG))
        if how == "damaged":
            bucket.write(_key(PNG), b"x" * len(PNG))
        if how == "outage":
            with _storage_is(_down):
                assert await run("clear", yes=True) == 1
        else:
            assert await run("clear", yes=True) == 1
        assert _on_disk(PNG, JPEG) == [True, True]
        assert "nothing was deleted" in capsys.readouterr().out

    async def test_not_while_the_server_still_reads_the_disk_alone(self, old, settings_env, capsys):  # noqa: F811
        await run("move")
        was = {f"CHAOTIC_S3_{name}": os.environ[f"CHAOTIC_S3_{name}"] for name in NAMES}
        settings_env(**dict.fromkeys(was, ""))
        say_which_bucket()  # it was started like this
        settings_env(**was)

        assert await run("clear", yes=True) == 1
        assert "Restart it" in capsys.readouterr().out and _on_disk(PNG, JPEG) == [True, True]

    async def test_nor_while_it_uses_another_bucket(self, old, settings_env):  # noqa: F811
        await run("move")
        settings_env(CHAOTIC_S3_BUCKET="other")
        say_which_bucket()
        settings_env(CHAOTIC_S3_BUCKET="files")

        assert await run("clear", yes=True) == 1 and _on_disk(PNG, JPEG) == [True, True]

    @pytest.mark.parametrize("change", ["marked", "let go"])
    async def test_what_changed_after_the_look_stays(self, old, monkeypatch, change):
        await run("move")

        def meanwhile(question):
            import asyncio
            import threading

            async def change_it():
                if change == "marked":
                    await OxydeStoredFile.objects.filter(sha256=_sha(PNG)).update(
                        deleting_at=get_now())
                else:
                    await OxydeAttachment.objects.filter(sha256=_sha(PNG)).delete()
            thread = threading.Thread(target=lambda: asyncio.run(change_it()))
            thread.start()
            thread.join()
            return "y"

        from datetime import datetime, timezone

        def get_now():
            return datetime.now(timezone.utc)

        monkeypatch.setattr("builtins.input", meanwhile)
        await run("clear")
        assert _on_disk(PNG, JPEG) == [True, False]


_STEPS = """
import asyncio, os, signal, sys
from pathlib import Path
from app.db import transactions
from app.services import attachment_move, attachment_bucket
from app.services.s3 import S3

step, seen = int(sys.argv[1]), 0

def killed_around(owner, name, is_async=True):
    real = getattr(owner, name)
    def count():
        global seen
        seen += 1
        if seen == step:
            os.kill(os.getpid(), signal.SIGKILL)
    if is_async:
        async def wrapped(*a, **k):
            count()
            done = await real(*a, **k)
            count()
            return done
    else:
        def wrapped(*a, **k):
            count()
            done = real(*a, **k)
            count()
            return done
    setattr(owner, name, wrapped)

killed_around(S3, "put")
killed_around(S3, "get")
killed_around(attachment_bucket.AttachmentBucket, "_expect")
killed_around(Path, "unlink", is_async=False)
sys.exit(asyncio.run(attachment_move.main(sys.argv[2:])))
"""


async def test_killed_at_any_step_no_file_is_in_neither_place(old, bucket):  # noqa: F811
    """As a process of its own, killed at each step in turn. After every
    kill all attachments open. Then it goes on and ends."""
    backend = Path(__file__).resolve().parents[1]
    store, kills = BlobStore(), 0
    for command in (["move"], ["clear", "--yes"]):
        for step in range(1, 100):
            ran = subprocess.run([sys.executable, "-c", _STEPS, str(step), *command], cwd=backend, env=os.environ,
                                 capture_output=True, text=True)
            await old()
            for data in (PNG, JPEG):
                assert store.path_for(_sha(data)).is_file() or bucket.read(_key(data)) == data
            if ran.returncode != -signal.SIGKILL:
                break
            kills += 1
        assert ran.returncode == 0, ran.stdout + ran.stderr
    assert kills > 12
    assert _on_disk(PNG, JPEG) == [False, False] and len(bucket.keys()) == 2
