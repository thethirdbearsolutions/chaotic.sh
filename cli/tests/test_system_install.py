"""Tests for `chaotic system install`'s final success/failure banner (CHT-1221).

The final "Chaotic is running" banner used to print unconditionally after
the `if not no_start:` block in system.py's `system_install()`, regardless
of whether the server actually started. These lock in the fix: the banner
now only fires when start_service() succeeded AND health_check() passed;
every other path (--no-start, port already in use, health-check timeout)
gets a truthful "Installed." summary instead.
"""
from pathlib import Path
from unittest.mock import patch, MagicMock

from click.testing import CliRunner

from cli.main import cli


def _install_patches(**overrides):
    """Every system_install() side effect except the ones each test varies
    (is_port_in_use / start_service / health_check / --no-start)."""
    patches = dict(
        get_os=MagicMock(return_value="darwin"),
        validate_repo_url=MagicMock(return_value=True),
        validate_host=MagicMock(return_value=True),
        validate_port=MagicMock(return_value=True),
        validate_git_ref=MagicMock(return_value=True),
        is_server_installed=MagicMock(return_value=False),
        check_all_prerequisites=MagicMock(return_value={"git": True, "uv": True, "just": True}),
        print_prerequisites_status=MagicMock(return_value=True),
        run_command=MagicMock(return_value=MagicMock(returncode=1, stdout="")),
        run_migrations=MagicMock(return_value=(True, "Migrations applied")),
        generate_secret_key=MagicMock(return_value="secret"),
        save_server_json=MagicMock(),
        write_service_file=MagicMock(return_value=Path("/tmp/chaotic-service")),
        set_api_url=MagicMock(),
    )
    patches.update(overrides)
    return patches


def _run_install(tmp_path, *, no_start=False, port_in_use=False, start_ok=True, health_ok=True, **overrides):
    patches = _install_patches(
        **overrides,
        GLOBAL_CONFIG_DIR=tmp_path,
        SERVER_DIR=tmp_path / "server",
        DATA_DIR=tmp_path / "data",
        LOGS_DIR=tmp_path / "logs",
        is_port_in_use=MagicMock(return_value=port_in_use),
        start_service=MagicMock(return_value=start_ok),
        health_check=MagicMock(return_value=health_ok),
    )
    with patch.multiple("cli.system", **patches):
        runner = CliRunner()
        args = ["system", "install", "--yes"]
        if no_start:
            args.append("--no-start")
        return runner.invoke(cli, args)


class TestSystemInstallBanner:
    """The success banner must reflect what actually happened."""

    def test_true_success_shows_running_banner(self, tmp_path):
        """start_service() OK + health_check() OK -> real success banner."""
        result = _run_install(tmp_path, start_ok=True, health_ok=True)
        assert result.exit_code == 0, result.output
        assert "Chaotic is running at" in result.output
        assert "Installed. Run 'chaotic system start'" not in result.output

    def test_no_start_does_not_claim_running(self, tmp_path):
        """--no-start deliberately skips starting the server."""
        result = _run_install(tmp_path, no_start=True)
        assert result.exit_code == 0, result.output
        assert "Chaotic is running at" not in result.output
        assert "Installed. Run 'chaotic system start' when ready." in result.output

    def test_port_in_use_does_not_claim_running(self, tmp_path):
        """Port already in use -> server was never started."""
        result = _run_install(tmp_path, port_in_use=True)
        assert result.exit_code == 0, result.output
        assert "Chaotic is running at" not in result.output
        assert "Installed. Run 'chaotic system start' when ready." in result.output

    def test_health_check_timeout_does_not_claim_running(self, tmp_path):
        """start_service() succeeded but health_check() timed out -- the
        server may not actually be serving requests yet."""
        result = _run_install(tmp_path, start_ok=True, health_ok=False)
        assert result.exit_code == 0, result.output
        assert "Chaotic is running at" not in result.output
        assert "Installed. Run 'chaotic system start' when ready." in result.output

    def test_start_service_failure_exits_before_banner(self, tmp_path):
        """start_service() returning False is already a hard failure
        (SystemExit(1)) -- confirm neither banner prints."""
        result = _run_install(tmp_path, start_ok=False)
        assert result.exit_code == 1
        assert "Chaotic is running at" not in result.output
        assert "Installed. Run 'chaotic system start' when ready." not in result.output


