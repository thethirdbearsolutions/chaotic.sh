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
    assert cli.__version__ in result.output


def test_version_falls_back_when_not_installed():
    with mock.patch("importlib.metadata.version", side_effect=PackageNotFoundError):
        assert importlib.reload(cli).__version__ == "0+unknown"
    importlib.reload(cli)
    assert cli.__version__ == version("chaotic-cli")
