"""What an upgrade works with, handed to it (CHT-1389).

`system upgrade` changes a git checkout, a service, a database and the
installed packages, and asks the running server how it is. ServerOps holds
one part for each. The command makes the real one and passes it down; a
test makes one of its own (tests/fake_ops.py) and patches nothing.

Each attribute is the function of that name in system.py.
"""
from dataclasses import dataclass
from types import SimpleNamespace

import click

GIT = ("get_current_version", "get_current_commit", "get_latest_version", "fetch_updates", "resolve_commit",
       "is_ancestor", "describe_commit", "checkout_version", "git_query", "print_commit_list",
       "justfile_serves_socket")
SERVICE = ("is_server_installed", "load_server_json", "is_service_running", "service_state", "start_service",
           "stop_service", "wait_for_service_stop", "wait_for_service_settled", "socket_mode_installed",
           "socket_active", "restart_socket", "hold_deploy_gate", "release_deploy_gate", "deploy_gate_held",
           "reconcile_service_file", "restore_service_file", "listen_drops")
DB = ("create_backup", "restore_backup", "keep_database", "cleanup_old_backups", "database_in_use",
      "run_migrations", "fake_initial_blocker")
PROBE = ("health_check", "get_remote_version", "verify_deployed_commit", "free_space")
# The packages and bundles of a version, and the CLI itself.
RELEASE = ("prepare_release", "install_prepared_frontend", "refresh_next_app",
           "resync_checkout", "reinstall_cli_after_upgrade", "installed_cli_is_stale", "print_closing_path_cli_warning")


@dataclass
class ServerOps:
    git: SimpleNamespace
    service: SimpleNamespace
    db: SimpleNamespace
    probe: SimpleNamespace
    release: SimpleNamespace

    @classmethod
    def real(cls) -> "ServerOps":
        from . import system

        def part(names: tuple[str, ...]) -> SimpleNamespace:
            return SimpleNamespace(**{
                name: getattr(system, name, None) or getattr(system, f"_{name}") for name in names})
        return cls(part(GIT), part(SERVICE), part(DB), part(PROBE), part(RELEASE))


def for_command() -> ServerOps:
    """The one this command was given (`ops` in click's `obj`), or the real one."""
    ctx = click.get_current_context(silent=True)
    return (ctx.obj or {}).get("ops") or ServerOps.real() if ctx else ServerOps.real()
