"""`chaotic system backup` must be WAL-safe (CHT-1207).

The server runs SQLite in WAL mode. Committed transactions sit in
`chaotic.db-wal` until a checkpoint, so copying `chaotic.db` while the
server is up produced backups missing recent writes, and restoring a
copy next to a stale WAL would replay that WAL onto the restored file.
"""
import contextlib
import hashlib
import io
import os
import re
import shutil
import signal
import sqlite3
import subprocess
import sys
import tarfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

from unittest.mock import patch

import pytest
from click.testing import CliRunner

from cli.server_ops import ServerOps
from cli import upgrade
from cli import system

# The real readers, before any fixture stubs them (test_a_real_unit_file_is_read).
_REAL_SERVICE_FILE_ENV = system._service_file_env
_REAL_DROPIN_ENV = system._dropin_env


@pytest.fixture
def live_db(tmp_path, monkeypatch):
    """A WAL-mode database with committed rows still sitting in the WAL
    (the writer connection stays open, so nothing checkpoints)."""
    db = tmp_path / "chaotic.db"
    monkeypatch.setattr(system, "DATA_DIR", tmp_path)
    monkeypatch.setattr(system, "DATABASE_PATH", db)
    monkeypatch.setattr(system, "is_service_running", lambda: False)
    # Nothing on this machine says where the attachments live (CHT-2062):
    # no drop-in, no service file, no server.json settings, no backend/.env.
    monkeypatch.setattr(system, "_dropin_env", lambda: {})
    monkeypatch.setattr(system, "_service_file_env", lambda: None)
    monkeypatch.setattr(system, "load_server_json", lambda: {})
    monkeypatch.setattr(system, "PROJECT_DIR", tmp_path / "server")
    writer = sqlite3.connect(db)
    writer.execute("PRAGMA journal_mode=WAL")
    writer.execute("CREATE TABLE issues (id INTEGER PRIMARY KEY, title TEXT)")
    writer.executemany("INSERT INTO issues (title) VALUES (?)", [(f"issue {i}",) for i in range(50)])
    writer.commit()
    yield db, writer
    writer.close()


def _count(path):
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
    try:
        return conn.execute("SELECT count(*) FROM issues").fetchone()[0]
    finally:
        conn.close()


class TestCreateBackup:
    def test_backup_includes_rows_still_in_the_wal(self, live_db):
        db, writer = live_db
        wal = db.with_name("chaotic.db-wal")
        assert wal.exists() and wal.stat().st_size > 0, "precondition: writes are in the WAL"

        backup = system.create_backup()

        assert backup is not None and backup.parent == db.parent
        assert _count(backup) == 50
        # The backup is one self-contained file with no sidecars of its own.
        assert not backup.with_name(backup.name + "-wal").exists()

    def test_backup_is_consistent_while_a_writer_keeps_going(self, live_db):
        db, writer = live_db
        backup = system.create_backup()
        writer.execute("INSERT INTO issues (title) VALUES ('after')")
        writer.commit()
        assert _count(backup) == 50
        assert _count(db) == 51

    def test_no_database_means_no_backup(self, tmp_path, monkeypatch):
        monkeypatch.setattr(system, "DATA_DIR", tmp_path)
        monkeypatch.setattr(system, "DATABASE_PATH", tmp_path / "chaotic.db")
        assert system.create_backup() is None

    def test_corrupt_source_is_not_reported_as_a_backup(self, tmp_path, monkeypatch):
        db = tmp_path / "chaotic.db"
        db.write_bytes(b"SQLite format 3\x00" + b"\x00" * 4000)  # a header and garbage
        monkeypatch.setattr(system, "DATA_DIR", tmp_path)
        monkeypatch.setattr(system, "DATABASE_PATH", db)
        with pytest.raises(system.BackupError):
            system.create_backup()
        assert list(tmp_path.glob("chaotic.db.backup-*")) == [], "no half-written backup left behind"

    def test_locked_source_fails_within_the_timeout_instead_of_hanging(self, tmp_path, monkeypatch):
        """The backup API retries a locked source forever. A rollback-journal
        database held by an exclusive writer must fail loudly, not hang."""
        db = tmp_path / "chaotic.db"
        monkeypatch.setattr(system, "DATA_DIR", tmp_path)
        monkeypatch.setattr(system, "DATABASE_PATH", db)
        setup = sqlite3.connect(db)
        setup.execute("PRAGMA journal_mode=DELETE")
        setup.execute("CREATE TABLE t (x)")
        setup.commit()
        setup.close()
        holder = sqlite3.connect(db, isolation_level=None)
        holder.execute("BEGIN EXCLUSIVE")
        try:
            with pytest.raises(system.BackupError, match="locked"):
                system.create_backup(timeout=0.5)
        finally:
            holder.close()
        assert list(tmp_path.glob("chaotic.db.backup-*")) == []


# Backs up the database of the directory it is given, and kills itself at
# the named moment, as a power cut or the out-of-memory killer would.
_KILLED = """
import os, signal, sys
from pathlib import Path
from cli import system

home, moment = Path(sys.argv[1]), sys.argv[2]
system.DATA_DIR, system.DATABASE_PATH = home, home / "chaotic.db"
system.attachments_dir = lambda: home / "attachments"


def die(*a, **k):
    os.kill(os.getpid(), signal.SIGKILL)


if moment == "copying":
    calls = iter(range(100))
    real, system.time.monotonic = system.time.monotonic, lambda: die() if next(calls) > 5 else real()
elif moment == "archiving":
    system.tarfile.open = die
else:
    real_replace = os.replace
    os.replace = lambda src, dst: die() if "attachments" not in str(dst) else real_replace(src, dst)
system.create_backup()
"""