class TestSystemInstallRepeatsThePathWarning:
    """Review M1 (CHT-1695): the PATH warning printed when the CLI was
    installed is repeated in the closing summary."""

    def test_summary_carries_the_warning(self, tmp_path):
        def migrate(fake_initial=False, progress=None, reinstall=True):
            progress.update(cli_installed=True, cli_path_warning="`chaotic` is not on this shell's PATH")
            return True, "Migrations applied"

        result = _run_install(tmp_path, run_migrations=MagicMock(side_effect=migrate))
        assert result.exit_code == 0, result.output
        tail = result.output[result.output.index("Chaotic is running at"):]
        assert "Warning: `chaotic` is not on this shell's PATH" in tail
        assert tail.index("Warning:") < tail.index("Next steps:")


EARLIER = "e" * 64


class TestResumePartialInstall:
    """An install that failed after the clone used to leave a state
    neither install (refused: "already installed") nor upgrade (never
    writes the service file or server.json) could finish (CHT-1319)."""

    def _run(self, tmp_path, *, service_present, previous, args=(), **overrides):
        saved = {}
        service = tmp_path / "chaotic.service"
        if service_present:
            service.write_text("[Unit]\n")
        overrides.setdefault("get_service_file_path", MagicMock(return_value=service))
        patches = _install_patches(
            is_server_installed=MagicMock(return_value=True),
            load_server_json=MagicMock(return_value=dict(previous)),
            save_server_json=MagicMock(side_effect=lambda data: saved.update(data)),
            GLOBAL_CONFIG_DIR=tmp_path,
            SERVER_DIR=tmp_path / "server",
            DATA_DIR=tmp_path / "data",
            LOGS_DIR=tmp_path / "logs",
            start_service=MagicMock(return_value=True),
            health_check=MagicMock(return_value=True),
            **{"is_port_in_use": MagicMock(return_value=False), **overrides},
        )
        with patch.multiple("cli.system", **patches):
            result = CliRunner().invoke(cli, ["system", "install", "--yes", *args])
        return result, saved, patches

    def test_a_complete_install_is_still_refused(self, tmp_path):
        result, saved, patches = self._run(tmp_path, service_present=True, previous={"secret_key": "s"})
        assert result.exit_code == 1
        assert "already installed" in result.output
        patches["write_service_file"].assert_not_called()
        assert saved == {}

    def test_a_partial_install_is_resumed(self, tmp_path):
        result, saved, patches = self._run(tmp_path, service_present=False, previous={})
        assert result.exit_code == 0, result.output
        assert "did not finish" in result.output
        assert "Chaotic is running" in result.output
        patches["run_migrations"].assert_called_once()
        patches["write_service_file"].assert_called_once()
        assert saved["secret_key"] == "secret"

    def test_resume_keeps_the_earlier_secret_host_port_and_settings(self, tmp_path):
        previous = {"secret_key": EARLIER, "host": "0.0.0.0", "port": 25000,
                    "settings": {"APP_BASE_URL": "https://chaotic.example.com"}, "extra": 1}
        result, saved, patches = self._run(tmp_path, service_present=False, previous=previous)
        assert result.exit_code == 0, result.output
        assert "Keeping the SECRET_KEY" in result.output
        assert "host 0.0.0.0, port 25000" in result.output
        patches["generate_secret_key"].assert_not_called()
        assert saved["secret_key"] == EARLIER
        assert (saved["host"], saved["port"]) == ("0.0.0.0", 25000)
        assert saved["settings"] == {"APP_BASE_URL": "https://chaotic.example.com"}
        assert saved["extra"] == 1
        port, secret, host, settings = patches["write_service_file"].call_args.args
        assert (port, secret, host) == (25000, EARLIER, "0.0.0.0")

    def test_options_given_again_win_over_the_earlier_attempt(self, tmp_path):
        previous = {"secret_key": EARLIER, "host": "0.0.0.0", "port": 25000}
        result, saved, _ = self._run(tmp_path, service_present=False, previous=previous,
                                     args=("--port", "26000", "--host", "127.0.0.1"))
        assert result.exit_code == 0, result.output
        assert (saved["host"], saved["port"]) == ("127.0.0.1", 26000)

    def test_a_broken_stored_port_falls_back_to_the_default(self, tmp_path):
        result, saved, _ = self._run(tmp_path, service_present=False,
                                     previous={"port": "nope", "host": 7})
        assert result.exit_code == 0, result.output
        from cli.config import DEFAULT_PORT
        assert (saved["host"], saved["port"]) == ("127.0.0.1", DEFAULT_PORT)

    def test_a_symlinked_service_file_counts_as_installed(self, tmp_path):
        service = tmp_path / "chaotic.service"
        service.symlink_to(tmp_path / "missing-target")
        result, _, patches = self._run(tmp_path, service_present=False, previous={},
                                       get_service_file_path=MagicMock(return_value=service))
        assert result.exit_code == 1
        assert "already installed" in result.output


