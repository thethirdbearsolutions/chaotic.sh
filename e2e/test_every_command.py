"""Every `chaotic` command, succeeding against a real server (CHT-2470).

One team's story, told in commands: each answers `--json` with one JSON
value and exits 0. A new command joins the story, or `NOT_IN_THE_STORY`
with a reason. The failing half is cli/tests/test_every_command.py.
"""
import json
import shlex
from datetime import datetime, timedelta, timezone

import click
import pytest
from click.testing import CliRunner

from cli.main import cli

NOT_IN_THE_STORY = {
    # Act on this machine, or wait for a person or an event.
    "system", "upgrade", "init", "quickstart", "mcp", "await",
    # Need mail, OAuth, a session identity, or an owner's crew: each has
    # its own suite.
    "auth verify-email", "auth rename", "auth connections revoke", "team invitation-code",
    "issue rehome", "wake", "sleep", "template install", "agent register",
}

# One command a line; `=> name=path.to.field` keeps something from its
# answer for later lines, and `!1` expects that exit code.
STORY = """
auth signup --name Ada --email ada@example.com --password 'a strong password'
me
whoami
auth whoami
status
config show
config set-session-identity off
config set-registrar-key-via local
config set-url {url}
profile list
profile current
profile create other
profile show other
profile delete other --yes
profile update --bio Builder
profile avatar {png}
auth profile --name Ada
auth keys create laptop => key_id=id
auth keys list
auth keys revoke {key_id} --yes
auth connections list
team create Engineering ENG => team=id
team list
team use ENG
team show
team update --hide due_date --hide estimate
team members
team roster
team whois Ada
team invite bob@example.com => link=accept_url
team invitations
team invite cy@example.com => gone=id
team cancel-invite {gone}
team activity
project create App APP => project=id
project list
project use APP
project show
project update --default-sprint-budget 50
project attachments
owner set me --rule 'who gets told' --builds src/inbox
owner add me --builds docs/inbox.md
owner remove me --builds docs/inbox.md
owner list
owner show me
owner for src/inbox/send.py
owner clear me
project clear-attachments --closed-for 1d --yes
label create infra => label=id
label list
label update infra --color '#112233'
sprint current
sprint status
sprint list
sprint show
sprint budget 40
sprint update --description Focus
budget
epic create --title 'Epic one' => epic=identifier
epic list
epic show {epic}
issue create 'One' --parent {epic} => one=identifier
owner tell APP-1 src/inbox/send.py
issue create 'Two' => two=identifier
issue create 'Three' => three=identifier
issue create 'Four' => four=identifier
issue create 'Five' => five=identifier
issue list
issue ready
issue search One
issue show {one}
issue view {one}
issue get {one}
issue open {one}
issue update {one} --label infra --assignee me => mine=assignee_id
issue update {one} --assignee unassigned
issue mine
issue comment {one} Hello => c1=id
issue comments {one}
issue comment-edit {one} {c1} Hi
issue comment-delete {one} {c1} --yes
issue attach {one} {png} => att=0.id
issue attachments {one}
issue attachment-download {att} --force
issue attachment-delete {att} --yes
issue sub-issues {epic}
issue block {two} {one}
issue relations {one}
issue block {three} {one} => rel=id
issue unblock {one} {rel}
issue duplicate {four} {five}
issue history {one}
issue assign {one} me
issue move {one} todo
issue claim {two}
issue start {two}
issue rituals {two}
issue escalate {two}
issue deescalate {two}
issue close {two}
issue complete {one}
issue wontfix {three}
issue cancel {five}
issue delete {four} --yes
sprint add {epic}
sprint issues
sprint remove {epic}
sprint transactions
doc create --title Notes --body Text => doc=id
doc list
doc show {doc}
doc get {doc}
doc read {doc}
doc view {doc}
doc open {doc}
doc update {doc} --title 'More notes'
doc history {doc}
doc comment {doc} Hello => c2=id
doc comment-edit {doc} {c2} Hi
doc comment-delete {doc} {c2} --yes
crew create Watch me
crew list
crew show watch
crew add watch me
crew remove watch me
crew update watch --name night-watch
crew disband night-watch
room open 'Which date format?' => room=id
room list
room join {room}
room say {room} 'I will'
room leave {room}
room end {room} 'ISO dates'
doc link {doc} {one}
doc unlink {doc} {one}
doc delete {doc} --yes
ritual group create checks
ritual group list
ritual group update checks --new-name chores
ritual create spare 'Spare?'
ritual update spare --group chores --weight 2
ritual delete spare --yes
ritual restore spare
ritual delete spare --yes
ritual group delete chores --yes
ritual create tests 'Tests run?' --trigger ticket_close
issue create 'Attested' => attested=identifier
issue close {attested} --attest 'tests:They pass'
ritual create looked 'Looked at?' --trigger ticket_close --mode review
ritual create signed 'Signed off?' --trigger ticket_close --mode gate
ritual list
ritual show tests
issue create 'Gated' => gated=identifier
ritual pending {gated} !1
ritual attest tests --ticket {gated} --note Yes
ritual attest looked --ticket {gated} --note Yes
ritual status {gated}
ritual reject looked --ticket {gated} --note 'Not yet'
ritual attest looked --ticket {gated} --note 'Now yes'
ritual approve looked --ticket {gated}
ritual complete signed --ticket {gated} --note Fine
issue close {gated}
ritual history
ritual create retro 'Written?'
sprint close
ritual claim retro
ritual release retro
ritual force-clear --yes
sprint create
template create starter --from-project APP
template list
template show starter
template apply starter --project APP
template export starter
template export starter -o {tmp}/t.yaml
template delete starter --yes
template import {tmp}/t.yaml
agent create helper => agent=id key=api_key
agent list
agent update helper --name helper2
agent keys create {agent} => akey=id
agent keys list {agent}
agent keys revoke {agent} {akey} --yes
agent deactivate {agent} --yes
agent reactivate {agent}
agent delete {agent} --yes
activity
comments
inbox
inbox list
inbox mark-all-read
quota
quota report 10 --resets {soon}
pace
label delete infra --yes
auth change-email ada2@example.com --password 'a strong password'
auth logout
auth signup --name Bob --email bob@example.com --password 'a strong password'
team accept-invite {link} => _=id
auth logout
auth login --email ada2@example.com --password 'a strong password'
team use ENG
team role Bob admin
team transfer-ownership Bob --yes
team leave --yes
team create Other OTH
auth change-password --current-password 'a strong password' --new-password 'another strong one'
auth logout
auth login --email ada2@example.com --password 'another strong one'
auth set-key ck_0123456789abcdef0123456789abcdef
auth clear-key
"""

