"""Attachments in an S3-compatible bucket (CHT-2712), against a server that
runs here and checks signatures (moto). What an outage looks like is played
by an ``httpx.MockTransport``.
"""
import asyncio
import hashlib
import os
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import boto3
import httpx
import pytest
from moto import settings as moto_settings
from moto.core.authorization import ActionAuthenticatorMixin
from moto.s3.models import s3_backends
from moto.server import ThreadedMotoServer
from fastapi import HTTPException
from pydantic import ValidationError

from app.api import attachments as attachments_api
from app.config import Settings, get_settings
from app.db.transactions import atomic
from app.db.write_guard import system_work
from app.oxyde_models.attachment import OxydeAttachment
from app.oxyde_models.stored_file import OxydeStoredFile
from app.oxyde_models.user import OxydeUser
from app.services import attachment_bucket, s3
from app.services.attachment_bucket import AttachmentBucket
from app.services.attachment_service import ORPHAN_GRACE_SECONDS, AttachmentService, BlobStore
from app.services.s3 import S3, ObjectMissing, StorageUnavailable

from .mcp_principal import acting_as
from .test_attachments import JPEG, PNG, _blobs, _temp_files, _upload, settings_env  # noqa: F401 -- the fixture

pytestmark = pytest.mark.asyncio

SHA = hashlib.sha256(PNG).hexdigest()
KEY = f"{SHA[:2]}/{SHA}"
DAY = timedelta(days=1)
GRACE = timedelta(seconds=ORPHAN_GRACE_SECONDS)


@pytest.fixture(scope="session")
def storage():
    """An S3 server with one user, to whom alone it answers."""
    server = ThreadedMotoServer(ip_address="127.0.0.1", port=0, verbose=False)
    server.start()
    url = "http://%s:%s" % server.get_host_and_port()
    root = {"region_name": "us-east-1", "endpoint_url": url, "aws_access_key_id": "a", "aws_secret_access_key": "b"}
    iam = boto3.client("iam", **root)
    iam.create_user(UserName="chaotic")
    iam.put_user_policy(
        UserName="chaotic", PolicyName="files",
        PolicyDocument='{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Action":"s3:*","Resource":"*"}]}',
    )
    key = iam.create_access_key(UserName="chaotic")["AccessKey"]
    user = {**root, "aws_access_key_id": key["AccessKeyId"], "aws_secret_access_key": key["SecretAccessKey"]}
    boto3.client("s3", **root).create_bucket(Bucket="files")
    ActionAuthenticatorMixin.request_count = 0
    before, moto_settings.INITIAL_NO_AUTH_ACTION_COUNT = moto_settings.INITIAL_NO_AUTH_ACTION_COUNT, 0
    yield user
    moto_settings.INITIAL_NO_AUTH_ACTION_COUNT = before
    server.stop()


class Bucket:
    """The bucket as somebody else's client sees it."""

    def __init__(self, user):
        self._s3 = boto3.client("s3", **user)

    def keys(self):
        return sorted(o["Key"] for o in self._s3.list_objects_v2(Bucket="files").get("Contents", []))

    def read(self, key):
        return self._s3.get_object(Bucket="files", Key=key)["Body"].read()

    def write(self, key, data):
        self._s3.put_object(Bucket="files", Key=key, Body=data)

    def delete(self, key):
        self._s3.delete_object(Bucket="files", Key=key)

    @staticmethod
    def written(key, days_ago):
        """As if it had been written then, which no client can say."""
        (backend,) = (accounts["aws"] for accounts in s3_backends.values() if "files" in accounts["aws"].buckets)
        backend.buckets["files"].keys[key].last_modified = (
            datetime.now(timezone.utc) - days_ago * DAY).replace(tzinfo=None)


@pytest.fixture
def bucket(storage, settings_env, db):  # noqa: F811
    settings_env(
        CHAOTIC_S3_ENDPOINT=storage["endpoint_url"], CHAOTIC_S3_BUCKET="files",
        CHAOTIC_S3_ACCESS_KEY_ID=storage["aws_access_key_id"],
        CHAOTIC_S3_SECRET_ACCESS_KEY=storage["aws_secret_access_key"], CHAOTIC_S3_REGION="us-east-1",
    )
    bucket = Bucket(storage)
    yield bucket
    for key in bucket.keys():
        bucket.delete(key)


@pytest.fixture
def answers(monkeypatch):
    """Answer every call to the storage with this instead."""
    def _set(handler):
        monkeypatch.setattr(s3, "_transport", httpx.MockTransport(handler))
        return handler
    return _set