class TestResumeSafety:
    """PR #605 review: a checkout without a service file can also be a
    server run by hand, or one whose database is already migrated."""

    def _run(self, tmp_path, previous, args=(), **overrides):
        return TestResumePartialInstall()._run(tmp_path, service_present=False, previous=previous,
                                               args=args, **overrides)

    def test_a_hand_edited_secret_is_refused(self, tmp_path):
        result, saved, patches = self._run(tmp_path, {"secret_key": "short"})
        assert result.exit_code == 1
        assert "secret_key is not one this CLI wrote" in result.output
        patches["run_migrations"].assert_not_called()

    def test_a_running_server_is_refused(self, tmp_path):
        result, saved, patches = self._run(tmp_path, {"secret_key": EARLIER},
                                           is_port_in_use=MagicMock(return_value=True))
        assert result.exit_code == 1
        assert "Something is listening" in result.output
        patches["run_migrations"].assert_not_called()

    def test_the_database_is_backed_up_before_migrating(self, tmp_path):
        db = tmp_path / "data" / "chaotic.db"
        db.parent.mkdir(parents=True)
        db.write_bytes(b"x")
        order = []
        backup = MagicMock(side_effect=lambda **kw: order.append("backup") or tmp_path / "b.db")
        migrate = MagicMock(side_effect=lambda **kw: order.append("migrate") or (True, "ok"))
        result, _, _ = self._run(tmp_path, {"secret_key": EARLIER}, DATABASE_PATH=db,
                                 create_backup=backup, run_migrations=migrate)
        assert result.exit_code == 0, result.output
        assert order == ["backup", "migrate"]
        backup.assert_called_once_with(attachments=False)

    def test_a_failed_backup_stops_the_resume(self, tmp_path):
        db = tmp_path / "data" / "chaotic.db"
        db.parent.mkdir(parents=True)
        db.write_bytes(b"x")
        result, _, patches = self._run(tmp_path, {"secret_key": EARLIER}, DATABASE_PATH=db,
                                       create_backup=MagicMock(side_effect=OSError("disk full")))
        assert result.exit_code == 1
        assert "Backup failed" in result.output
        patches["run_migrations"].assert_not_called()

    def test_settings_are_checked_together_and_bad_stored_ones_left_out(self, tmp_path):
        previous = {"secret_key": EARLIER,
                    "settings": {"APP_BASE_URL": "https://chaotic.example.com", "OAUTH_ENABLED": "maybe"}}
        result, saved, patches = self._run(tmp_path, previous, args=("--config", "OAUTH_ENABLED=true"))
        assert result.exit_code == 0, result.output
        assert saved["settings"] == {"APP_BASE_URL": "https://chaotic.example.com", "OAUTH_ENABLED": "true"}
        assert patches["write_service_file"].call_args.args[3] == saved["settings"]

    def test_a_stored_invalid_setting_stays_in_server_json_but_not_the_service_file(self, tmp_path):
        """PR #605 re-review A: a resume must not erase a stored entry, as
        upgrade and reconfigure never do; it only keeps it out of the unit."""
        previous = {"secret_key": EARLIER, "settings": {"OAUTH_ENABLED": "maybe"}}
        result, saved, patches = self._run(tmp_path, previous)
        assert result.exit_code == 0, result.output
        assert "stay in server.json" in " ".join(result.output.split())
        assert saved["settings"] == {"OAUTH_ENABLED": "maybe"}
        assert patches["write_service_file"].call_args.args[3] == {}

    def test_an_empty_stored_secret_is_replaced(self, tmp_path):
        result, saved, _ = self._run(tmp_path, {"secret_key": ""})
        assert result.exit_code == 0, result.output
        assert saved["secret_key"] == "secret"

    def test_a_running_server_is_refused_with_no_start_too(self, tmp_path):
        result, _, patches = TestResumePartialInstall()._run(
            tmp_path, service_present=False, previous={"secret_key": EARLIER}, args=("--no-start",),
            is_port_in_use=MagicMock(return_value=True))
        assert result.exit_code == 1
        patches["run_migrations"].assert_not_called()

    def test_an_incomplete_combination_is_refused(self, tmp_path):
        result, _, patches = self._run(tmp_path, {"secret_key": EARLIER}, args=("--config", "OAUTH_ENABLED=true"))
        assert result.exit_code == 1
        patches["run_migrations"].assert_not_called()

    def test_a_bad_stored_host_and_port_fall_back_with_real_validation(self, tmp_path):
        from cli import system
        result, saved, _ = self._run(tmp_path, {"secret_key": EARLIER, "host": "0.0.0.0\n", "port": True},
                                     validate_host=system.validate_host, validate_port=system.validate_port)
        assert result.exit_code == 0, result.output
        assert (saved["host"], saved["port"]) == ("127.0.0.1", system.DEFAULT_PORT)