class TestACutOffBackup:
    """CHT-2397: a backup that was killed halfway is not one."""

    @pytest.fixture
    def big_db(self, live_db):
        db, writer = live_db
        writer.executemany("INSERT INTO issues (title) VALUES (?)", [("x" * 4000,)] * 4000)
        writer.commit()
        (db.parent / "attachments").mkdir()
        return db

    @pytest.mark.parametrize("moment", ["copying", "archiving", "naming"])
    def test_killed_it_is_not_listed_and_the_next_one_clears_it_away(self, big_db, moment):
        killed = subprocess.run([sys.executable, "-c", _KILLED, str(big_db.parent), moment],
                                env={**os.environ, "PYTHONPATH": os.pathsep.join(sys.path)})
        assert killed.returncode == -signal.SIGKILL
        left = {p.name for p in big_db.parent.glob("*backup*")}
        assert any(name.startswith("chaotic.db.unfinished-backup-") for name in left)
        assert system.list_backups() == []
        assert not list(big_db.parent.glob("chaotic.db.backup-*")), "an older CLI lists by this pattern"

        backup = system.create_backup()

        assert system.list_backups() == [backup] and _count(backup) == 4050
        assert not [p for p in big_db.parent.iterdir() if "unfinished" in p.name or p.name.endswith(".partial")]
        assert list(big_db.parent.glob("attachments.backup-*")) == [system.attachments_backup_for(backup)]

    @pytest.mark.parametrize("named, left", [("attachments", 0), ("chaotic", 1)])
    def test_interrupted_just_after_a_name_was_given(self, big_db, named, left):
        """The archive goes with its backup: neither is left, or both are."""
        real = os.replace

        def replace(src, dst):
            real(src, dst)
            if Path(dst).name.startswith(named):
                raise KeyboardInterrupt

        with patch("cli.system.os.replace", side_effect=replace), pytest.raises(KeyboardInterrupt):
            system.create_backup()
        assert len(system.list_backups()) == len(list(big_db.parent.glob("attachments.backup-*"))) == left
        assert not list(big_db.parent.glob("*unfinished*"))

    @pytest.mark.parametrize("clearing", ["after a kill", "after an error"])
    def test_killed_while_clearing_the_archive_is_not_forgotten(self, big_db, clearing):
        stamp, real = "20260101-000000", Path.unlink

        def killed(path, **kwargs):
            real(path, **kwargs)
            raise SystemExit  # nothing after the first deletion

        if clearing == "after a kill":
            for name in ("chaotic.db.unfinished-backup-", "attachments.backup-"):
                big_db.with_name(name + stamp + (".tar" if name.startswith("att") else "")).touch()
            with patch.object(Path, "unlink", killed), pytest.raises(SystemExit):
                system._clear_unfinished_backups()
        else:
            real_replace = os.replace
            with patch("cli.system.os.replace", side_effect=lambda src, dst: real_replace(src, dst) if "attachments" in str(dst)
                       else (_ for _ in ()).throw(OSError(5, "I/O error"))), \
                    patch.object(Path, "unlink", killed), pytest.raises(SystemExit):
                system.create_backup()
        assert not list(big_db.parent.glob("attachments.backup-*"))
        assert list(big_db.parent.glob("chaotic.db.unfinished-*"))

    def test_the_archive_of_a_whole_backup_stays(self, big_db):
        whole = system.create_backup()
        big_db.with_name("chaotic.db.unfinished-backup-" + whole.name.removeprefix("chaotic.db.backup-")).touch()
        system.create_backup()
        assert system.attachments_backup_for(whole).exists()

    @pytest.fixture
    def from_an_older_cli(self, live_db):
        """What one leaves when it is killed: no first page, and a journal."""
        db, _ = live_db
        half = db.with_name("chaotic.db.backup-20260101-000000")
        half.write_bytes(b"\0" * 8192)
        half.with_name(half.name + "-journal").write_bytes(b"\0" * 512)
        return half

    def test_one_an_older_cli_left_is_not_listed_and_is_cleared_away(self, from_an_older_cli):
        assert system.list_backups() == []
        backup = system.create_backup()
        assert system.list_backups() == [backup]
        assert not from_an_older_cli.exists()
        assert not from_an_older_cli.with_name(from_an_older_cli.name + "-journal").exists()

    def test_what_only_looks_odd_is_left_alone(self, live_db):
        """Someone's own file, and a backup someone has open."""
        db, _ = live_db
        own = db.with_name("chaotic.db.backup-before-the-move.gz")
        own.write_bytes(b"\x1f\x8b compressed")
        opened = system.create_backup()
        opened.with_name(opened.name + "-journal").write_bytes(b"\0" * 512)
        system.create_backup()
        assert own.exists() and opened.exists() and len(system.list_backups()) == 3

    @pytest.mark.parametrize("damage", ["no first page", "cut short", "empty", "empty with a journal"])
    def test_a_damaged_backup_never_replaces_the_database(self, big_db, capsys, damage):
        backup = system.create_backup()
        whole = backup.read_bytes()
        if damage == "no first page":
            backup.write_bytes(b"\0" * 4096 + whole[4096:])
        elif damage == "cut short":
            backup.write_bytes(whole[:len(whole) // 2])
        else:
            backup.write_bytes(b"")
            assert system.list_backups() == [], "nor may it count as one of those to keep"
            if damage == "empty with a journal":
                backup.with_name(backup.name + "-journal").write_bytes(b"\0" * 512)

        assert system.restore_backup(backup) is False

        assert "Your database was not touched" in capsys.readouterr().out.replace("\n", " ")
        assert _count(big_db) == 4050, "with what is still in its WAL"
        assert not list(big_db.parent.glob("chaotic.db.restoring*"))


    @pytest.mark.parametrize("lines, damage", [
        (["{fts}"], None),
        (["ok"], None),
        (["{fts}", "row 3 missing from index ix"], "row 3 missing from index ix"),
        (["malformed inverted index for FTS5 table main.issue_search"], "malformed inverted index for FTS5 table main.issue_search"),
    ])
    def test_a_search_table_sqlite_cannot_check_is_not_damage(self, monkeypatch, tmp_path, lines, damage):
        """SQLite 3.44.0 to 3.45.0 say this of every good read-only file with a full-text table (CHT-2566)."""
        fts = ("unable to validate the inverted index for FTS5 table main.issue_search: "
               "attempt to write a readonly database")

        class Connection:
            def execute(self, _):
                return [(line.format(fts=fts),) for line in lines]

            def close(self):
                pass
        monkeypatch.setattr(system.sqlite3, "connect", lambda *_, **__: Connection())
        assert system._damage(tmp_path / "x.db") == damage


class TestABackupIsOnDiskBeforeItHasItsName:
    def test_first_the_file_then_the_name_then_the_directory(self, live_db, monkeypatch):
        db, _ = live_db
        did = []
        fsync, replace = os.fsync, os.replace
        monkeypatch.setattr(system.os, "fsync", lambda fd: did.append(
            "directory" if os.path.isdir(f"/dev/fd/{fd}") else "file") or fsync(fd))
        monkeypatch.setattr(system.os, "replace", lambda a, b: did.append("name") or replace(a, b))
        system.create_backup(attachments=False)
        assert did == ["file", "name", "directory"]

    def test_without_its_name_it_leaves_no_archive_either(self, live_db, monkeypatch):
        db, _ = live_db
        (db.parent / "attachments").mkdir()
        replace = os.replace

        def no_name(a, b):
            if "unfinished" in str(a):
                raise OSError("disk")
            replace(a, b)
        monkeypatch.setattr(system.os, "replace", no_name)
        with pytest.raises(system.BackupError, match="disk"):
            system.create_backup()
        assert not list(db.parent.glob("*backup*"))


class TestBackupsInTheSameSecond:
    """CHT-2449: one never replaces another."""

    def test_each_has_its_own_name(self, live_db, monkeypatch):
        _, writer = live_db
        monkeypatch.setattr(system.time, "time", lambda: 1767225599.5)
        backups = []
        for _ in range(2):
            backups.append(system.create_backup(attachments=False))
            writer.execute("DELETE FROM issues")
            writer.commit()
        assert [b.name for b in backups] == [
            "chaotic.db.backup-20251231-235959", "chaotic.db.backup-20260101-000000"]
        assert [_count(b) for b in backups] == [50, 0]
        assert system.list_backups() == backups[::-1]

    def test_an_archive_that_is_there_is_not_taken_for_this_backups(self, live_db, monkeypatch):
        db, _ = live_db
        monkeypatch.setattr(system.time, "time", lambda: 1767225599.5)
        db.with_name("attachments.backup-20251231-235959.tar").write_bytes(b"another one's")
        assert not system.attachments_backup_for(system.create_backup(attachments=False)).exists()


class TestRestoreBackup:
    def test_restore_drops_stale_wal_sidecars(self, live_db):
        db, writer = live_db
        backup = system.create_backup()
        writer.execute("INSERT INTO issues (title) VALUES ('after backup')")
        writer.commit()
        writer.close()  # closing checkpoints; recreate a stale WAL by hand
        for suffix in ("-wal", "-shm"):
            db.with_name(db.name + suffix).write_bytes(b"stale")

        assert system.restore_backup(backup) is True

        for suffix in ("-wal", "-shm"):
            assert not db.with_name(db.name + suffix).exists()
        assert _count(db) == 50

    def test_missing_backup_is_refused(self, live_db):
        db, _ = live_db
        assert system.restore_backup(db.parent / "chaotic.db.backup-nope") is False

    def test_refuses_while_the_service_is_running(self, live_db, monkeypatch):
        """Copying a backup over a database a live process has open loses the
        restore at best and corrupts the file at worst."""
        db, writer = live_db
        backup = system.create_backup()
        writer.execute("INSERT INTO issues (title) VALUES ('after backup')")
        writer.commit()
        monkeypatch.setattr(system, "is_service_running", lambda: True)

        assert system.restore_backup(backup) is False
        assert _count(db) == 51, "the live database was left alone"

    def test_refuses_while_something_holds_the_port(self, live_db, monkeypatch):
        """The CHT-1363 case: the service unit is stopped but a process it does
        not own still answers the port, so it still has the database open."""
        db, writer = live_db
        backup = system.create_backup()
        writer.execute("INSERT INTO issues (title) VALUES ('after backup')")
        writer.commit()
        monkeypatch.setattr(system, "is_port_in_use", lambda port, host="127.0.0.1": port == 24267)

        assert system.restore_backup(backup, port=24267) is False
        assert _count(db) == 51
        assert system.restore_backup(backup, port=24268) is True


def _blob(store, data):
    """Put `data` in the blob store under its sha256, as the server does."""
    sha = hashlib.sha256(data).hexdigest()
    path = store / sha[:2] / sha
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return sha, path


class TestAttachmentsBackup:
    """The blob store is archived beside each backup and put back on
    restore (CHT-1996)."""

    @pytest.fixture
    def store(self, live_db):
        db, _ = live_db
        return db.parent / "attachments"

    @pytest.fixture
    def installed(self, monkeypatch):
        monkeypatch.setattr(system, "is_server_installed", lambda: True)
        monkeypatch.setattr(system, "load_server_json", lambda: {"port": 1})
        monkeypatch.setattr(system, "_socket_active", lambda: False)
        monkeypatch.setattr(system, "is_port_in_use", lambda port, host="127.0.0.1": False)

    def test_the_backup_archives_the_blobs_and_nothing_else(self, live_db, store):
        sha, _ = _blob(store, b"png bytes")
        (store / "tmp").mkdir()
        (store / "tmp" / "upload.part").write_bytes(b"half")
        (store / sha[:2] / "stray.txt").write_bytes(b"not a blob")

        backup = system.create_backup()

        archive = system.attachments_backup_for(backup)
        assert archive.name == backup.name.replace("chaotic.db.backup-", "attachments.backup-") + ".tar"
        with tarfile.open(archive) as tar:
            assert tar.getnames() == [f"{sha[:2]}/{sha}"]
        assert not archive.with_name(archive.name + ".partial").exists()

    def test_no_store_no_archive(self, live_db):
        backup = system.create_backup()
        assert not system.attachments_backup_for(backup).exists()

    def test_the_upgrade_backup_leaves_the_blobs_out(self, live_db, store):
        _blob(store, b"png bytes")
        backup = system.create_backup(attachments=False)
        assert backup.exists() and not system.attachments_backup_for(backup).exists()

    def test_a_failed_archive_discards_the_database_backup(self, live_db, store, monkeypatch):
        _blob(store, b"png bytes")

        def broken(*a, **k):
            raise OSError("disk full")

        monkeypatch.setattr(system.tarfile, "open", broken)

        with pytest.raises(system.BackupError, match="attachments"):
            system.create_backup()
        db, _ = live_db
        assert list(db.parent.glob("chaotic.db.backup-*")) == []
        assert list(db.parent.glob("attachments.backup-*")) == []

    def test_restore_puts_missing_blobs_back_and_leaves_the_rest(self, live_db, store):
        _, kept = _blob(store, b"still here")
        _, gone = _blob(store, b"deleted since")
        backup = system.create_backup()
        gone.unlink()
        _, newer = _blob(store, b"uploaded after the backup")

        restored, skipped = system.restore_attachments(system.attachments_backup_for(backup))

        assert (restored, skipped) == (1, 0)
        assert gone.read_bytes() == b"deleted since"
        assert kept.exists() and newer.exists()
        assert list((store / "tmp").iterdir()) == []

    def test_restore_replaces_a_blob_damaged_on_disk(self, live_db, store):
        _, damaged = _blob(store, b"the whole screenshot")
        backup = system.create_backup()
        damaged.write_bytes(b"the whole")

        restored, _ = system.restore_attachments(system.attachments_backup_for(backup))

        assert restored == 1 and damaged.read_bytes() == b"the whole screenshot"

    def test_restore_stages_each_blob_where_the_sweep_cleans_up(self, live_db, store, monkeypatch):
        """A restore killed mid-blob leaves a `tmp/*.part`, which the
        server's sweep deletes after a day, never a file beside the blobs."""
        _, gone = _blob(store, b"deleted since")
        backup = system.create_backup()
        gone.unlink()
        staged = []
        real_replace = os.replace

        def replace(src, dst):
            staged.append(Path(src))
            real_replace(src, dst)

        monkeypatch.setattr(system.os, "replace", replace)

        system.restore_attachments(system.attachments_backup_for(backup))

        assert [p.parent for p in staged] == [store / "tmp"] and staged[0].suffix == ".part"
        assert gone.read_bytes() == b"deleted since"

    def test_an_interrupted_restore_removes_its_staged_file(self, live_db, store, monkeypatch):
        _, gone = _blob(store, b"deleted since")
        backup = system.create_backup()
        gone.unlink()

        def interrupted(src, dst):
            raise KeyboardInterrupt

        monkeypatch.setattr(system.os, "replace", interrupted)

        with pytest.raises(KeyboardInterrupt):
            system.restore_attachments(system.attachments_backup_for(backup))
        assert list((store / "tmp").iterdir()) == [] and not gone.exists()

    def test_restore_refuses_members_that_are_not_blobs_or_do_not_match(self, live_db, store, tmp_path):
        archive = tmp_path / "attachments.backup-x.tar"
        good = b"good"
        good_sha = hashlib.sha256(good).hexdigest()
        lying_sha = hashlib.sha256(b"something else").hexdigest()
        with tarfile.open(archive, "w") as tar:
            for name, data in [
                (f"{good_sha[:2]}/{good_sha}", good),
                (f"{lying_sha[:2]}/{lying_sha}", b"not what the name says"),
                ("../../escape", b"x"),
                (f"/{good_sha[:2]}/abs", b"x"),
            ]:
                info = tarfile.TarInfo(name)
                info.size = len(data)
                tar.addfile(info, io.BytesIO(data))
            link = tarfile.TarInfo(f"{lying_sha[:2]}/{lying_sha[:2]}{'0' * 62}")
            link.type = tarfile.SYMTYPE
            link.linkname = "/etc/passwd"
            tar.addfile(link)

        restored, skipped = system.restore_attachments(archive)

        assert (restored, skipped) == (1, 4)
        assert (store / good_sha[:2] / good_sha).read_bytes() == good
        assert not (store / lying_sha[:2] / lying_sha).exists()
        assert not (store / lying_sha[:2] / f"{lying_sha[:2]}{'0' * 62}").exists()
        assert not (tmp_path / "escape").exists() and not (store.parent.parent / "escape").exists()

    def test_cleanup_removes_an_old_backups_archive(self, live_db, store, monkeypatch):
        db, _ = live_db
        _blob(store, b"x")
        stamps = iter(["20260101-000000", "20260102-000000"])
        monkeypatch.setattr(system, "_new_backup_path", lambda: db.parent / f"chaotic.db.backup-{next(stamps)}")
        old = system.create_backup()
        os.utime(old, (1, 1))
        new = system.create_backup()

        system.cleanup_old_backups(keep=1)

        assert not old.exists() and not system.attachments_backup_for(old).exists()
        assert new.exists() and system.attachments_backup_for(new).exists()

    @pytest.mark.parametrize("prefix", ["", "chaotic.db.backup-"])
    def test_the_restore_command_restores_both(self, live_db, store, installed, prefix):
        from click.testing import CliRunner

        db, writer = live_db
        _, path = _blob(store, b"evidence")
        backup = system.create_backup()
        path.unlink()
        writer.close()

        stamp = backup.name.removeprefix("chaotic.db.backup-")
        result = CliRunner().invoke(system.system, ["backup", "--restore", prefix + stamp])

        assert result.exit_code == 0, result.output
        assert "Database restored" in result.output
        assert "Attachments restored: 1 file(s)" in result.output
        assert path.read_bytes() == b"evidence"

    @pytest.mark.parametrize("message", [
        "checkout failed", "in use", "did not stop", "restore failed", "not put back", "rollback interrupted"])
    def test_the_command_a_failed_upgrade_prints_works_as_printed(
            self, live_db, store, installed, monkeypatch, capsys, message):
        """Every message that names one, run exactly as it is (CHT-2445)."""
        import re
        import shlex

        from click.testing import CliRunner

        db, writer = live_db
        backup = system.create_backup()  # the rollback keeps a copy of its own, in the same second
        writer.execute("DELETE FROM issues")
        writer.commit()
        writer.close()
        with monkeypatch.context() as m:
            m.setattr(system, "stop_service", lambda: message != "did not stop")
            m.setattr(system, "start_service", lambda: True)
            m.setattr(system, "wait_for_service_settled", lambda: "inactive")
            m.setattr(system, "get_current_commit", lambda: "b" * 40)
            m.setattr(system, "checkout_version", lambda *a, **k: (message != "checkout failed", ""))
            m.setattr(system, "database_in_use", lambda *a: message == "in use")
            if message == "restore failed":
                m.setattr(system, "_database_lock_holder", lambda path: "another connection is still reading it")
            m.setattr(upgrade, "_resync_for_rollback", lambda *a: True)
            m.setattr(system, "_print_service_state", lambda *a: True)
            if message == "not put back":
                unfinished = system.upgrade_journal.Unfinished("a" * 40, "b" * 40, backup, "changing", 0)
                upgrade._leave_new_version(ServerOps.real(), unfinished, "it was used", None, "127.0.0.1")
            elif message == "rollback interrupted":
                upgrade._start_after_interrupted_rollback(upgrade._Window(
                    ServerOps.real(), None, "127.0.0.1", True, None, backup, [upgrade.MIGRATE]))
            else:
                upgrade._roll_back(ServerOps.real(), "a" * 40, backup)
        [command] = re.findall(r"chaotic (system backup --restore [^'\n]*)", capsys.readouterr().out)
        assert _count(db) == 0
        # An older CLI takes only the timestamp, and may be the one that runs it.
        assert command.split()[-1] == backup.name.removeprefix("chaotic.db.backup-")

        result = CliRunner().invoke(system.system, shlex.split(command)[1:])

        assert result.exit_code == 0, result.output
        assert _count(db) == 50

    def test_an_unreadable_archive_fails_the_restore_after_the_database(self, live_db, store, installed):
        from click.testing import CliRunner

        db, writer = live_db
        _blob(store, b"evidence")
        backup = system.create_backup()
        system.attachments_backup_for(backup).write_bytes(b"not a tar")
        writer.close()

        result = CliRunner().invoke(system.system, ["backup", "--restore", "latest"])

        assert result.exit_code == 1, result.output
        assert "Database restored" in result.output
        assert "Could not restore the attachments" in result.output

    def test_a_backup_without_an_archive_says_so(self, live_db, installed):
        from click.testing import CliRunner

        db, writer = live_db
        system.create_backup()
        writer.close()

        result = CliRunner().invoke(system.system, ["backup", "--restore", "latest"])

        assert result.exit_code == 0, result.output
        assert "no attachments archive" in result.output

    def test_backup_and_list_report_the_archive(self, live_db, store, installed):
        from click.testing import CliRunner

        _blob(store, b"evidence")

        made = CliRunner().invoke(system.system, ["backup"])
        listed = CliRunner().invoke(system.system, ["backup", "--list"])

        assert made.exit_code == 0, made.output
        assert "Attachments archived: attachments.backup-" in made.output
        assert "attachments" in listed.output


class TestConfiguredAttachmentsDir:
    """A store moved with CHAOTIC_ATTACHMENTS_DIR is the one backed up and
    restored, read from wherever the installed server gets it (CHT-2062)."""

    NAME = "CHAOTIC_ATTACHMENTS_DIR"

    def test_default_is_beside_the_database(self, live_db):
        db, _ = live_db
        assert system.attachments_dir() == db.parent / "attachments"

    def test_backup_and_restore_use_the_store_the_service_file_names(self, live_db, tmp_path, monkeypatch):
        db, _ = live_db
        elsewhere = tmp_path / "blobs"
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(elsewhere)})
        _, kept = _blob(elsewhere, b"in the moved store")
        sha, gone = _blob(elsewhere, b"deleted since")
        _blob(db.parent / "attachments", b"left over in the default store")

        backup = system.create_backup()

        with tarfile.open(system.attachments_backup_for(backup)) as tar:
            assert sorted(tar.getnames()) == sorted(
                f"{p.parent.name}/{p.name}" for p in (kept, gone))
        gone.unlink()
        restored, skipped = system.restore_attachments(system.attachments_backup_for(backup))
        assert (restored, skipped) == (1, 0)
        assert gone.read_bytes() == b"deleted since"

    def test_an_empty_value_means_the_default(self, live_db, monkeypatch):
        db, _ = live_db
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: ""})
        assert system.attachments_dir() == db.parent / "attachments"

    def test_a_relative_path_is_taken_from_backend(self, live_db, tmp_path, monkeypatch):
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: "store"})
        assert system.attachments_dir() == (tmp_path / "server" / "backend" / "store").resolve()

    def test_home_is_expanded(self, live_db, tmp_path, monkeypatch):
        monkeypatch.setenv("HOME", str(tmp_path / "home"))
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: "~/blobs"})
        assert system.attachments_dir() == (tmp_path / "home" / "blobs").resolve()

    def test_a_drop_in_wins_over_the_service_file(self, live_db, tmp_path, monkeypatch):
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(tmp_path / "unit")})
        monkeypatch.setattr(system, "_dropin_env", lambda: {self.NAME: (str(tmp_path / "dropin"), "x.conf")})
        assert system.attachments_dir() == (tmp_path / "dropin").resolve()

    def test_server_json_counts_only_without_a_service_file(self, live_db, tmp_path, monkeypatch):
        monkeypatch.setattr(system, "load_server_json",
                            lambda: {"settings": {self.NAME: str(tmp_path / "from-json")}})
        assert system.attachments_dir() == (tmp_path / "from-json").resolve()
        # A service file is what the server runs with: one without the
        # setting means the default, whatever server.json now says.
        monkeypatch.setattr(system, "_service_file_env", lambda: {})
        db, _ = live_db
        assert system.attachments_dir() == db.parent / "attachments"

    def test_backend_dotenv_is_the_fallback(self, live_db, tmp_path, monkeypatch):
        backend = tmp_path / "server" / "backend"
        backend.mkdir(parents=True)
        (backend / ".env").write_text(f"{self.NAME}={tmp_path / 'from-dotenv'}\n")
        monkeypatch.setattr(system, "_service_file_env", lambda: {})
        assert system.attachments_dir() == (tmp_path / "from-dotenv").resolve()
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(tmp_path / "unit")})
        assert system.attachments_dir() == (tmp_path / "unit").resolve()

    def test_the_backup_command_names_the_store(self, live_db, installed, tmp_path, monkeypatch):
        from click.testing import CliRunner

        elsewhere = tmp_path / "blobs"
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(elsewhere)})
        _blob(elsewhere, b"evidence")

        made = CliRunner(env={"COLUMNS": "400"}).invoke(system.system, ["backup"])

        assert made.exit_code == 0, made.output
        assert f"from {elsewhere.resolve()}" in made.output

    def test_a_configured_store_that_is_missing_is_reported(self, live_db, installed, tmp_path, monkeypatch):
        """A mistyped setting must not back up nothing in silence."""
        from click.testing import CliRunner

        missing = tmp_path / "typo"
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(missing)})

        made = CliRunner(env={"COLUMNS": "400"}).invoke(system.system, ["backup"])

        # Exit 1, so a scheduled backup shows it; the database backup stays.
        assert made.exit_code == 1, made.output
        assert "No attachments archived" in made.output and str(missing) in made.output
        db, _ = live_db
        assert list(db.parent.glob("chaotic.db.backup-*"))

    def test_a_missing_default_store_stays_quiet(self, live_db, installed):
        from click.testing import CliRunner

        made = CliRunner(env={"COLUMNS": "400"}).invoke(system.system, ["backup"])

        assert made.exit_code == 0, made.output
        assert "No attachments archived" not in made.output

    def test_the_restore_command_names_the_store(self, live_db, installed, tmp_path, monkeypatch):
        from click.testing import CliRunner

        db, writer = live_db
        elsewhere = tmp_path / "blobs"
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(elsewhere)})
        _, path = _blob(elsewhere, b"evidence")
        system.create_backup()
        path.unlink()
        writer.close()

        result = CliRunner(env={"COLUMNS": "400"}).invoke(system.system, ["backup", "--restore", "latest"])

        assert result.exit_code == 0, result.output
        assert f"put back into {elsewhere.resolve()}" in result.output
        assert path.read_bytes() == b"evidence"

    def test_restore_does_not_create_a_missing_configured_store(self, live_db, installed, tmp_path, monkeypatch):
        """An unmounted disk or a typo: filling a new directory there
        would hide the files once the disk mounts (PR #689 review)."""
        from click.testing import CliRunner

        db, writer = live_db
        elsewhere = tmp_path / "blobs"
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(elsewhere)})
        _blob(elsewhere, b"evidence")
        system.create_backup()
        writer.close()
        missing = tmp_path / "unmounted"
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(missing)})

        result = CliRunner(env={"COLUMNS": "400"}).invoke(system.system, ["backup", "--restore", "latest"])

        assert result.exit_code == 1, result.output
        assert "Database restored" in result.output
        assert "Attachments not restored" in result.output and str(missing) in result.output
        assert not missing.exists()

    @pytest.mark.parametrize("name", ["ATTACHMENTS_DIR", "chaotic_attachments_dir", "attachments_dir"])
    def test_every_name_the_server_reads_counts(self, live_db, tmp_path, monkeypatch, name):
        """The server takes the store under either alias, in any case."""
        monkeypatch.setattr(system, "_service_file_env", lambda: {name: str(tmp_path / "aliased")})
        assert system.attachments_dir() == (tmp_path / "aliased").resolve()

    def test_the_servers_preferred_name_wins_within_one_source(self, live_db, tmp_path, monkeypatch):
        monkeypatch.setattr(system, "_service_file_env", lambda: {
            "ATTACHMENTS_DIR": str(tmp_path / "second"), self.NAME: str(tmp_path / "first")})
        assert system.attachments_dir() == (tmp_path / "first").resolve()

    def test_the_preferred_name_in_the_unit_beats_the_other_name_in_a_drop_in(self, live_db, tmp_path, monkeypatch):
        """systemd merges unit and drop-ins per variable; the server then
        prefers CHAOTIC_ATTACHMENTS_DIR wherever it came from."""
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(tmp_path / "a")})
        monkeypatch.setattr(system, "_dropin_env", lambda: {"ATTACHMENTS_DIR": (str(tmp_path / "b"), "old.conf")})
        assert system.attachments_dir() == (tmp_path / "a").resolve()

    def test_the_exact_case_name_wins(self, live_db, tmp_path, monkeypatch):
        monkeypatch.setattr(system, "_service_file_env", lambda: {
            "chaotic_attachments_dir": str(tmp_path / "lower"), self.NAME: str(tmp_path / "exact")})
        assert system.attachments_dir() == (tmp_path / "exact").resolve()

    def test_an_empty_drop_in_value_overrides_the_unit(self, live_db, tmp_path, monkeypatch):
        db, _ = live_db
        monkeypatch.setattr(system, "_service_file_env", lambda: {self.NAME: str(tmp_path / "unit")})
        monkeypatch.setattr(system, "_dropin_env", lambda: {self.NAME: ("", "x.conf")})
        assert system.attachments_dir() == db.parent / "attachments"

    def test_a_real_unit_file_is_read(self, live_db, tmp_path, monkeypatch):
        """Through the service-file parser, not a stub: the unit install
        writes from server.json's settings."""
        unit = tmp_path / "chaotic.service"
        unit.write_text(system.generate_systemd_service(
            24267, "s" * 64, "127.0.0.1", {self.NAME: str(tmp_path / "from-unit")}))
        monkeypatch.setattr(system, "_service_file_env", _REAL_SERVICE_FILE_ENV)
        monkeypatch.setattr(system, "_dropin_env", _REAL_DROPIN_ENV)
        monkeypatch.setattr(system, "get_os", lambda: "linux")
        monkeypatch.setattr(system, "get_service_file_path", lambda: unit)
        monkeypatch.setattr(system, "_read_dropins", lambda: [])
        assert system.attachments_dir() == (tmp_path / "from-unit").resolve()

    @pytest.fixture
    def installed(self, monkeypatch):
        monkeypatch.setattr(system, "is_server_installed", lambda: True)
        monkeypatch.setattr(system, "_socket_active", lambda: False)
        monkeypatch.setattr(system, "is_port_in_use", lambda port, host="127.0.0.1": False)

    def test_it_is_a_setting_system_config_knows(self):
        from cli import server_settings as ss
        assert ss.name_problem(self.NAME) is None
        assert not ss.is_secret(self.NAME)