def _answer(status, body):
    """As it comes over a network, not already read."""
    async def pieces():
        yield body

    return httpx.Response(status, content=pieces())


def _down(request):
    raise httpx.ConnectError("no route")


@contextmanager
def _storage_is(handler):
    before, s3._transport = s3._transport, httpx.MockTransport(handler)
    try:
        yield
    finally:
        s3._transport = before


def _cached():
    cache = BlobStore().root / "cache"
    return sorted(p.name for p in cache.iterdir()) if cache.exists() else []


def _empty_cache():
    for name in _cached():
        (BlobStore().root / "cache" / name).unlink()


async def _content(client, headers, attachment, **more):
    return await client.get(attachment["url"], headers={**headers, **more})


async def _forgotten(bucket, sha=SHA, days=31):
    """Nobody has written or used it since."""
    bucket.written(f"{sha[:2]}/{sha}", days)
    await OxydeStoredFile.objects.filter(sha256=sha).update(last_used_at=datetime.now(timezone.utc) - days * DAY)


async def _row(sha=SHA):
    return await OxydeStoredFile.objects.filter(sha256=sha).first()


class TestSigning:
    async def test_the_signature_is_the_documented_one(self):
        """The GET Object example in Amazon S3's own Signature Version 4
        documentation."""
        signed = s3.authorization(
            "GET", httpx.URL("https://examplebucket.s3.amazonaws.com/test.txt"),
            {
                "host": "examplebucket.s3.amazonaws.com", "range": "bytes=0-9",
                "x-amz-content-sha256": hashlib.sha256(b"").hexdigest(), "x-amz-date": "20130524T000000Z",
            },
            key_id="AKIAIOSFODNN7EXAMPLE", secret="wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", region="us-east-1",
        )

        assert signed.endswith("Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41")

    async def test_a_wrong_secret_is_refused(self, storage, tmp_path):
        """So the storage these tests run against does check."""
        wrong = S3(storage["endpoint_url"], "files", storage["aws_access_key_id"], "wrong", "us-east-1")

        with pytest.raises(StorageUnavailable, match="403 SignatureDoesNotMatch"):
            await wrong.get(KEY, tmp_path / "x", sha256=SHA, size=len(PNG))

    async def test_the_secret_is_not_in_a_repr(self):
        assert "hush" not in repr(S3("https://s3.example.com", "files", "id", "hush"))
        settings = Settings(
            s3_endpoint="https://s3.example.com", s3_bucket="files", s3_access_key_id="id", s3_secret_access_key="hush",
        )
        assert "hush" not in repr(settings)


