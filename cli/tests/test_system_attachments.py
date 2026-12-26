"""`chaotic system attachments` (CHT-2714): what it runs, with which
settings. What that does is tested in the backend."""
import json
import os
import subprocess
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from click.testing import CliRunner

from cli import system
from cli.main import cli

from test_system_config import server  # noqa: F401 -- the fixture

BUCKET = {
    "CHAOTIC_S3_ENDPOINT": "https://s3.example.com", "CHAOTIC_S3_BUCKET": "files",
    "CHAOTIC_S3_ACCESS_KEY_ID": "id", "CHAOTIC_S3_SECRET_ACCESS_KEY": "hush",
}


@pytest.fixture
def installed(server, tmp_path, monkeypatch):  # noqa: F811
    """A server with a bucket, and a `uv` that writes down how it was run."""
    module = server.project / "backend" / "app" / "services" / "attachment_move.py"
    module.parent.mkdir(parents=True)
    module.touch()
    server.write(BUCKET)
    ran, status, bin_dir = tmp_path / "ran.json", tmp_path / "status", tmp_path / "bin"
    status.write_text("0")
    bin_dir.mkdir()
    uv = bin_dir / "uv"
    uv.write_text(f"""#!/usr/bin/env python3
import fcntl, json, os, sys
with open({str(tmp_path / "upgrade.lock")!r}) as lock:
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        locked = False
    except BlockingIOError:
        locked = True
json.dump({{"args": sys.argv[1:], "env": dict(os.environ), "cwd": os.getcwd(), "locked": locked}}, open({str(ran)!r}, "w"))
sys.exit(int(open({str(status)!r}).read()))
""")
    uv.chmod(0o755)
    monkeypatch.setenv("PATH", f"{bin_dir}{os.pathsep}{os.environ['PATH']}")

    def invoke(*args):
        result = CliRunner().invoke(cli, ["system", "attachments", *args])
        how = json.loads(ran.read_text()) if ran.exists() else None
        return SimpleNamespace(exit_code=result.exit_code, output=" ".join(result.output.split()), ran=how)

    with patch("cli.system.UPGRADE_LOCK", tmp_path / "upgrade.lock"):
        yield SimpleNamespace(invoke=invoke, server=server, module=module, status=status, tmp=tmp_path)


def test_it_runs_the_servers_own_code_with_the_servers_settings(installed, monkeypatch):
    monkeypatch.setenv("CHAOTIC_S3_BUCKET", "this-shell")
    for name in ("CHAOTIC_ATTACHMENTS_DIR", "ATTACHMENTS_DIR", "s3_region"):
        monkeypatch.setenv(name, "/this/shell")

    result = installed.invoke("move-to-bucket")

    assert result.exit_code == 0, result.output
    assert result.ran["args"][-3:] == ["-m", "app.services.attachment_move", "move"]
    assert result.ran["cwd"] == str(installed.server.project / "backend")
    env = result.ran["env"]
    assert {name: env.get(name) for name in BUCKET} == BUCKET
    assert "/this/shell" not in env.values()
    assert env["DATABASE_URL"] == f"sqlite+aiosqlite:///{system.DATABASE_PATH}"
    assert "hush" not in result.output


def test_what_the_service_file_says_counts_until_it_is_written_again(installed):
    """As for the server, which was started from it."""
    installed.server.write({**BUCKET, "CHAOTIC_S3_BUCKET": "new"}, unit_settings=BUCKET)

    assert installed.invoke("move-to-bucket").ran["env"]["CHAOTIC_S3_BUCKET"] == "files"


def test_a_drop_in_wins(installed):
    with patch("cli.system._dropin_env", return_value={"CHAOTIC_S3_BUCKET": ("theirs", "x.conf")}):
        assert installed.invoke("move-to-bucket").ran["env"]["CHAOTIC_S3_BUCKET"] == "theirs"


def test_its_exit_status_is_passed_on(installed):
    installed.status.write_text("1")

    assert installed.invoke("move-to-bucket").exit_code == 1


def test_it_holds_the_lock_and_lets_go(installed):
    assert installed.invoke("move-to-bucket").ran["locked"]
    assert system.hold_upgrade_lock("upgrade")
    system.release_upgrade_lock()


def test_not_during_an_upgrade(installed):
    holder = subprocess.Popen(
        ["python3", "-c", "import fcntl,os,sys,time\nf=open(sys.argv[1],'w')\nfcntl.flock(f,fcntl.LOCK_EX)\n"
         "f.write(f'{os.getpid()}\\nupgrade\\n')\nf.flush()\nprint('ready',flush=True)\ntime.sleep(60)",
         str(installed.tmp / "upgrade.lock")], stdout=subprocess.PIPE)
    try:
        holder.stdout.readline()
        result = installed.invoke("move-to-bucket")
    finally:
        holder.kill()
        holder.communicate()

    assert result.exit_code == 1 and result.ran is None
    assert "Another `chaotic system upgrade` is running" in result.output


def test_an_older_server_is_told_to_upgrade(installed):
    installed.module.unlink()

    result = installed.invoke("move-to-bucket")

    assert result.exit_code == 1 and result.ran is None and "too old" in result.output


def test_without_a_server(installed):
    with patch("cli.system.is_server_installed", return_value=False):
        result = installed.invoke("move-to-bucket")

    assert result.exit_code == 1 and result.ran is None and "not installed" in result.output


@pytest.mark.parametrize("ends_itself", [True, False])
def test_stopping_it_waits_until_it_has_ended(installed, ends_itself):
    """A signal, here to the command alone: at a terminal both get it."""
    uv = installed.tmp / "bin" / "uv"
    uv.write_text(f"""#!/usr/bin/env python3
import os, signal, sys, time
os.kill(os.getppid(), signal.SIGINT)
def stop(*args):
    open({str(installed.tmp / "ended")!r}, "w").close()
    sys.exit(7)
signal.signal(signal.SIGTERM, stop)
time.sleep(0.5 if {ends_itself} else 60)
stop()
""")
    with patch("cli.system._STOPPING_SEC", 5 if ends_itself else 1):
        result = installed.invoke("move-to-bucket")

    assert result.exit_code == 7 and (installed.tmp / "ended").exists()


def test_clearing_the_disk_needs_a_flag_that_says_what_it_means(installed):
    result = installed.invoke("clear-disk")

    assert result.exit_code == 1 and result.ran is None
    assert "Nothing was deleted" in result.output and "only copy" in result.output
    assert "clear-disk --bucket-has-the-only-copy" in result.output


def test_clearing_the_disk(installed):
    result = installed.invoke("clear-disk", "--bucket-has-the-only-copy")

    assert result.exit_code == 0 and result.ran["locked"]
    assert result.ran["args"][-3:] == ["-m", "app.services.attachment_move", "clear"]
