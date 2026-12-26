"""`chaotic system uninstall` (CHT-179): stops the server, removes its
service, timer, code and logs, and deletes the data only when told to."""
import json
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


def _run(home, args, *, stops=True, running=True, config=None, input=None, timer=False, timer_stops=True, extra=None):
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
        is_port_in_use=MagicMock(return_value=False),
        wait_for_service_settled=MagicMock(return_value="active" if running else "inactive"),
        require_profile_choice=MagicMock(),
        load_global_config=MagicMock(side_effect=lambda: dict(config)),
        save_global_config=MagicMock(side_effect=lambda c: saved.update(config=c)),
    )
    patches.update(extra or {})
    if timer:
        (home["units"] / "chaotic-upgrade.timer").write_text("[Timer]\n")
    systemctl = MagicMock(return_value=MagicMock(stdout="inactive\n"))
    remove_units = MagicMock(return_value=timer_stops)
    with patch.multiple("cli.system", **patches), \
            patch("cli.auto_upgrade._systemctl", systemctl), patch("cli.auto_upgrade._remove_units", remove_units):
        result = CliRunner().invoke(cli, ["system", "uninstall", *args], input=input)
    result.remove_units = remove_units
    result.saved_config = saved.get("config")
    result.stop_service = patches["stop_service"]
    return result


def test_keep_data_removes_the_server_and_keeps_the_data(home):
    result = _run(home, ["--yes", "--keep-data"])
    assert result.exit_code == 0, result.output
    assert not home["server"].exists() and not (home["root"] / "logs").exists()
    assert not home["service"].exists()
    assert (home["data"] / "chaotic.db").exists()
    # Moved in with the data: it may hold a bucket's only keys.
    assert not (home["root"] / "server.json").exists()
    kept = home["data"] / "server.json.uninstalled"
    assert json.loads(kept.read_text())["port"] == 24300
    assert "settings (any bucket keys among them)" in result.output
    assert "Kept " in result.output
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


def test_a_stop_that_fails_on_a_server_not_running_goes_on(home):
    """Asked to stop whatever it reads as (a crash-looping unit, a loaded
    launchd job); a failed stop of one that isn't running is no reason to stop."""
    result = _run(home, ["--yes", "--keep-data"], running=False, stops=False)
    assert result.exit_code == 0, result.output
    result.stop_service.assert_called_once()
    assert not home["service"].exists()


def test_the_cli_forgets_the_local_server(home):
    config = {"api_url": "http://localhost:24300/api", "token": "t", "other": 1}
    result = _run(home, ["--yes", "--delete-data"], config=config)
    assert result.exit_code == 0, result.output
    assert result.saved_config == {"other": 1}
    assert "Signed this profile of the chaotic command out" in result.output


def test_kept_data_keeps_the_cli_pointing_there(home):
    config = {"api_url": "http://localhost:24300/api", "token": "t"}
    result = _run(home, ["--yes", "--keep-data"], config=config)
    assert result.saved_config is None
    assert "still points at http://localhost:24300/api" in result.output
    assert "sign in again" in result.output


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


def test_cli_forgets_team_and_project_with_the_data(home):
    config = {"api_url": "http://localhost:24300/api", "token": "t", "current_team": "T", "current_project": "P"}
    result = _run(home, ["--yes", "--delete-data"], config=config)
    assert result.saved_config == {}


def test_the_timer_goes_too(home):
    result = _run(home, ["--yes", "--keep-data"], timer=True)
    assert result.exit_code == 0, result.output
    result.remove_units.assert_called_once()
    assert "Auto-upgrade timer removed" in result.output


def test_a_server_that_does_not_stop_keeps_its_timer(home):
    result = _run(home, ["--yes", "--keep-data"], timer=True, stops=False)
    assert result.exit_code == 1
    result.remove_units.assert_not_called()
    assert "Auto-upgrade timer removed" not in result.output