class TestUploadAndDownload:
    async def test_only_the_cache_is_on_disk(self, client, auth_headers, test_issue, bucket):
        uploaded = await _upload(client, auth_headers, test_issue.id, PNG)

        assert uploaded.status_code == 201
        assert bucket.keys() == [KEY] and bucket.read(KEY) == PNG
        assert _cached() == [SHA] and _temp_files() == []
        assert [p.parent.name for p in _blobs()] == ["cache"]

    async def test_a_file_comes_back_from_the_bucket(self, client, auth_headers, test_issue, bucket):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()

        served = await _content(client, auth_headers, uploaded)

        assert served.status_code == 200 and served.content == PNG
        assert served.headers["content-type"] == "image/png"
        assert _cached() == [SHA] and _temp_files() == []

    async def test_a_cached_file_needs_no_storage(self, client, auth_headers, test_issue, bucket, answers):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        answers(_down)

        assert (await _content(client, auth_headers, uploaded)).content == PNG

    async def test_a_copy_the_browser_has_is_not_fetched(self, client, auth_headers, test_issue, bucket, answers):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()
        answers(_down)

        assert (await _content(client, auth_headers, uploaded, **{"If-None-Match": f'"{SHA}"'})).status_code == 304

    async def test_a_large_file_makes_the_trip(self, client, auth_headers, test_issue, bucket):
        data = PNG + os.urandom(3 * 1024 * 1024)
        uploaded = (await _upload(client, auth_headers, test_issue.id, data)).json()
        _empty_cache()

        assert (await _content(client, auth_headers, uploaded)).content == data

    async def test_a_keyed_upload_is_stored_once(self, client, auth_headers, test_issue, bucket):
        headers = {**auth_headers, "Idempotency-Key": "one"}
        first = await _upload(client, headers, test_issue.id, PNG)
        with _storage_is(_down):
            again = await _upload(client, headers, test_issue.id, PNG)

        assert first.status_code == again.status_code == 201 and first.json() == again.json()

    @pytest.mark.parametrize("keyed", [True, False])
    async def test_somebody_signed_out_while_it_was_stored_attaches_nothing(
        self, client, auth_headers, test_issue, test_user, bucket, monkeypatch, keyed,
    ):
        put = S3.put

        async def deactivated_meanwhile(self, *args, **kwargs):
            await put(self, *args, **kwargs)
            await OxydeUser.objects.filter(id=test_user.id).update(is_active=False)

        monkeypatch.setattr(S3, "put", deactivated_meanwhile)
        headers = {**auth_headers, "Idempotency-Key": "one"} if keyed else auth_headers

        assert (await _upload(client, headers, test_issue.id, PNG)).status_code in (401, 403)
        assert await OxydeAttachment.objects.count() == 0

    async def test_so_does_somebody_deactivated_over_mcp(self, test_issue, test_user, bucket, monkeypatch):
        """Whose calls come straight to ``attach_file``."""
        put = S3.put

        async def deactivated_meanwhile(self, *args, **kwargs):
            await put(self, *args, **kwargs)
            await OxydeUser.objects.filter(id=test_user.id).update(is_active=False)

        async def chunks():
            yield PNG

        monkeypatch.setattr(S3, "put", deactivated_meanwhile)
        with acting_as(test_user), pytest.raises(HTTPException) as refused:
            await attachments_api.attach_file(test_issue.id, test_user, chunks())

        assert refused.value.status_code == 403 and await OxydeAttachment.objects.count() == 0

    async def test_many_readers_fetch_it_once(self, client, auth_headers, test_issue, bucket, answers):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()
        asked = []

        async def one(request):
            asked.append(request.method)
            await asyncio.sleep(0.05)
            return _answer(200, PNG)

        answers(one)
        served = await asyncio.gather(*(_content(client, auth_headers, uploaded) for _ in range(5)))

        assert [s.content for s in served] == [PNG] * 5 and asked == ["GET"]

    async def test_a_file_on_disk_from_before_still_opens(self, client, auth_headers, test_issue, settings_env, storage):  # noqa: F811, E501
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        settings_env(
            CHAOTIC_S3_ENDPOINT=storage["endpoint_url"], CHAOTIC_S3_BUCKET="files",
            CHAOTIC_S3_ACCESS_KEY_ID="x", CHAOTIC_S3_SECRET_ACCESS_KEY="x",
        )
        with _storage_is(_down):
            assert (await _content(client, auth_headers, uploaded)).content == PNG

    async def test_other_bytes_than_were_stored_are_not_served(self, client, auth_headers, test_issue, bucket):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()
        for other in (PNG[:-1], PNG + b"!", PNG[:-1] + b"!"):
            bucket.write(KEY, other)

            assert (await _content(client, auth_headers, uploaded)).status_code == 503
            assert _cached() == [] and _temp_files() == []


