"""`chaotic system backup` must be WAL-safe (CHT-1207).

The server runs SQLite in WAL mode. Committed transactions sit in
`chaotic.db-wal` until a checkpoint, so copying `chaotic.db` while the
server is up produced backups missing recent writes, and restoring a
copy next to a stale WAL would replay that WAL onto the restored file.
"""
import hashlib
import io
import os
import signal
import sqlite3
import subprocess
import sys
import tarfile
from pathlib import Path

import pytest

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
        assert not list(archive.parent.glob("*partial*"))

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
        monkeypatch.setattr(system, "get_backup_path", lambda ts=None: db.parent / f"chaotic.db.backup-{next(stamps)}")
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
        # Not of this second: the rollback keeps a copy of its own.
        backup = system.create_backup().rename(db.with_name("chaotic.db.backup-20260101-000000"))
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
            m.setattr(system, "_resync_for_rollback", lambda *a: True)
            m.setattr(system, "_print_service_state", lambda *a: True)
            if message == "not put back":
                unfinished = system.upgrade_journal.Unfinished("a" * 40, "b" * 40, backup, "changing", 0)
                system._leave_new_version(unfinished, "it was used", None, "127.0.0.1")
            elif message == "rollback interrupted":
                system._start_after_interrupted_rollback(None, "127.0.0.1", backup)
            else:
                system._roll_back("a" * 40, backup)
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


# Makes a backup of <data dir>/chaotic.db and is killed at its nth call of
# one function, for real: nothing it would have cleaned up is cleaned up.
_KILLED = """
import os, signal, sys
from pathlib import Path
from cli import system

data, name, nth = Path(sys.argv[1]), sys.argv[2], int(sys.argv[3])
system.DATA_DIR, system.DATABASE_PATH = data, data / "chaotic.db"
owner, _, function = name.partition(".")
owner = {"os": os, "time": system.time, "tarfile": system.tarfile.TarFile}[owner]
real, calls = getattr(owner, function), 0

def killed(*args, **kwargs):
    global calls
    calls += 1
    if calls == nth:
        os.kill(os.getpid(), signal.SIGKILL)
    return real(*args, **kwargs)

setattr(owner, function, killed)
system.create_backup(store=data / "attachments")
"""


