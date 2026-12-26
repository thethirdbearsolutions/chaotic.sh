"""`chaotic system uninstall` (CHT-179): stops the server, removes its
service, timer, code and logs, and deletes the data only when told to."""
import json
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from click.testing import CliRunner

from cli.main import cli


@pytest.fixture
def home(tmp_path):
    """A fake ~/.chaotic with an installed server, data and a service file."""
    root = tmp_path / "chaotic"
    server = root / "server"
    server.mkdir(parents=True)
    (server / "justfile").write_text("serve-prod:\n")
    data = root / "data"
    data.mkdir()
    (data / "chaotic.db").write_text("db")
    (data / "chaotic.db.backup-20261201").write_text("backup")
    (root / "logs").mkdir()
    (root / "server.json").write_text(json.dumps({"port": 24300, "secret_key": "s"}))
    units = tmp_path / "units"
    units.mkdir()
    service = units / "chaotic.service"
    service.write_text("[Service]\n")
    return {"root": root, "server": server, "data": data, "units": units, "service": service}


def _run(home, args, *, stops=True, running=True, config=None, input=None):
    saved = {}
    config = dict(config or {})
    calls = MagicMock()
    patches = dict(
        GLOBAL_CONFIG_DIR=home["root"],
        SERVER_DIR=home["server"],
        PROJECT_DIR=home["server"],
        DATA_DIR=home["data"],
        LOGS_DIR=home["root"] / "logs",
        SERVER_JSON=home["root"] / "server.json",
        SERVICE_BACKUP_DIR=home["root"] / "service-backups",
        STAGING_DIR=home["root"] / "staging",
        get_os=MagicMock(return_value="linux"),
        get_systemd_user_dir=MagicMock(return_value=home["units"]),
        get_service_file_path=MagicMock(return_value=home["service"]),
        is_service_running=MagicMock(return_value=running),
        _socket_active=MagicMock(return_value=False),
        stop_service=MagicMock(return_value=stops),
        run_command=calls,
        _daemon_reload=MagicMock(return_value=True),
        _refuse_if_upgrade_locked=MagicMock(),
        load_global_config=MagicMock(side_effect=lambda: dict(config)),
        save_global_config=MagicMock(side_effect=lambda c: saved.update(config=c)),
    )
    with patch.multiple("cli.system", **patches):
        result = CliRunner().invoke(cli, ["system", "uninstall", *args], input=input)
    result.saved_config = saved.get("config")
    result.stop_service = patches["stop_service"]
    return result


def test_keep_data_removes_the_server_and_keeps_the_data(home):
    result = _run(home, ["--yes", "--keep-data"])
    assert result.exit_code == 0, result.output
    assert not home["server"].exists() and not (home["root"] / "logs").exists()
    assert not home["service"].exists()
    assert (home["data"] / "chaotic.db").exists()
    assert (home["root"] / "server.json").exists()
    assert "Kept the data" in result.output
    result.stop_service.assert_called_once()


def test_delete_data_removes_the_data_and_its_backups(home):
    result = _run(home, ["--yes", "--delete-data"])
    assert result.exit_code == 0, result.output
    assert not home["data"].exists()
    assert not (home["root"] / "server.json").exists()


def test_yes_alone_refuses_to_guess_about_the_data(home):
    result = _run(home, ["--yes"])
    assert result.exit_code == 2
    assert "--keep-data or --delete-data" in result.output
    assert home["server"].exists() and home["service"].exists()
    result.stop_service.assert_not_called()


def test_asked_and_answered_no_keeps_the_data(home):
    result = _run(home, [], input="y\nn\n")
    assert result.exit_code == 0, result.output
    assert not home["server"].exists()
    assert (home["data"] / "chaotic.db").exists()


def test_asked_and_answered_yes_deletes_the_data(home):
    result = _run(home, [], input="y\ny\n")
    assert result.exit_code == 0, result.output
    assert not home["data"].exists()


def test_declining_changes_nothing(home):
    result = _run(home, ["--keep-data"], input="n\n")
    assert result.exit_code == 0
    assert "Nothing was changed" in result.output
    assert home["server"].exists() and home["service"].exists()
    result.stop_service.assert_not_called()


def test_a_server_that_does_not_stop_is_left_whole(home):
    result = _run(home, ["--yes", "--delete-data"], stops=False)
    assert result.exit_code == 1
    assert "nothing was removed" in result.output
    assert home["server"].exists() and home["data"].exists() and home["service"].exists()


def test_a_stopped_server_is_not_stopped_again(home):
    result = _run(home, ["--yes", "--keep-data"], running=False)
    assert result.exit_code == 0, result.output
    result.stop_service.assert_not_called()
    assert not home["service"].exists()


def test_the_cli_forgets_the_local_server(home):
    config = {"api_url": "http://localhost:24300/api", "token": "t", "other": 1}
    result = _run(home, ["--yes", "--delete-data"], config=config)
    assert result.exit_code == 0, result.output
    assert result.saved_config == {"other": 1}


def test_a_kept_account_keeps_its_token(home):
    config = {"api_url": "http://localhost:24300/api", "token": "t"}
    result = _run(home, ["--yes", "--keep-data"], config=config)
    assert result.saved_config == {"token": "t"}


def test_a_cli_pointed_elsewhere_is_left_alone(home):
    config = {"api_url": "https://tracker.example/api", "token": "t"}
    result = _run(home, ["--yes", "--delete-data"], config=config)
    assert result.exit_code == 0, result.output
    assert result.saved_config is None


def test_nothing_installed_says_so(home, tmp_path):
    import shutil
    shutil.rmtree(home["server"])
    home["service"].unlink()
    result = _run(home, ["--yes"])
    assert result.exit_code == 0
    assert "not installed" in result.output
    assert "still in" in result.output


def test_json_without_yes_asks_for_it(home):
    result = _run(home, ["--json", "--keep-data"])
    assert result.exit_code == 2
    assert home["server"].exists()