class TestOutage:
    async def test_an_upload_is_refused_and_can_be_sent_again(self, client, auth_headers, test_issue, bucket):
        headers = {**auth_headers, "Idempotency-Key": "one"}
        with _storage_is(_down):
            refused = await _upload(client, headers, test_issue.id, PNG)
        again = await _upload(client, headers, test_issue.id, PNG)

        assert refused.status_code == 503 and "retry-after" in refused.headers
        assert refused.json()["detail"]["error_code"] == "attachment_storage_unavailable"
        assert again.status_code == 201 and "idempotent-replayed" not in again.headers
        assert await OxydeAttachment.objects.count() == 1 and _temp_files() == []

    async def test_a_download_is_not_said_to_be_gone(self, client, auth_headers, test_issue, bucket):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()

        with _storage_is(_down):
            served = await _content(client, auth_headers, uploaded)
            others = await client.get(f"/api/issues/{test_issue.id}", headers=auth_headers)

        assert served.status_code == 503 and others.status_code == 200

    async def test_gone_is_only_what_the_storage_says_is_gone(self, client, auth_headers, test_issue, bucket, caplog):
        """A wrong bucket name is a 404 as well."""
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()

        def no_bucket(request):
            return _answer(404, b"<Error><Code>NoSuchBucket</Code></Error>")

        with _storage_is(no_bucket):
            assert (await _content(client, auth_headers, uploaded)).status_code == 503
        bucket.delete(KEY)
        gone = await _content(client, auth_headers, uploaded)

        assert gone.status_code == 410 and gone.json()["detail"]["error_code"] == "attachment_blob_missing"
        assert "should be in the bucket, and is not" in caplog.text

    async def test_a_bucket_whose_settings_were_removed_is_not_gone(
        self, client, auth_headers, test_issue, bucket, settings_env,  # noqa: F811
    ):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        settings_env(**{f"CHAOTIC_S3_{name}": "" for name in ("ENDPOINT", "BUCKET", "ACCESS_KEY_ID", "SECRET_ACCESS_KEY")})

        assert (await _content(client, auth_headers, uploaded)).status_code == 503

    async def test_a_moment_of_trouble_is_tried_again(self, tmp_path, answers):
        asked = []

        def second_time(request):
            asked.append(request.method)
            if len(asked) == 1:
                raise httpx.ReadError("reset")
            return _answer(503 if len(asked) == 3 else 200, PNG)

        answers(second_time)
        store = S3("https://s3.example.com", "files", "id", "secret")
        for name in ("a", "b"):
            await store.get(KEY, tmp_path / name, sha256=SHA, size=len(PNG))

        assert len(asked) == 4 and (tmp_path / "b").read_bytes() == PNG

    async def test_a_storage_that_never_answers_is_given_up_on(self, tmp_path, answers, monkeypatch):
        monkeypatch.setattr(s3, "TOTAL_SECONDS", 0.05)

        async def silence(request):
            await asyncio.sleep(5)

        answers(silence)
        with pytest.raises(StorageUnavailable, match="TimeoutError"):
            await S3("https://s3.example.com", "files", "id", "secret").get(KEY, tmp_path / "x", sha256=SHA, size=1)

    @pytest.mark.parametrize("what", ["download", "upload"])
    async def test_everybody_is_told_in_time(self, client, auth_headers, test_issue, bucket, answers, monkeypatch, what):
        """Not each after the one before."""
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()
        monkeypatch.setattr(s3, "TOTAL_SECONDS", 0.5)

        async def silence(request):
            await asyncio.sleep(20)

        answers(silence)
        started = time.monotonic()
        told = await asyncio.gather(*(
            _content(client, auth_headers, uploaded) if what == "download"
            else _upload(client, auth_headers, test_issue.id, PNG) for _ in range(5)
        ))

        assert [t.status_code for t in told] == [503] * 5 and time.monotonic() - started < 2

    async def test_a_reader_who_leaves_does_not_stop_the_others(
        self, client, auth_headers, test_issue, bucket, answers,
    ):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()
        asked = asyncio.Event()

        async def slow(request):
            asked.set()
            await asyncio.sleep(0.2)
            return _answer(200, PNG)

        answers(slow)
        first = asyncio.create_task(_content(client, auth_headers, uploaded))
        await asked.wait()
        second = asyncio.create_task(_content(client, auth_headers, uploaded))
        await asyncio.sleep(0.05)
        first.cancel()

        assert (await second).content == PNG

    async def test_another_bucket_in_the_settings_is_not_gone(
        self, client, auth_headers, test_issue, bucket, monkeypatch,
    ):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()
        await OxydeStoredFile.objects.filter(sha256=SHA).update(bucket="https://s3.example.com/old")
        bucket.delete(KEY)
        assert (await _content(client, auth_headers, uploaded)).status_code == 503

        with _storage_is(_down):  # storing it here fails: it is still only there
            await _upload(client, auth_headers, test_issue.id, PNG)
        assert (await _content(client, auth_headers, uploaded)).status_code == 503

        await _upload(client, auth_headers, test_issue.id, PNG)
        assert (await _row()).bucket == AttachmentService().bucket.name
        assert (await _content(client, auth_headers, uploaded)).content == PNG

    async def test_no_call_is_made_inside_a_transaction(self, db):
        store = S3("https://s3.example.com", "files", "id", "secret")
        for call in (store.delete(KEY), AttachmentBucket(store, BlobStore().root).get(sha256=SHA, size=1)):
            with pytest.raises(RuntimeError, match="inside a transaction"):
                async with atomic():
                    await call

    async def test_a_full_disk_is_not_a_missing_file(self, client, auth_headers, test_issue, bucket, monkeypatch):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        _empty_cache()

        async def full(self, path, sha256):
            raise OSError(28, "No space left on device")

        monkeypatch.setattr(attachment_bucket.AttachmentBucket, "keep", full)

        assert (await _content(client, auth_headers, uploaded)).status_code == 503
        # Attached and in the bucket, if not in the cache.
        assert (await _upload(client, auth_headers, test_issue.id, JPEG)).status_code == 201
        assert _temp_files() == []


