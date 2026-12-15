"""cli.__version__ matches the installed package (CHT-1968)."""

import importlib
from importlib.metadata import PackageNotFoundError, version
from unittest import mock

from click.testing import CliRunner

import cli
from cli.main import cli as cli_group


def test_version_matches_package_metadata():
    assert cli.__version__ == version("chaotic-cli")


def test_version_matches_chaotic_version_output():
    result = CliRunner().invoke(cli_group, ["--version"])
    assert result.exit_code == 0
    assert result.output.strip().endswith(f"version {cli.__version__}")


def test_chaotic_version_prints_cli_version_not_its_own_lookup():
    """`--version` is bound to cli.__version__ at import, so the two can't drift."""
    params = {p.name: p for p in cli_group.params}
    assert "version" in params
    with mock.patch("importlib.metadata.version", return_value="9.9.9"):
        result = CliRunner().invoke(cli_group, ["--version"])
    assert result.output.strip().endswith(f"version {cli.__version__}")
    assert "9.9.9" not in result.output


def test_version_falls_back_when_not_installed():
    try:
        with mock.patch("importlib.metadata.version", side_effect=PackageNotFoundError):
            assert importlib.reload(cli).__version__ == "0+unknown"
    finally:
        importlib.reload(cli)
    assert cli.__version__ == version("chaotic-cli")