# Each needs a second person in the story: told in test_teams / test_inbox.
SECOND_PERSON = {"team remove-member", "inbox mark-read"}


def _commands(group=cli, path=()):
    for name, cmd in group.commands.items():
        here = path + (name,)
        if isinstance(cmd, click.Group):
            if cmd.invoke_without_command:
                yield " ".join(here)
            yield from _commands(cmd, here)
        else:
            yield " ".join(here)


def _lines():
    for line in STORY.strip().splitlines():
        command, _, keeps = line.partition(" => ")
        command, _, code = command.partition(" !")
        yield command, dict(k.split("=") for k in keeps.split()), int(code or 0)


def _dig(value, path):
    for part in path.split("."):
        value = value[int(part)] if part.isdigit() else value[part]
    return value


def test_the_story_has_every_command():
    told = [command for command, _, _ in _lines()]
    missing = [
        name for name in _commands()
        if not any(name == n or name.startswith(n + " ") for n in NOT_IN_THE_STORY | SECOND_PERSON)
        and not name.startswith("ticket ")  # the issue commands under another name
        and not any(line == name or line.startswith(name + " ") for line in told)
    ]
    assert not missing, f"add a line to STORY for: {missing}"


def test_each_command_answers_with_one_json_value(tmp_path, monkeypatch):
    from conftest import TEST_BASE_URL

    from cli import config

    monkeypatch.setenv("CHAOTIC_HOME", str(tmp_path / "home"))
    monkeypatch.setattr("cli.config.GLOBAL_CONFIG_DIR", tmp_path / "home")
    # As a run of its own would have them: some fixture's patch of these can
    # outlive its test and sign the story in as someone since deleted.
    for name in ("get_api_url", "get_token", "get_api_key"):
        monkeypatch.setattr(f"cli.client.{name}", getattr(config, name))
    monkeypatch.setattr("webbrowser.open", lambda *a, **k: True)
    png = tmp_path / "dot.png"
    png.write_bytes(bytes.fromhex(
        "89504e470d0a1a0a0000000d4948445200000001000000010806000000" "1f15c4890000000d49444154789c6360000002000001"
        "e221bc330000000049454e44ae426082"))
    soon = (datetime.now(timezone.utc) + timedelta(days=3)).strftime("%Y-%m-%dT%H:%M:%SZ")
    kept = {"soon": soon, "url": TEST_BASE_URL, "png": str(png), "tmp": str(tmp_path)}
    wrong = []
    for command, keeps, code in _lines():
        try:
            args = [a.format(**kept) for a in shlex.split(command)]
        except KeyError as e:
            pytest.fail("\n".join([*wrong, f"chaotic {command}: nothing gave {e}"]))
        result = CliRunner().invoke(cli, [*args, "--json"])
        try:
            value = json.loads(result.stdout)
        except ValueError:
            wrong.append(f"chaotic {command}: exit {result.exit_code}, stdout {result.stdout[:300]!r}")
            continue
        if result.exit_code != code:
            wrong.append(f"chaotic {command}: exit {result.exit_code}, {json.dumps(value)[:300]}")
            continue
        for name, path in keeps.items():
            try:
                kept[name] = _dig(value, path)
            except (KeyError, IndexError, TypeError):
                pytest.fail("\n".join([*wrong, f"chaotic {command}: no {path} in {json.dumps(value)[:600]}"]))
    assert not wrong, "\n".join(wrong)