def test_a_timer_that_will_not_stop_leaves_the_rest(home):
    result = _run(home, ["--yes", "--delete-data"], timer=True, timer_stops=False)
    assert result.exit_code == 1
    assert "still running" in result.output
    assert home["server"].exists() and home["data"].exists() and home["service"].exists()


def test_it_takes_the_real_upgrade_lock_and_lets_it_go(home):
    """Not mocked: a label the lock doesn't know crashed every run (loop)."""
    from cli import system
    result = _run(home, ["--yes", "--keep-data"])
    assert result.exit_code == 0, result.output
    assert system._upgrade_lock_fd is None


def test_refused_while_another_system_command_holds_the_lock(home):
    from cli import system
    with patch.object(system, "hold_upgrade_lock", return_value=False), \
            patch.object(system, "_upgrade_lock_holder", return_value=("123", "upgrade")), \
            patch.object(system, "_process_exists", return_value=True), \
            patch.object(system, "_UPGRADE_LOCK_REREADS", 0):
        result = _run(home, ["--keep-data"], input="y\n")
    assert result.exit_code == 1
    assert "Another `chaotic system upgrade` is running" in result.output
    assert "Remove the server?" not in result.output
    assert home["server"].exists()


def test_profile_ambiguity_is_refused_before_anything_goes(home):
    from cli.config import ProfileAmbiguityError
    refuse = MagicMock(side_effect=ProfileAmbiguityError("Multiple profiles found but CHAOTIC_PROFILE not set"))
    result = _run(home, ["--yes", "--delete-data"], extra={"require_profile_choice": refuse})
    assert result.exit_code != 0
    assert home["server"].exists() and home["data"].exists()
    result.stop_service.assert_not_called()


def test_kept_data_can_be_deleted_later(home):
    import shutil
    shutil.rmtree(home["server"])
    home["service"].unlink()
    # The earlier run moved server.json in with the data.
    (home["root"] / "server.json").replace(home["data"] / "server.json.uninstalled")
    (home["data"] / "server.json.uninstalled").write_text(json.dumps({"port": 24301}))
    config = {"api_url": "http://localhost:24301/api", "token": "t", "current_team": "T"}
    result = _run(home, ["--yes", "--delete-data"], config=config)
    assert result.exit_code == 0, result.output
    assert not home["data"].exists()
    assert result.saved_config == {}


def test_kept_data_says_how_to_delete_it(home):
    import shutil
    shutil.rmtree(home["server"])
    home["service"].unlink()
    result = _run(home, ["--yes", "--keep-data"])
    assert result.exit_code == 0
    assert "--delete-data" in result.output and home["data"].exists()


def test_a_kept_data_delete_without_a_known_port_leaves_the_cli_alone(home):
    import shutil
    shutil.rmtree(home["server"])
    home["service"].unlink()
    (home["root"] / "server.json").unlink()
    config = {"api_url": "http://localhost:9999/api", "token": "someone else's dev server"}
    result = _run(home, ["--yes", "--delete-data"], config=config)
    assert result.exit_code == 0, result.output
    assert result.saved_config is None
    assert "left alone" in result.output


def test_a_symlinked_data_dir_loses_only_the_link(home, tmp_path):
    elsewhere = tmp_path / "elsewhere"
    home["data"].rename(elsewhere)
    home["data"].symlink_to(elsewhere)
    result = _run(home, ["--yes", "--delete-data"])
    assert result.exit_code == 1
    assert (elsewhere / "chaotic.db").exists()
    assert not home["data"].is_symlink()
    assert "the link is removed" in result.output
    assert "uninstalled." not in result.output


def test_data_an_unfinished_upgrade_left_is_not_kept(home):
    """The next upgrade puts it right from the journal: finish that first."""
    from cli import system
    system.UPGRADE_JOURNAL.write_text("{}")
    result = _run(home, ["--yes", "--keep-data"])
    assert result.exit_code != 0
    assert "chaotic system upgrade" in result.output
    assert system.UPGRADE_JOURNAL.exists() and home["server"].exists()
    result.stop_service.assert_not_called()