class TestCutOffHalfway:
    """The CLI is killed while it makes a backup (CHT-2397)."""

    @pytest.fixture
    def data(self, live_db, tmp_path):
        _, writer = live_db
        writer.executemany("INSERT INTO issues (title) VALUES (?)", [("x" * 4000,)] * 2000)
        writer.commit()
        _blob(tmp_path / "attachments", b"a file")
        return tmp_path

    def _killed_at(self, data, function, nth):
        ours = str(Path(system.__file__).parents[1])  # the checkout under test
        env = {**os.environ, "PYTHONPATH": os.pathsep.join([ours, os.environ.get("PYTHONPATH", "")])}
        ran = subprocess.run([sys.executable, "-c", _KILLED, str(data), function, str(nth)], env=env,
                             capture_output=True, text=True, timeout=60)
        assert ran.returncode == -signal.SIGKILL, ran.stderr

    def _files(self, data):
        return {p.name for p in data.iterdir()} - {
            "chaotic.db", "chaotic.db-wal", "chaotic.db-shm", "attachments"}

    # While the pages are copied; before each file is flushed; before each
    # rename, the last of which makes it a backup.
    @pytest.mark.parametrize("function, nth", [
        ("time.monotonic", 2), ("time.monotonic", 5), ("tarfile.add", 1),
        ("os.fsync", 1), ("os.fsync", 2), ("os.replace", 1), ("os.replace", 2),
    ])
    def test_it_is_not_a_backup_and_the_next_one_clears_it(self, data, monkeypatch, function, nth):
        self._killed_at(data, function, nth)
        assert self._files(data), "precondition: it left something"
        assert system.list_backups() == []

        monkeypatch.setattr(system, "get_backup_path", lambda: data / "chaotic.db.backup-20990101-000000")
        backup = system.create_backup()

        assert system.list_backups() == [backup]
        assert _count(backup) == 2050
        assert self._files(data) == {backup.name, system.attachments_backup_for(backup).name}

    def test_once_renamed_it_is_whole(self, data):
        self._killed_at(data, "os.fsync", 3)  # the folder, after the renames
        [backup] = system.list_backups()
        assert _count(backup) == 2050
        assert system.attachments_backup_for(backup).exists()

    def test_a_good_backup_keeps_its_archive(self, data, monkeypatch):
        """A leftover of its own second is not a reason to delete it."""
        monkeypatch.setattr(system, "get_backup_path", lambda: data / "chaotic.db.backup-20260101-000000")
        good = system.create_backup()
        (data / f"partial.{good.name}").write_bytes(b"half")
        monkeypatch.setattr(system, "get_backup_path", lambda: data / "chaotic.db.backup-20990101-000000")
        system.create_backup()
        assert good.exists() and system.attachments_backup_for(good).exists()
        assert not list(data.glob("partial.*"))

    @pytest.mark.parametrize("renamed", [False, True])
    def test_nor_does_it_lose_it_to_an_error(self, data, monkeypatch, renamed):
        """Ctrl-C just after the last rename; or a second backup in the
        same second, whose own last rename fails."""
        monkeypatch.setattr(system, "get_backup_path", lambda: data / "chaotic.db.backup-20260101-000000")
        good, real = data / "chaotic.db.backup-20260101-000000", os.replace
        if not renamed:
            system.create_backup()

        def replace(source, target):
            if renamed or "attachments" in str(target):
                real(source, target)
            if "chaotic.db" in str(target):
                raise KeyboardInterrupt

        monkeypatch.setattr(system.os, "replace", replace)
        with pytest.raises(KeyboardInterrupt):
            system.create_backup()
        assert _count(good) == 2050 and system.attachments_backup_for(good).exists()

    def test_what_an_older_cli_left_of_an_archive_goes_too(self, data, capsys):
        left = data / "attachments.backup-20260101-000000.tar.partial"
        left.write_bytes(b"half")
        (data / "chaotic.db.backup-20260101-000000").write_bytes(b"whole")
        system.create_backup()
        assert not left.exists()
        assert "The backup 20260101-000000 has no attachments" in capsys.readouterr().out

    def test_a_rename_that_fails_leaves_nothing(self, data, monkeypatch):
        real = os.replace

        def replace(source, target):
            if "chaotic.db" in str(target):
                raise OSError("disk full")
            real(source, target)

        monkeypatch.setattr(system.os, "replace", replace)
        with pytest.raises(system.BackupError, match="disk full"):
            system.create_backup()
        assert self._files(data) == set()

    def test_only_its_own_leftovers_are_cleared(self, data):
        """The archive of a backup whose database is elsewhere, and
        anything that is not named as a leftover is."""
        kept = {"attachments.backup-20260101-000000.tar", "partial.notes", "partial.chaotic.db.backup-old"}
        for name in kept:
            (data / name).write_bytes(b"mine")
        system.create_backup()
        assert kept <= self._files(data)

    def test_a_name_somebody_gave_is_taken_as_it_is(self, data):
        named = data / "chaotic.db.backup-before-journal"
        system.create_backup().rename(named)
        assert system.list_backups() == [named]

    def test_what_sqlite_keeps_beside_a_backup_is_not_one(self, data):
        """Another program has it open; or its own database is gone."""
        backup = system.create_backup()
        for name in (f"{backup.name}-wal", f"{backup.name}-shm", "chaotic.db.backup-20260101-000000-journal"):
            (data / name).write_bytes(b"not a database")
        assert system.list_backups() == [backup]

    def test_one_that_may_still_be_being_made_is_not_called_cut_off(self, data, monkeypatch):
        """An older CLI beside this one, waiting for the database."""
        from click.testing import CliRunner

        monkeypatch.setattr(system, "is_server_installed", lambda: True)
        monkeypatch.setattr(system, "_upgrade_lock_taken", lambda: True)
        (data / "chaotic.db.backup-20260101-000000").write_bytes(b"")
        out = CliRunner().invoke(system.system, ["backup", "--list"]).output
        assert "may still be making a backup" in out and "delete" not in out

    @pytest.mark.parametrize("timestamp", ["20260101-000000", "20260101-000000-journal", "latest"])
    @pytest.mark.parametrize("half_copied", [b"half", b""])
    def test_one_an_older_cli_left_is_not_restored(self, data, monkeypatch, timestamp, half_copied):
        """It wrote straight to the backup's own name; SQLite's journal
        is still beside it, and was listed as a backup too."""
        from click.testing import CliRunner

        monkeypatch.setattr(system, "is_server_installed", lambda: True)
        half = data / "chaotic.db.backup-20260101-000000"
        half.write_bytes(half_copied)
        if half_copied:  # the journal comes with the first page
            half.with_name(half.name + "-journal").write_bytes(b"journal")
        assert system.list_backups() == []

        listed = CliRunner().invoke(system.system, ["backup", "--list"])
        assert "No backups found" in listed.output
        said = "looks cut off halfway" if half_copied else "is empty"
        assert f"Left out: 20260101-000000 {said}" in " ".join(listed.output.split())
        assert str(half) in listed.output and "*" not in listed.output

        restored = CliRunner().invoke(system.system, ["backup", "--restore", timestamp])
        assert restored.exit_code == 1
        assert _count(data / "chaotic.db") == 2050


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
