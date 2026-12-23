"""Saving a setting an environment variable overrides says so, and status
and whoami say which server is in use (CHT-2237)."""
import json

import pytest
from click.testing import CliRunner

import cli.main as m
from cli import config


@pytest.fixture
def run(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "GLOBAL_CONFIG_DIR", tmp_path)
    monkeypatch.setattr(config, "_current_profile", None)
    monkeypatch.setattr(config, "load_local_config", lambda: {})
    for name in ("CHAOTIC_API_URL", "CHAOTIC_API_KEY", "CHAOTIC_TOKEN", "CHAOTIC_PROFILE"):
        monkeypatch.delenv(name, raising=False)
    return lambda *args: CliRunner().invoke(m.cli, args)


def test_set_url(run, monkeypatch):
    assert "Warning" not in run("config", "set-url", "http://localhost:1").output
    monkeypatch.setenv("CHAOTIC_API_URL", "http://other.example.com/api")
    flat = " ".join(run("config", "set-url", "http://localhost:1").output.split())
    assert "CHAOTIC_API_URL=http://other.example.com/api is set and overrides this" in flat


def test_set_key_never_shows_the_other_key(run, monkeypatch):
    assert "Warning" not in run("auth", "set-key", "ck_one").output
    monkeypatch.setenv("CHAOTIC_API_KEY", "ck_two")
    output = run("auth", "set-key", "ck_one").output
    assert "CHAOTIC_API_KEY is set and overrides this" in " ".join(output.split())
    assert "ck_two" not in output


def test_status_names_the_server_and_its_source(run, monkeypatch):
    assert "(the default)" in run("status").output
    run("config", "set-url", "http://localhost:1")
    assert "Server: http://localhost:1/api (saved)" in run("status").output
    monkeypatch.setenv("CHAOTIC_API_URL", "http://other.example.com/api")
    assert "Server: http://other.example.com/api (from CHAOTIC_API_URL)" in run("status").output
    status = json.loads(run("status", "--json").output)
    assert (status["api_url"], status["api_url_source"]) == ("http://other.example.com/api", "env")