class TestResumeTarget:
    """A resume moves to the newest release, never backwards."""

    def _call(self, direction, latest="v2"):
        from cli import system

        rc = MagicMock()
        with patch.multiple(system, get_latest_version=MagicMock(return_value=latest),
                            get_current_commit=MagicMock(return_value="aaa"),
                            resolve_commit=MagicMock(return_value="bbb"),
                            upgrade_direction=MagicMock(return_value=direction),
                            describe_commit=MagicMock(return_value="v1"),
                            run_command=rc):
            system._checkout_newest_release_for_resume()
        return rc

    def test_forward_checks_out_the_newest_release(self):
        rc = self._call("forward")
        rc.assert_called_once()
        assert rc.call_args.args[0] == ["git", "checkout", "v2"]

    def test_backward_diverged_or_unknown_stays_put(self):
        """A branch checkout pulled to its tip is ahead of the newest tag
        ("backward"), so a resume without --version stays on the branch."""
        for direction in ("backward", "diverged", "same", "unknown"):
            self._call(direction).assert_not_called()

    def test_no_tag_stays_put(self):
        self._call("forward", latest=None).assert_not_called()


def test_validate_host_refuses_a_trailing_newline():
    from cli.system import validate_host

    assert validate_host("127.0.0.1")
    assert not validate_host("127.0.0.1\n")


class TestBundleResetBeforePull:
    """A checkout whose committed bundle an in-place build dirtied made
    `git pull --ff-only` refuse (CHT-1192, folded into CHT-1319)."""

    def test_tracked_bundles_are_checked_out_before_the_pull(self, tmp_path):
        from cli import system

        calls = []

        def fake(cmd, cwd=None, check=True, **kw):
            calls.append(cmd)
            out = "frontend/static/js/app.bundle.js\n" if cmd[:2] in (["git", "ls-files"], ["git", "diff"]) else ""
            return MagicMock(returncode=0, stdout=out)

        with patch.object(system, "run_command", side_effect=fake):
            system._reset_committed_bundles(tmp_path)
        assert calls[0][:3] == ["git", "ls-files", "--"]
        assert "frontend/static/js/editor.bundle.js" in calls[0]
        assert calls[1][:3] == ["git", "diff", "--name-only"]
        assert calls[2] == ["git", "checkout", "--", "frontend/static/js/app.bundle.js"]

    def test_clean_bundles_are_not_checked_out(self, tmp_path):
        from cli import system

        calls = []

        def fake(cmd, cwd=None, check=True, **kw):
            calls.append(cmd)
            out = "frontend/static/js/app.bundle.js\n" if cmd[:2] == ["git", "ls-files"] else ""
            return MagicMock(returncode=0, stdout=out)

        with patch.object(system, "run_command", side_effect=fake):
            system._reset_committed_bundles(tmp_path)
        assert not any(c[:2] == ["git", "checkout"] for c in calls)

    def test_nothing_tracked_means_no_checkout(self, tmp_path):
        from cli import system

        with patch.object(system, "run_command", return_value=MagicMock(returncode=0, stdout="")) as rc:
            system._reset_committed_bundles(tmp_path)
        assert rc.call_count == 1

    def test_a_failing_git_is_not_fatal(self, tmp_path):
        from cli import system

        with patch.object(system, "run_command", side_effect=OSError("no git")):
            system._reset_committed_bundles(tmp_path)

    def test_install_over_an_existing_checkout_resets_then_pulls(self, tmp_path):
        server = tmp_path / "server"
        (server / ".git").mkdir(parents=True)
        calls = []

        def fake(cmd, cwd=None, check=True, **kw):
            calls.append(cmd)
            return MagicMock(returncode=0 if cmd[:2] == ["git", "symbolic-ref"] else 1, stdout="")

        result = _run_install(tmp_path, run_command=MagicMock(side_effect=fake))
        assert result.exit_code == 0, result.output
        firsts = [c[:2] for c in calls]
        assert firsts.index(["git", "ls-files"]) < firsts.index(["git", "pull"])

    def test_a_detached_checkout_is_not_pulled(self, tmp_path):
        """A checkout on a release tag: the pull could only fail and warn."""
        server = tmp_path / "server"
        (server / ".git").mkdir(parents=True)
        calls = []

        def fake(cmd, cwd=None, check=True, **kw):
            calls.append(cmd)
            return MagicMock(returncode=1, stdout="")

        result = _run_install(tmp_path, run_command=MagicMock(side_effect=fake))
        assert result.exit_code == 0, result.output
        assert ["git", "fetch", "--tags"] in calls
        assert not any(c[:2] == ["git", "pull"] for c in calls)
        assert "Could not update" not in result.output