class TestWhatARestoreReplacesIsKept:
    """CHT-2499: a restore by hand loses nothing."""

    @pytest.fixture
    def restore(self, live_db, monkeypatch):
        """The command, on a database with 50 issues, after a backup of it
        and then the loss of all but one. Returns what it printed."""
        from click.testing import CliRunner

        db, writer = live_db
        monkeypatch.setattr(system, "is_server_installed", lambda: True)
        monkeypatch.setattr(system, "load_server_json", lambda: {"port": 1})
        monkeypatch.setattr(system, "_socket_active", lambda: False)
        monkeypatch.setattr(system, "is_port_in_use", lambda port, host="127.0.0.1": False)
        backup = system.create_backup()
        os.utime(backup, (1_000_000_000, 1_000_000_000))
        writer.execute("DELETE FROM issues WHERE id > 1")
        writer.commit()
        writer.close()

        def run(which="latest", *flags, exit_code=0):
            result = CliRunner().invoke(system.system, ["backup", "--restore", which, *flags])
            assert exit_code in (None, result.exit_code), result.output
            return result.output.replace("\n", " ")
        run.backup, run.db = backup, db
        return run

    @staticmethod
    def _kept():
        return system.list_replaced()

    def test_it_is_kept_and_named_and_can_go_back(self, restore):
        import re

        output = restore()

        [kept] = self._kept()
        assert _count(restore.db) == 50 and _count(kept) == 1
        assert not list(kept.parent.glob(f"{kept.name}-*")), "one file"
        assert str(kept) in output.replace(" ", "")
        [stamp] = re.findall(r"chaotic system backup --restore (\S+)", output)

        restore(stamp)

        assert _count(restore.db) == 1

    def test_the_same_restore_again_does_not_undo_the_first(self, restore):
        restore()
        restore()
        assert _count(restore.db) == 50

    def test_latest_is_never_what_a_restore_replaced(self, restore):
        restore()
        restore.backup.unlink()
        assert "No backups found" in restore(exit_code=1)

    def test_it_pushes_no_backup_out(self, restore):
        for _ in range(4):
            system.create_backup()
        for _ in range(7):
            restore(system._backup_stamp(restore.backup))

        system.cleanup_old_backups()

        assert restore.backup.exists()
        assert len(self._kept()) == 5 and len(system.list_backups()) == 5

    def test_an_older_cli_does_not_take_one_for_a_backup(self, restore):
        """It would restore it as the latest, and delete a backup for it."""
        restore()
        assert list(restore.db.parent.glob("chaotic.db.backup-*")) == [restore.backup]

    def test_the_list_says_which_they_are(self, restore):
        from click.testing import CliRunner

        restore()
        lines = CliRunner().invoke(system.system, ["backup", "--list"]).output.splitlines()
        assert lines[0] == "Available backups (times are UTC):" and "(latest)" in lines[1]
        assert lines[2] == "Set aside when a restore or a failed upgrade put another one back:"
        assert self._kept()[0].name.removeprefix("chaotic.db.") in lines[3]

    @pytest.fixture
    def newer(self, restore, monkeypatch, tmp_path):
        """A backup, the newest, with a migration the checkout does not have (CHT-2555)."""
        migrations = tmp_path / "server" / "backend" / "migrations"
        migrations.mkdir(parents=True)
        for name in ("0001_first.py", "__init__.py"):
            (migrations / name).write_text("")
        monkeypatch.setattr(system, "SERVER_DIR", tmp_path / "server")

        def applied(path, *names):
            with contextlib.closing(sqlite3.connect(path)) as conn:
                conn.execute("CREATE TABLE oxyde_migrations (name TEXT)")
                conn.executemany("INSERT INTO oxyde_migrations VALUES (?)", [(name,) for name in names])
                conn.commit()
        path = system.create_backup()
        applied(path, "0001_first", "0002_second")
        applied(restore.backup, "0001_first")
        os.utime(restore.backup, (1_000_000_000, 1_000_000_000))
        return path

    def test_latest_passes_over_one_from_a_newer_version(self, restore, newer):
        output = restore()
        assert f"Skipping {newer.name}" in output and _count(restore.db) == 50

    def test_one_from_before_the_last_database_changes_says_how_to_make_them(self, restore, newer, monkeypatch):
        (system.SERVER_DIR / "backend" / "migrations" / "0002_second.py").write_text("")
        monkeypatch.setattr(system, "get_current_commit", lambda: "c" * 40)
        output = restore(system._backup_stamp(restore.backup))
        assert "make the database changes again and start the server" in output
        assert f"'chaotic system upgrade --yes --version {'c' * 12}'" in output
        assert "database changes" not in restore(system._backup_stamp(newer))

    def test_and_so_it_does_if_the_server_was_running(self, restore, newer, monkeypatch):
        (system.SERVER_DIR / "backend" / "migrations" / "0002_second.py").write_text("")
        monkeypatch.setattr(system, "get_current_commit", lambda: "c" * 40)
        running = iter([True])
        monkeypatch.setattr(system, "is_service_running", lambda: next(running, False))
        for name, answer in (("stop_service", True), ("wait_for_service_stop", True), ("start_service", True),
                             ("health_check", False)):
            monkeypatch.setattr(system, name, lambda *_, answer=answer, **__: answer)
        output = restore(system._backup_stamp(restore.backup), exit_code=1)
        assert "to go on with this backup" in output and "'chaotic system upgrade --yes --version" in output

    def test_it_is_not_told_to_start_on_a_newer_one(self, restore, newer):
        output = restore(system._backup_stamp(newer))
        assert "upgraded to that version first" in output and "chaotic system start" not in output

    def test_one_that_is_locked_after_the_look_is_not_copied(self, restore, monkeypatch):
        def locked(*_):
            raise sqlite3.OperationalError("database is locked")
        monkeypatch.setattr(system, "_snapshot", locked)
        with pytest.raises(OSError, match="locked"):
            system._keep_database()
        monkeypatch.setattr(system, "_snapshot", lambda *_: (_ for _ in ()).throw(TimeoutError("too long")))
        with pytest.raises(OSError, match="too long"):
            system._keep_database()
        assert not self._kept()

    def test_what_is_kept_is_a_checked_copy(self, restore, monkeypatch):
        monkeypatch.setattr(system, "_copy_database", None)  # not needed
        assert _count(system._keep_database()) == 1

    def test_one_that_does_not_check_out_is_copied_as_it_is(self, restore, monkeypatch):
        monkeypatch.setattr(system, "_snapshot", lambda target, *_: bool(target.write_bytes(b"torn") and 0))
        assert _count(system._keep_database()) == 1

    def test_without_the_servers_migrations_none_is_newer(self, restore, newer):
        for path in (system.SERVER_DIR / "backend" / "migrations").iterdir():
            path.unlink()
        assert "Skipping" not in restore()

    def test_looking_leaves_nothing_beside_a_backup(self, newer):
        with contextlib.closing(sqlite3.connect(newer)) as conn:
            conn.execute("PRAGMA journal_mode=WAL")
        before = set(newer.parent.iterdir())
        assert system._too_new(newer) and set(newer.parent.iterdir()) == before

    def test_the_list_marks_what_was_set_aside_too(self, restore, newer):
        from click.testing import CliRunner

        restore(system._backup_stamp(newer))
        restore()
        lines = CliRunner().invoke(system.system, ["backup", "--list"], env={"COLUMNS": "200"}).output.splitlines()
        aside = lines[lines.index("Set aside when a restore or a failed upgrade put another one back:") + 1:]
        assert sum("from a newer version" in line for line in aside) == 1

    def test_a_database_being_written_to_is_not_kept_by_halves(self, restore, monkeypatch):
        monkeypatch.setattr(system, "_database_lock_holder", lambda path: "the database is locked")
        with pytest.raises(OSError, match="locked"):
            system._keep_database()
        assert not self._kept()

    def test_latest_changes_nothing_if_all_are(self, restore, newer):
        restore.backup.unlink()
        assert "Every backup is from a newer version" in restore(exit_code=1)
        assert _count(restore.db) == 1 and not self._kept()

    def test_one_that_is_named_is_restored_with_a_warning(self, restore, newer):
        assert "is from a newer version" in restore(system._backup_stamp(newer))
        assert len(self._kept()) == 1

    def test_the_list_marks_them(self, restore, newer):
        from click.testing import CliRunner

        lines = CliRunner().invoke(system.system, ["backup", "--list"], env={"COLUMNS": "200"}).output.splitlines()
        assert "from a newer version" in lines[1] and "(latest)" not in lines[1]
        assert "(latest)" in lines[2] and "newer" not in lines[2]

    def test_one_the_server_does_not_start_on_says_how_to_go_back(self, restore, monkeypatch):
        running = iter([True])
        monkeypatch.setattr(system, "is_service_running", lambda: next(running, False))
        for name, answer in (("stop_service", True), ("wait_for_service_stop", True), ("start_service", True),
                             ("health_check", False)):
            monkeypatch.setattr(system, name, lambda *_, answer=answer, **__: answer)
        output = restore(exit_code=1)
        assert "Server is DOWN" in output
        stamp = self._kept()[0].name.removeprefix("chaotic.db.")
        assert f"To undo this restore: 'chaotic system stop', 'chaotic system backup --restore {stamp}', then 'chaotic system start'." in output
        assert "not started. To start it: 'chaotic system start'" in restore(stamp), "as printed, it says how it ends"
        assert _count(restore.db) == 1

    def test_without_a_copy_there_is_no_way_back_to_offer(self, restore, monkeypatch):
        restore()  # leaves a copy, which is not of this restore
        running = iter([True])
        monkeypatch.setattr(system, "is_service_running", lambda: next(running, False))
        for name, answer in (("stop_service", True), ("wait_for_service_stop", True), ("start_service", True),
                             ("health_check", False)):
            monkeypatch.setattr(system, name, lambda *_, answer=answer, **__: answer)
        assert "To undo" not in restore("latest", "--no-copy", exit_code=1)

    @pytest.fixture
    def full_disk(self, monkeypatch):
        real = system.shutil.copy

        def copy(src, dst):
            if "unfinished" not in str(dst):
                return real(src, dst)
            Path(dst).write_bytes(b"half")
            raise OSError(28, "No space left on device")

        def snapshot(target, timeout=None):
            Path(target).write_bytes(b"half")
            raise sqlite3.OperationalError("database or disk is full")
        monkeypatch.setattr(system.shutil, "copy", copy)
        monkeypatch.setattr(system, "_snapshot", snapshot)

    def test_if_it_cannot_be_kept_nothing_is_replaced(self, restore, full_disk):
        before = restore.db.read_bytes()

        output = restore(exit_code=1)

        assert "No space left on device" in output and "--no-copy" in output
        assert restore.db.read_bytes() == before
        assert {p.name for p in restore.db.parent.iterdir()} == {restore.db.name, restore.backup.name}

    def test_unless_told_to_go_on(self, restore, full_disk):
        restore("latest", "--no-copy")
        assert _count(restore.db) == 50 and not self._kept()

    def test_a_damaged_database_is_kept_as_it_is(self, restore):
        damaged = b"not a database" + restore.db.read_bytes()[14:]
        restore.db.write_bytes(damaged)

        restore()

        [kept] = self._kept()
        assert kept.read_bytes() == damaged and _count(restore.db) == 50
        assert system._restore_command(kept).endswith(" --even-if-damaged"), "or it would be refused"

    def test_what_sqlite_left_in_the_wal_is_kept_too(self, live_db, restore, monkeypatch):
        """As when the disk is too full to write it into the database."""
        writer = sqlite3.connect(restore.db)
        writer.execute("PRAGMA wal_autocheckpoint=0")
        writer.execute("INSERT INTO issues (title) VALUES ('only in the WAL')")
        writer.commit()
        monkeypatch.setattr(system, "_database_lock_holder", lambda path: None)
        restore()
        writer.close()

        [kept] = self._kept()
        assert _count(kept) == 2 and not system._sidecars(kept)[0].exists()

    def test_with_no_database_there_is_nothing_to_keep(self, restore):
        restore.db.unlink()
        restore()
        assert _count(restore.db) == 50 and not self._kept()

    def test_a_refused_restore_leaves_no_copy(self, restore):
        restore.backup.write_bytes(restore.backup.read_bytes()[:6000])
        assert "--even-if-damaged" in restore(exit_code=1)
        assert not self._kept() and _count(restore.db) == 1

    def test_a_damaged_backup_can_be_used_if_it_is_all_there_is(self, restore):
        whole = restore.backup.read_bytes()
        damaged = whole[:-4096]
        restore.backup.write_bytes(damaged)

        output = restore("latest", "--even-if-damaged")

        assert "is damaged" in output
        assert restore.db.read_bytes() == damaged == restore.backup.read_bytes()
        assert len(self._kept()) == 1

    @pytest.fixture
    def in_two_parts(self, restore, request):
        """The backup, now with 600 issues, 200 of them only in the -wal
        beside it. With a parameter, its schema is broken too."""
        wal = system._sidecars(restore.backup)[0]
        with contextlib.closing(sqlite3.connect(restore.backup)) as writer:
            writer.execute("PRAGMA journal_mode=WAL")
            writer.execute("PRAGMA wal_autocheckpoint=0")
            for count in (350, 200):
                writer.execute("PRAGMA wal_checkpoint(TRUNCATE)")
                writer.executemany("INSERT INTO issues (title) VALUES (?)", [("words " * 60,)] * count)
                writer.commit()
            if getattr(request, "param", False):
                writer.execute("CREATE INDEX broken ON issues (title)")
                writer.execute("PRAGMA writable_schema=ON")
                writer.execute("UPDATE sqlite_master SET sql = 'CREATE INDEX broken ON (' WHERE name = 'broken'")
                writer.commit()
            parts = restore.backup.read_bytes(), wal.read_bytes()
        restore.backup.write_bytes(parts[0])
        wal.write_bytes(parts[1])
        return parts

    @pytest.fixture
    def disk(self, monkeypatch):
        """Full, during a restore, once a file reaches `disk.room` bytes."""
        resource = pytest.importorskip("resource")
        real = system.restore_backup

        def restore_backup(*a, **k):
            unlimited = resource.getrlimit(resource.RLIMIT_FSIZE)
            resource.setrlimit(resource.RLIMIT_FSIZE, (disk.room, unlimited[1]))
            try:
                return real(*a, **k)
            finally:
                resource.setrlimit(resource.RLIMIT_FSIZE, unlimited)
        monkeypatch.setattr(system, "restore_backup", restore_backup)
        disk = SimpleNamespace(room=None)
        return disk

    @pytest.mark.parametrize("flags", [(), ("--no-copy",), ("--no-copy", "--even-if-damaged")])
    @pytest.mark.parametrize("looked", [True, False])
    def test_on_a_full_disk_it_is_all_or_nothing(self, restore, in_two_parts, disk, monkeypatch, flags, looked):
        """CHT-2760: rows were lost, or a whole backup was called damaged, or
        put back unreadable. Also if the room is gone after the look at it."""
        before, (main, wal) = restore.db.read_bytes(), map(len, in_two_parts)
        if not looked:
            monkeypatch.setattr(system, "_need_room", lambda *a: None)
        for disk.room in range(main, main + (2 * wal if looked else wal // 2), 4096 * 4):
            output = restore("latest", *flags, exit_code=1)
            assert "was not replaced" in output and "is damaged" not in output
            assert ("free some space" if looked else "The disk may be full") in output
            assert restore.db.read_bytes() == before and not self._kept()
            assert not list(restore.db.parent.glob("*.restoring*"))
        disk.room = main + 2 * wal + (1 << 16)
        restore("latest", *flags)
        assert _count(restore.db) == 600

    @pytest.mark.parametrize("in_two_parts", [True], indirect=True)
    @pytest.mark.parametrize("filled_up_later", [False, True])
    def test_nor_is_a_damaged_one_put_back_half(self, restore, in_two_parts, disk, monkeypatch, filled_up_later):
        """SQLite says "malformed database schema" then, and nothing of the disk."""
        real, looks = system._need_room, []

        def need_room(*a):
            looks.append(a)
            if not (filled_up_later and len(looks) % 2):
                real(*a)
        monkeypatch.setattr(system, "_need_room", need_room)
        before, (main, wal) = restore.db.read_bytes(), map(len, in_two_parts)
        said = set()
        for disk.room in range(main, main + 2 * wal, 4096 * 4):
            looks.clear()
            output = restore("latest", "--no-copy", "--even-if-damaged", exit_code=None if filled_up_later else 1)
            if "Database restored." in output:
                break  # there was just enough
            said |= {len(looks)} if "free some space" in output else set()
            assert restore.db.read_bytes() == before and "was not replaced" in output
        assert said == ({2} if filled_up_later else {1})
        looks.clear()
        disk.room = main + 2 * wal + (1 << 16)
        assert "is damaged" in restore("latest", "--no-copy", "--even-if-damaged")
        with contextlib.closing(sqlite3.connect(restore.db)) as conn:
            conn.execute("PRAGMA writable_schema=ON")
            assert conn.execute("SELECT COUNT(*) FROM issues NOT INDEXED").fetchone() == (600,)

    @pytest.mark.parametrize("damage", ["not a database", "unsupported file format"])
    @pytest.mark.parametrize("force", [False, True])
    def test_a_wal_that_cannot_be_read_is_said(self, restore, in_two_parts, damage, force):
        """A file cut in half, with one page of it in the -wal."""
        wal = system._sidecars(restore.backup)[0]
        with contextlib.closing(sqlite3.connect(restore.backup)) as writer, contextlib.closing(sqlite3.connect(restore.backup)):
            writer.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            writer.execute("UPDATE issues SET title = 'x' WHERE id = 5")
            writer.commit()
            whole, page = restore.backup.read_bytes(), wal.read_bytes()
        main = bytearray(whole[:len(whole) // 2])
        if damage == "not a database":
            main[:100] = b"x" * 100
        else:
            main[44:48] = (99).to_bytes(4, "big")  # the format its schema is in
        restore.backup.write_bytes(main)
        wal.write_bytes(page)
        output = restore("latest", "--no-copy", *["--even-if-damaged"] * force, exit_code=0 if force else 1)
        assert "damaged" in output and "space" not in output
        assert (f"{wal.name} could not be read" in output) is force
        assert (restore.db.read_bytes() == main) is force
        assert not list(restore.db.parent.glob("*.restoring*"))

    def test_a_read_only_backup(self, restore, in_two_parts):
        for path in (restore.backup, system._sidecars(restore.backup)[0]):
            path.chmod(0o440)
        if os.access(restore.backup, os.W_OK):
            pytest.skip("root may write to it all the same")
        restore()
        assert _count(restore.db) == 600

    def test_a_name_in_the_error_is_not_the_disk(self, restore, monkeypatch):
        real = system._copy_database
        monkeypatch.setattr(system, "_copy_database", lambda *a: real(*a) or "malformed database schema (ix_blocked_disk is full)")
        restore("latest", "--even-if-damaged")
        assert _count(restore.db) == 50

    def test_a_file_that_lacks_its_wal_is_not_whole(self, restore, monkeypatch):
        """Even if nothing is wrong with what it has."""
        real = system._copy_database
        monkeypatch.setattr(system, "_copy_database", lambda *a: real(*a) or "malformed database schema")
        assert "is damaged" in restore("latest", "--no-copy", exit_code=1)
        assert _count(restore.db) == 1

    @pytest.mark.parametrize("alone", [True, False])
    def test_what_it_puts_back_can_be_written_to(self, restore, in_two_parts, alone):
        wal = system._sidecars(restore.backup)[0]
        if alone:
            wal.unlink()
        else:
            wal.chmod(0o440)
        restore.backup.chmod(0o440)
        restore()
        assert restore.db.stat().st_mode & 0o777 == 0o640

    def test_once_it_is_replaced_the_kept_copy_stays(self, restore, monkeypatch):
        """Whatever fails after that."""
        real = system._remove_database

        def remove(path):
            if path.name.endswith(".restoring") and self._kept():
                raise OSError("I/O error")
            real(path)
        monkeypatch.setattr(system, "_remove_database", remove)
        output = restore()
        assert "was not replaced" not in output and "is kept in" in output
        assert _count(restore.db) == 50 and len(self._kept()) == 1

    def test_an_empty_file_beside_the_copy_is_cleared_away(self, restore, monkeypatch):
        monkeypatch.setattr(system, "_keep_bucket_files_longer",
                            lambda path: path.with_name(f"{path.name}-wal").touch())
        restore("latest", "--no-copy")
        assert _count(restore.db) == 50 and not list(restore.db.parent.glob("*.restoring*"))

    def test_nothing_half_written_takes_its_place(self, restore, monkeypatch):
        """Something is written to the copy after it was made."""
        monkeypatch.setattr(system, "_keep_bucket_files_longer",
                            lambda path: path.with_name(f"{path.name}-journal").write_bytes(b"pages"))
        assert "could not finish writing it" in restore("latest", "--no-copy", exit_code=1)
        assert _count(restore.db) == 1 and not list(restore.db.parent.glob("*.restoring*"))

    def test_a_wal_that_could_not_be_folded_in_goes_back_too(self, restore, monkeypatch):
        restore()
        [kept] = self._kept()
        # Rows that are only in the WAL of the copy.
        writer = sqlite3.connect(kept)
        writer.execute("PRAGMA journal_mode=WAL")
        writer.execute("PRAGMA wal_autocheckpoint=0")
        writer.execute("INSERT INTO issues (title) VALUES ('only in the WAL')")
        writer.commit()
        restore(kept.name)
        writer.close()
        assert _count(restore.db) == 2

    def test_if_the_replacing_fails_no_copy_is_left(self, restore, monkeypatch):
        real = os.replace

        def replace(src, dst):
            if Path(dst) == restore.db:
                raise OSError("read-only")
            real(src, dst)
        monkeypatch.setattr(system.os, "replace", replace)
        restore(exit_code=1)
        assert _count(restore.db) == 1 and not self._kept()

    def test_files_only_it_names_are_not_swept_away(self, restore):
        """The server deletes unnamed ones that are 30 days old, as it starts."""
        store = restore.db.parent / "attachments"
        _, blob = _blob(store, b"attached since the backup")
        os.utime(blob, (1, 1))
        restore()
        assert blob.stat().st_mtime > 1_600_000_000

    @pytest.fixture
    def bucket_files(self, restore):
        """A backup that knows of two files in a bucket: one let go long
        ago, one whose deletion had begun."""
        with contextlib.closing(sqlite3.connect(restore.backup)) as conn, conn:
            conn.execute("CREATE TABLE stored_files (sha256 TEXT, last_used_at TEXT, deleting_at TEXT)")
            conn.execute("CREATE TABLE attachments (sha256 TEXT)")
            conn.execute("INSERT INTO attachments VALUES ('a'), ('a'), ('on the disk')")
            conn.execute("INSERT INTO stored_files VALUES ('a', '2001-01-01 00:00:00.5', NULL), "
                         "('b', '2001-01-01 00:00:00.5', '2001-02-01 00:00:00.5')")
        os.utime(restore.backup)

        def rows():
            with contextlib.closing(sqlite3.connect(restore.db)) as conn:
                return conn.execute("SELECT last_used_at, deleting_at FROM stored_files").fetchall()
        return rows

    @pytest.mark.parametrize("flags", [(), ("--no-copy",)])
    def test_nor_are_those_in_a_bucket(self, restore, bucket_files, flags):
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        output = restore("latest", *flags)
        for used, deleting in bucket_files():
            assert abs(datetime.fromisoformat(used) - now) < timedelta(minutes=1) and deleting is None
            assert re.fullmatch(r"\d{4}-\d\d-\d\d \d\d:\d\d:\d\d", used)  # compared as text
        assert "more than 30 days old" not in output
        assert not list(restore.db.parent.glob("*.restoring*"))
        assert not any(path.exists() for path in system._sidecars(restore.db))

    def test_they_are_dated_before_the_database_is_in_place(self, restore, bucket_files, monkeypatch):
        """So that a crash in between leaves no database that sweeps them."""
        real, seen = os.replace, []

        def replace(src, dst):
            if Path(dst) == restore.db:
                with contextlib.closing(sqlite3.connect(src)) as conn:
                    seen.append(conn.execute("SELECT MIN(last_used_at) FROM stored_files").fetchone()[0])
            real(src, dst)
        monkeypatch.setattr(system.os, "replace", replace)
        restore()
        assert seen and seen[0] > "2020"

    def test_an_old_backup_says_what_may_be_gone(self, restore, bucket_files):
        """By its name: it was copied here from another machine today."""
        old = restore.backup.with_name("chaotic.db.backup-20200102-030405")
        restore.backup.rename(old)
        assert "more than 30 days old" in restore()

    def test_a_restore_killed_while_dating_them_does_not_reach_the_next(self, restore, bucket_files, tmp_path):
        """Its journal lies where the next one's copy goes, and SQLite would
        write the first backup's pages into that."""
        with contextlib.closing(sqlite3.connect(restore.backup)) as conn, conn:
            conn.executemany("INSERT INTO stored_files VALUES (?, '2001-01-01 00:00:00.5', NULL)",
                             ((f"first {n:06}",) for n in range(20_000)))
        second = restore.backup.with_name("chaotic.db.backup-20990102-030405")
        shutil.copy(restore.backup, second)
        with contextlib.closing(sqlite3.connect(second)) as conn, conn:
            conn.execute("UPDATE stored_files SET sha256 = replace(sha256, 'first', 'other')")
        staging = restore.db.with_name("chaotic.db.restoring")
        killed = subprocess.run([sys.executable, "-c", _KILLED_DATING, str(restore.backup), str(staging)])
        assert killed.returncode == -signal.SIGKILL
        assert staging.with_name(staging.name + "-journal").stat().st_size > 512

        restore(second.name)

        with contextlib.closing(sqlite3.connect(restore.db)) as conn:
            assert conn.execute("SELECT COUNT(*) FROM stored_files WHERE sha256 LIKE 'other%'").fetchone() == (20_000,)
        assert not list(restore.db.parent.glob("*.restoring*"))

    def test_it_is_restored_even_if_they_cannot_be_dated(self, restore, bucket_files):
        with contextlib.closing(sqlite3.connect(restore.backup)) as conn, conn:
            conn.execute("CREATE TRIGGER no BEFORE UPDATE ON stored_files BEGIN SELECT RAISE(ABORT, 'refused'); END")
        output = restore()
        assert "Could not date the attachments in the bucket anew (refused)" in output
        assert "Database restored." in output and _count(restore.db) == 50

    def test_a_backup_says_what_it_does_not_have(self, restore, bucket_files):
        restore()
        result = CliRunner().invoke(system.system, ["backup"])
        assert result.exit_code == 0 and "1 attachment file(s) in the bucket" in result.output.replace("\n", " ")

    def test_a_refused_restore_starts_the_server_again(self, restore, full_disk, monkeypatch):
        running, said = [True], []
        monkeypatch.setattr(system, "is_service_running", lambda: running[0])
        monkeypatch.setattr(system, "stop_service", lambda: not running.__setitem__(0, False))
        monkeypatch.setattr(system, "start_service", lambda: running.__setitem__(0, True) or True)
        monkeypatch.setattr(system, "_print_service_state", lambda *a: said.append(running[0]))
        restore(exit_code=1)
        assert said == [True]

    def test_output_that_nobody_reads_does_not_stop_it(self, restore, monkeypatch):
        """`chaotic system backup --restore latest | head -1`."""
        running = [True]
        monkeypatch.setattr(system, "is_service_running", lambda: running[0])
        monkeypatch.setattr(system, "start_service", lambda: running.__setitem__(0, True) or True)
        monkeypatch.setattr(system, "health_check", lambda *a, **k: True)
        monkeypatch.setattr(system, "_print_to_nowhere", lambda: None)

        def stop():
            running[0] = False
            stream = system.sys.stdout._stream
            monkeypatch.setattr(stream, "write", lambda text: (_ for _ in ()).throw(BrokenPipeError()))
            return True
        monkeypatch.setattr(system, "stop_service", stop)
        restore()
        assert running == [True] and _count(restore.db) == 50

    def test_not_one_that_was_cut_off(self, restore):
        restore.backup.write_bytes(b"")
        output = restore(system._backup_stamp(restore.backup), "--even-if-damaged", exit_code=1)
        assert "Refusing to restore" in output and "--even-if-damaged" not in output
        assert _count(restore.db) == 1

    @pytest.mark.parametrize("flag", ["--no-copy", "--even-if-damaged"])
    def test_the_flags_are_for_a_restore(self, flag):
        from click.testing import CliRunner
        assert CliRunner().invoke(system.system, ["backup", flag]).exit_code == 2

    def test_interrupted_twice_it_says_what_to_run(self, restore, monkeypatch):
        monkeypatch.setattr(system, "is_service_running", lambda: True)
        monkeypatch.setattr(system, "stop_service", lambda: signal.raise_signal(signal.SIGINT))
        monkeypatch.setattr(system, "start_service", lambda: signal.raise_signal(signal.SIGINT))
        assert "Run 'chaotic system start'" in restore(exit_code=130)

    @pytest.mark.parametrize("moment, count", [("stop", 1), ("copy", 50), ("attachments", 50)])
    def test_interrupted_it_starts_the_server_again(self, restore, monkeypatch, moment, count):
        """Ctrl-C while it copies waits for the restore to be whole."""
        running, starts = [True], []
        monkeypatch.setattr(system, "is_service_running", lambda: running[0])
        monkeypatch.setattr(system, "start_service", lambda: starts.append(1) or True)
        monkeypatch.setattr(system, "_print_service_state", lambda *a: True)

        def stop():
            running[0] = False
            if moment == "stop":
                signal.raise_signal(signal.SIGINT)
            return True
        monkeypatch.setattr(system, "stop_service", stop)
        real = system._keep_database
        if moment == "copy":
            monkeypatch.setattr(system, "_keep_database", lambda: signal.raise_signal(signal.SIGINT) or real())
        if moment == "attachments":
            monkeypatch.setattr(system, "attachments_backup_for", lambda path: signal.raise_signal(signal.SIGINT))

        output = restore(exit_code=130)

        assert ("NOT restored" in output) == (count == 1)
        assert starts == [1] and _count(restore.db) == count

    def test_killed_at_any_step_nothing_is_lost(self, restore, tmp_path):
        """Before each change to the disk in turn, until none is left."""
        home = tmp_path / "home"
        before = {p: p.read_bytes() for p in (restore.db, restore.backup)}
        for step in range(1, 100):
            home.mkdir(exist_ok=True)
            for path in home.iterdir():
                path.unlink()
            for path, content in before.items():
                (home / path.name).write_bytes(content)
            ran = subprocess.run([sys.executable, "-c", _KILLED_RESTORING, str(home), restore.backup.name, str(step)],
                                 env={**os.environ, "PYTHONPATH": os.pathsep.join(sys.path)})
            now = _count(home / "chaotic.db")
            kept = [_count(p) for p in home.glob("chaotic.db.replaced-*")]
            assert now == 1 or (now == 50 and kept == [1]), f"killed at step {step}"
            assert _count(home / restore.backup.name) == 50
            if ran.returncode == 0:
                break
            assert ran.returncode == -signal.SIGKILL
        assert now == 50 and step > 8


# Copies a backup, begins to date its files as a restore does, and is killed
# before it ends.
_KILLED_DATING = """
import os, shutil, signal, sqlite3, sys
shutil.copy(sys.argv[1], sys.argv[2])
conn = sqlite3.connect(sys.argv[2])
conn.execute("PRAGMA journal_mode=DELETE")
conn.execute("PRAGMA cache_size=1")  # so that it writes into the file before it ends
conn.execute("UPDATE stored_files SET last_used_at = '2026-01-01 00:00:00'")
os.kill(os.getpid(), signal.SIGKILL)
"""

_KILLED_RESTORING = """
import os, shutil, signal, sys
from pathlib import Path
from cli import system

home, step = Path(sys.argv[1]), int(sys.argv[3])
system.DATA_DIR, system.DATABASE_PATH = home, home / "chaotic.db"
system.is_service_running = system._socket_active = lambda: False
steps = iter(range(1, 1000))


def killed_before(func):
    def wrapper(*args, **kwargs):
        if next(steps) == step:
            os.kill(os.getpid(), signal.SIGKILL)
        return func(*args, **kwargs)
    return wrapper


for module, name in ((os, "replace"), (os, "fsync"), (shutil, "copy"), (shutil, "copy2"), (Path, "unlink")):
    setattr(module, name, killed_before(getattr(module, name)))
sys.exit(not system.restore_backup(home / sys.argv[2], keep=True))
"""