class TestSweep:
    async def _sweep(self):
        return await AttachmentService().sweep_orphans()

    async def test_a_deleted_file_goes_after_the_grace(self, client, auth_headers, test_issue, bucket):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        await _forgotten(bucket)
        assert (await self._sweep()).blobs_deleted == 0  # in use, however old
        await client.delete(f"/api/attachments/{uploaded['id']}", headers=auth_headers)

        kept = await self._sweep()
        assert kept.blobs_deleted == 0 and bucket.keys() == [KEY]  # the grace starts at the delete

        await _forgotten(bucket)
        swept = await self._sweep()
        assert swept.deleted == [SHA] and swept.bytes_freed == len(PNG)
        assert bucket.keys() == [] and _cached() == [] and await _row() is None

    @pytest.mark.parametrize("what", ["issue", "clear"])
    async def test_letting_go_starts_the_grace(self, client, auth_headers, test_issue, test_project, bucket, what):
        await _upload(client, auth_headers, test_issue.id, PNG)
        await _forgotten(bucket)
        if what == "issue":
            await client.delete(f"/api/issues/{test_issue.id}", headers=auth_headers)
        else:
            await client.patch(f"/api/issues/{test_issue.id}", json={"status": "canceled"}, headers=auth_headers)
            await AttachmentService().clear_closed(test_project, datetime.now(timezone.utc) + DAY, dry_run=False)

        assert await OxydeAttachment.objects.count() == 0
        assert (await _row()).last_used_at > datetime.now(timezone.utc) - DAY

    async def test_a_refused_row_leaves_an_orphan(self, client, auth_headers, test_issue, bucket):
        async def fails(**_):
            raise RuntimeError("no")

        with patch.object(OxydeAttachment.objects, "create", fails), pytest.raises(RuntimeError):
            await _upload(client, auth_headers, test_issue.id, PNG)
        assert bucket.keys() == [KEY] and _cached() == [] and _temp_files() == []

        await _forgotten(bucket)
        assert (await self._sweep()).deleted == [SHA] and bucket.keys() == []

    async def test_what_the_table_does_not_know_is_never_touched(self, bucket):
        bucket.write("somebody/elses", b"x")

        await self._sweep()

        assert bucket.keys() == ["somebody/elses"]

    async def test_a_deletion_that_failed_is_tried_again(self, client, auth_headers, test_issue, bucket):
        await _orphan(client, auth_headers, test_issue, bucket)
        with patch.object(S3, "delete", side_effect=StorageUnavailable("lost")):
            assert (await self._sweep()).blobs_deleted == 0
        assert (await _row()).deleting_at is not None

        assert (await self._sweep()).blobs_deleted == 0  # the first may still be on its way
        await _begun_long_ago()
        assert (await self._sweep()).deleted == [SHA] and bucket.keys() == []

    async def test_every_orphan_goes(self, bucket):
        await _orphans(5)

        assert (await self._sweep()).blobs_deleted == 5

    async def test_one_that_may_not_be_deleted_does_not_hold_up_the_rest(self, bucket, caplog):
        await _orphans(4)

        def locked(request):
            if request.method == "DELETE" and request.url.path.endswith(f"{1:064x}"):
                return _answer(403, b"<Error><Code>AccessDenied</Code></Error>")
            return _answer(404, b"<Error><Code>NoSuchKey</Code></Error>")

        with _storage_is(locked):
            assert (await self._sweep()).blobs_deleted == 3
        assert "refused to delete 1 file(s)" in caplog.text and "403 AccessDenied" in caplog.text
        assert (await _row(f"{1:064x}")).deleting_at is None  # and may be attached again

    async def test_an_outage_ends_the_sweep_at_once(self, bucket):
        await _orphans(4)
        asked = []

        def down(request):
            asked.append(request.url.path)
            _down(request)

        with _storage_is(down):
            await self._sweep()
        assert len(set(asked)) == 1

    @pytest.mark.parametrize("marked", [False, True])
    async def test_a_file_attached_since_the_backup_outlives_a_restore(
        self, client, auth_headers, test_issue, bucket, marked,
    ):
        """The backup knows it as long let go, or being deleted. The
        database it replaced has an attachment that needs it."""
        await _orphan(client, auth_headers, test_issue, bucket)
        bucket.written(KEY, days_ago=3)  # attached again, in that database
        if marked:
            await _begun_long_ago()

        assert (await self._sweep()).blobs_deleted == 0
        row = await _row()
        assert bucket.keys() == [KEY] and row.deleting_at is None
        assert row.last_used_at > datetime.now(timezone.utc) - DAY

    async def test_a_marked_file_that_has_an_attachment_is_kept(self, client, auth_headers, test_issue, bucket):
        await _upload(client, auth_headers, test_issue.id, PNG)
        await _forgotten(bucket)
        await _begun_long_ago()

        assert (await self._sweep()).blobs_deleted == 0
        assert bucket.keys() == [KEY] and (await _row()).deleting_at is None

    async def test_a_storage_that_gives_no_date_deletes_nothing(self, client, auth_headers, test_issue, bucket):
        await _orphan(client, auth_headers, test_issue, bucket)

        with _storage_is(lambda request: _answer(200, b"x")):
            assert (await self._sweep()).blobs_deleted == 0

    @pytest.mark.parametrize("zone", ["GMT", "-0000"])
    async def test_a_date_in_either_form(self, answers, zone):
        answers(lambda request: httpx.Response(
            200, headers={"last-modified": f"Fri, 25 Dec 2026 10:00:00 {zone}"}, stream=httpx.ByteStream(b"x")))

        written = await S3("https://s3.example.com", "files", "id", "secret").modified_at(KEY)

        assert written == datetime(2026, 12, 25, 10, tzinfo=timezone.utc)

    async def test_another_buckets_files_are_left_alone(self, bucket):
        await _orphans(1, bucket="https://s3.example.com/old")

        assert (await self._sweep()).blobs_deleted == 0 and await OxydeStoredFile.objects.count() == 1