def test_a_stop_still_running_in_systemd_is_not_taken_for_done(home):
    result = _run(home, ["--yes", "--delete-data"], running=False, stops=False,
                  extra={"wait_for_service_settled": MagicMock(return_value="deactivating")})
    assert result.exit_code == 1
    assert "nothing was removed" in result.output
    assert home["server"].exists() and home["data"].exists()


def test_leftovers_go_only_when_agreed(home):
    import shutil
    shutil.rmtree(home["server"])
    home["service"].unlink()
    (home["root"] / "server.json").unlink()
    shutil.rmtree(home["data"])
    result = _run(home, [], input="n\n")
    assert result.exit_code == 0
    assert (home["root"] / "logs").exists()
    result = _run(home, ["--yes"])
    assert result.exit_code == 0, result.output
    assert not (home["root"] / "logs").exists()
    assert "Removed them" in result.output


def test_the_journal_goes_with_deleted_data(home):
    from cli import system
    system.UPGRADE_JOURNAL.write_text("{}")
    result = _run(home, ["--yes", "--delete-data"])
    assert result.exit_code == 0, result.output
    assert not system.UPGRADE_JOURNAL.exists()


def test_an_earlier_kept_settings_file_is_never_overwritten(home):
    (home["data"] / "server.json.uninstalled").write_text('{"secret_key": "the first"}')
    result = _run(home, ["--yes", "--keep-data"])
    assert result.exit_code == 0, result.output
    assert json.loads((home["data"] / "server.json.uninstalled").read_text()) == {"secret_key": "the first"}
    newer = [p for p in home["data"].iterdir() if p.name.startswith("server.json.uninstalled-")]
    assert len(newer) == 1 and json.loads(newer[0].read_text())["port"] == 24300


def test_attachments_kept_elsewhere_are_named(home):
    (home["root"] / "server.json").write_text(json.dumps(
        {"port": 24300, "settings": {"CHAOTIC_S3_BUCKET": "team-files"}}))
    result = _run(home, ["--delete-data"], input="y\n")
    assert result.exit_code == 0, result.output
    assert "attachments kept in the bucket team-files" in result.output


def test_the_summary_says_the_data_goes_with_delete_data(home):
    result = _run(home, ["--delete-data"], input="n\n")
    assert "the database, attachments stored there and every backup" in result.output
    assert home["data"].exists()


def test_markers_and_leftovers_are_removed(home):
    from cli import system
    for marker in (system.DEPLOY_HOLD, system.STOPPED_BY_HAND):
        marker.write_text("")
    (home["root"] / "service-backups").mkdir()
    result = _run(home, ["--yes", "--keep-data"])
    assert result.exit_code == 0, result.output
    assert not system.DEPLOY_HOLD.exists() and not system.STOPPED_BY_HAND.exists()
    assert not (home["root"] / "service-backups").exists()


def test_a_server_dir_install_did_not_make_is_left(home):
    """No justfile and no service: not install's, so not removed."""
    (home["server"] / "justfile").unlink()
    (home["server"] / "mine.txt").write_text("keep")
    home["service"].unlink()
    result = _run(home, ["--yes", "--keep-data"])
    assert result.exit_code == 0
    assert (home["server"] / "mine.txt").exists()
    assert "not installed" in result.output


def test_macos_unloads_and_deletes_the_plist(home):
    plist = home["units"] / "com.chaotic.server.plist"
    plist.write_text("<plist/>")
    result = _run(home, ["--yes", "--keep-data"], extra={
        "get_os": MagicMock(return_value="darwin"), "get_service_file_path": MagicMock(return_value=plist)})
    assert result.exit_code == 0, result.output
    assert not plist.exists()
    result.stop_service.assert_called_once()


def test_a_hand_run_server_without_a_service_is_left_running(home):
    home["service"].unlink()
    result = _run(home, ["--yes", "--delete-data"], extra={"is_port_in_use": MagicMock(return_value=True)})
    assert result.exit_code == 1
    assert "Something is serving on port 24300" in result.output
    assert home["server"].exists() and home["data"].exists()