async def _orphan(client, headers, issue, bucket):
    """A file nobody has used for longer than the grace."""
    uploaded = (await _upload(client, headers, issue.id, PNG)).json()
    await client.delete(f"/api/attachments/{uploaded['id']}", headers=headers)
    await _forgotten(bucket)


async def _orphans(count, bucket=None):
    """Known to the table only."""
    long_ago = datetime.now(timezone.utc) - GRACE - DAY
    for n in range(count):
        await OxydeStoredFile.objects.create(
            sha256=f"{n:064x}", size=1, last_used_at=long_ago, bucket=bucket or AttachmentService().bucket.name,
        )


async def _begun_long_ago():
    await OxydeStoredFile.objects.filter(sha256=SHA).update(deleting_at=datetime.now(timezone.utc) - DAY)


class TestSweepAgainstUpload:
    """The same bytes, attached again as the sweep deletes them."""

    async def test_an_upload_during_the_deletion_stores_its_own(
        self, client, auth_headers, test_issue, bucket, monkeypatch,
    ):
        await _orphan(client, auth_headers, test_issue, bucket)
        deleting, go_on = asyncio.Event(), asyncio.Event()
        delete = S3.delete

        async def slow(self, key):
            deleting.set()
            await go_on.wait()
            await delete(self, key)

        monkeypatch.setattr(S3, "delete", slow)
        sweep = asyncio.create_task(AttachmentService().sweep_orphans())
        await deleting.wait()
        upload = asyncio.create_task(_upload(client, auth_headers, test_issue.id, PNG))
        await asyncio.sleep(0.05)
        assert not upload.done()
        go_on.set()

        assert (await sweep).blobs_deleted == 1 and (await upload).status_code == 201
        assert bucket.keys() == [KEY] and (await _row()).deleting_at is None

    async def test_an_upload_on_its_way_is_not_swept(self, client, auth_headers, test_issue, bucket, monkeypatch):
        await _orphan(client, auth_headers, test_issue, bucket)
        attach = AttachmentService.attach

        async def swept_first(self, *args, **kwargs):
            assert (await AttachmentService().sweep_orphans()).blobs_deleted == 0
            return await attach(self, *args, **kwargs)

        monkeypatch.setattr(AttachmentService, "attach", swept_first)

        assert (await _upload(client, auth_headers, test_issue.id, PNG)).status_code == 201
        assert bucket.keys() == [KEY]

    async def test_attached_again_between_the_look_and_the_lock(
        self, client, auth_headers, test_issue, bucket, monkeypatch,
    ):
        await _orphan(client, auth_headers, test_issue, bucket)
        begin = attachment_bucket.AttachmentBucket._begin

        async def attached_after_the_look(sha256, cutoff, **kwargs):
            await OxydeAttachment.objects.create(
                issue_id=test_issue.id, sha256=sha256, size=len(PNG), content_type="image/png", filename="x",
            )
            return await begin(sha256, cutoff, **kwargs)

        monkeypatch.setattr(attachment_bucket.AttachmentBucket, "_begin", staticmethod(attached_after_the_look))

        assert (await AttachmentService().sweep_orphans()).blobs_deleted == 0
        assert bucket.keys() == [KEY]

    async def test_an_upload_after_a_failed_deletion(self, client, auth_headers, test_issue, bucket):
        await _orphan(client, auth_headers, test_issue, bucket)
        with patch.object(S3, "delete", side_effect=StorageUnavailable("lost")):
            await AttachmentService().sweep_orphans()

        too_soon = await _upload(client, auth_headers, test_issue.id, PNG)
        await _begun_long_ago()
        later = await _upload(client, auth_headers, test_issue.id, PNG)

        assert too_soon.status_code == 503 and later.status_code == 201
        assert bucket.keys() == [KEY] and (await _row()).deleting_at is None

    async def test_a_file_that_went_while_it_was_attached_is_refused(
        self, client, auth_headers, test_issue, bucket, monkeypatch,
    ):
        attach = AttachmentService.attach

        async def gone_first(self, *args, **kwargs):
            with system_work("somebody else"):
                await OxydeStoredFile.objects.filter(sha256=SHA).delete()
            return await attach(self, *args, **kwargs)

        monkeypatch.setattr(AttachmentService, "attach", gone_first)

        assert (await _upload(client, auth_headers, test_issue.id, PNG)).status_code == 503
        assert await OxydeAttachment.objects.count() == 0


    async def test_the_same_new_file_twice_at_once(self, client, auth_headers, test_issue, bucket):
        both = await asyncio.gather(*(_upload(client, auth_headers, test_issue.id, PNG) for _ in range(2)))

        assert [b.status_code for b in both] == [201, 201] and bucket.keys() == [KEY]
        assert await OxydeAttachment.objects.count() == 2 and await OxydeStoredFile.objects.count() == 1

    async def test_a_deletion_that_landed_unanswered(self, client, auth_headers, test_issue, bucket, monkeypatch):
        await _orphan(client, auth_headers, test_issue, bucket)
        delete = S3.delete

        async def unanswered(self, key):
            await delete(self, key)
            raise StorageUnavailable("no answer")

        with monkeypatch.context() as m:
            m.setattr(S3, "delete", unanswered)
            assert (await AttachmentService().sweep_orphans()).blobs_deleted == 0
        assert bucket.keys() == [] and (await _row()).deleting_at is not None

        await _begun_long_ago()
        assert (await _upload(client, auth_headers, test_issue.id, PNG)).status_code == 201
        assert bucket.keys() == [KEY] and (await _row()).deleting_at is None

    @pytest.mark.parametrize("where", ["_expect", "put"])
    async def test_an_upload_cut_off_leaves_an_orphan_at_most(
        self, client, auth_headers, test_issue, bucket, monkeypatch, where,
    ):
        owner = AttachmentBucket if where == "_expect" else S3
        done = getattr(owner, where)

        async def cut_off(self, *args, **kwargs):
            await done(self, *args, **kwargs)
            raise asyncio.CancelledError

        with monkeypatch.context() as m:
            m.setattr(owner, where, cut_off)
            with pytest.raises(BaseException):
                await _upload(client, auth_headers, test_issue.id, PNG)
        assert await _row() is not None and await OxydeAttachment.objects.count() == 0 and _temp_files() == []
        assert (await _upload(client, auth_headers, test_issue.id, PNG)).status_code == 201


class TestCache:
    async def test_a_damaged_file_is_fetched_again(self, client, auth_headers, test_issue, bucket):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        (BlobStore().root / "cache" / SHA).write_bytes(b"")

        assert (await _content(client, auth_headers, uploaded)).content == PNG

    async def test_a_file_the_server_may_not_touch_is_fetched_again(
        self, client, auth_headers, test_issue, bucket,
    ):
        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()

        utime, refused = os.utime, []

        def once(path, *args):
            if not refused:
                refused.append(path)
                raise PermissionError(path)
            return utime(path, *args)

        with patch("os.utime", once):
            assert (await _content(client, auth_headers, uploaded)).content == PNG

    async def test_a_file_read_since_the_look_stays(self, client, auth_headers, test_issue, bucket):
        await _upload(client, auth_headers, test_issue.id, PNG)
        path = BlobStore().root / "cache" / SHA
        (path.parent / "lost+found").mkdir()  # which is no file of ours
        os.utime(path.parent / "lost+found", (0, 0))
        os.utime(path, (1, 1))
        scandir = os.scandir

        def read_after_the_look(where):
            entries = list(scandir(where))
            for entry in entries:
                entry.stat(follow_symlinks=False)  # which it remembers
            os.utime(path)
            return entries

        with patch("os.scandir", read_after_the_look):
            AttachmentService().bucket._make_room(0)

        assert path.exists()

    async def test_the_least_recently_read_goes_first(self, client, auth_headers, test_issue, bucket, settings_env):  # noqa: F811, E501
        settings_env(CHAOTIC_ATTACHMENT_CACHE_BYTES=2 * len(PNG) + 10)
        shas = []
        for minutes_ago, end in ((5, b"1"), (9, b"2")):  # the second was read longest ago
            shas.append(hashlib.sha256(PNG + end).hexdigest())
            await _upload(client, auth_headers, test_issue.id, PNG + end)
            os.utime(BlobStore().root / "cache" / shas[-1], (time.time() - 60 * minutes_ago,) * 2)

        await _upload(client, auth_headers, test_issue.id, JPEG)

        assert _cached() == sorted([shas[0], hashlib.sha256(JPEG).hexdigest()])

    async def test_one_just_read_stays(self, client, auth_headers, test_issue, bucket, settings_env):  # noqa: F811
        settings_env(CHAOTIC_ATTACHMENT_CACHE_BYTES=0)

        uploaded = (await _upload(client, auth_headers, test_issue.id, PNG)).json()

        assert _cached() == [SHA] and (await _content(client, auth_headers, uploaded)).content == PNG


class TestSettings:
    ALL = {
        "s3_endpoint": "https://s3.example.com", "s3_bucket": "files", "s3_access_key_id": "id",
        "s3_secret_access_key": "secret",
    }

    async def test_without_them_files_are_on_disk(self, client, auth_headers, test_issue):
        await _upload(client, auth_headers, test_issue.id, PNG)

        assert _blobs() == [BlobStore().path_for(SHA)] and await OxydeStoredFile.objects.count() == 0

    @pytest.mark.parametrize("missing", list(ALL))
    async def test_some_of_them_are_not_enough(
        self, client, auth_headers, test_issue, missing, settings_env,  # noqa: F811
    ):
        """The server runs, and files on the disk open. No new one goes there."""
        old = (await _upload(client, auth_headers, test_issue.id, JPEG)).json()
        settings_env(**{f"CHAOTIC_{name.upper()}": "" if name == missing else value for name, value in self.ALL.items()})
        assert get_settings().s3_missing == [f"CHAOTIC_{missing.upper()}"]

        refused = await _upload(client, auth_headers, test_issue.id, PNG)

        assert refused.status_code == 503
        assert await OxydeStoredFile.objects.count() == 0 and _blobs() == [BlobStore().path_for(old["sha256"])]
        assert (await _content(client, auth_headers, old)).content == JPEG
        assert (await client.get("/health")).status_code == 200
        await AttachmentService().sweep_orphans()

    async def test_a_region_alone_is_no_bucket(self):
        assert not Settings(s3_region="eu-west-1").s3_wanted and Settings().s3_missing == []

    @pytest.mark.parametrize("wrong", [
        {"s3_endpoint": "s3.example.com"}, {"s3_endpoint": "https://s3.example.com/files"},
        {"s3_endpoint": "https://id:secret@s3.example.com"}, {"s3_endpoint": "ftp://s3.example.com"},
        {"s3_bucket": "files/more"}, {"s3_bucket": "../x"}, {"s3_endpoint": "https://s3.example.com:99999"},
        {"s3_region": "ici là"}, {"s3_access_key_id": "clé"}, {"s3_secret_access_key": "a b"},
    ])
    async def test_a_wrong_one_is_refused_without_showing_the_secret(self, wrong):
        with pytest.raises(ValidationError) as refused:
            Settings(**{"s3_secret_access_key": "secret", **self.ALL, **wrong})
        assert "secret'" not in str(refused.value) and "input_value" not in str(refused.value)

    async def test_off_and_on_again(self, client, auth_headers, test_issue, bucket, settings_env, storage):  # noqa: F811
        first = (await _upload(client, auth_headers, test_issue.id, PNG)).json()
        settings_env(**{name.upper().replace("S3_", "CHAOTIC_S3_", 1): "" for name in self.ALL})
        second = (await _upload(client, auth_headers, test_issue.id, JPEG)).json()
        assert bucket.keys() == [KEY]
        settings_env(
            CHAOTIC_S3_ENDPOINT=storage["endpoint_url"], CHAOTIC_S3_BUCKET="files",
            CHAOTIC_S3_ACCESS_KEY_ID=storage["aws_access_key_id"],
            CHAOTIC_S3_SECRET_ACCESS_KEY=storage["aws_secret_access_key"],
        )
        _empty_cache()

        assert (await _content(client, auth_headers, first)).content == PNG
        assert (await _content(client, auth_headers, second)).content == JPEG


async def test_a_missing_object_can_be_deleted(bucket, storage, tmp_path):
    store = S3(
        storage["endpoint_url"], "files", storage["aws_access_key_id"], storage["aws_secret_access_key"], "us-east-1",
    )

    await store.delete(KEY)
    with pytest.raises(ObjectMissing):
        await store.get(KEY, tmp_path / "x", sha256=SHA, size=1)
