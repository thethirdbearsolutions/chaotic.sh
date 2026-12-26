"""Somebody else's words reach the terminal as words (CHT-2671)."""
import io

import pytest
from rich.control import Control
from rich.markdown import Markdown
from rich.padding import Padding
from rich.panel import Panel

from cli.markup import LineConsole, Table, esc, link_text

# A colour, a window title, a cursor move with C1's CSI, a bell, a return to the line's start.
NASTY = "one\x1b[31m\x1b]0;two\x07\x9b2Jthree\rfour\x7f\x00"
PLAIN = "one[31m]0;two2Jthreefour"


def _printed(*what, **options):
    out = io.StringIO()
    LineConsole(file=out, force_terminal=True, width=100, **options).print(*what)
    return out.getvalue()


def _table():
    table = Table()
    table.add_column("Title")
    table.add_row(esc(NASTY))
    return table


@pytest.mark.parametrize("what", [
    esc(NASTY), Markdown(NASTY), Padding(Markdown(NASTY), (0, 0, 0, 6)), Panel(esc(NASTY), title=esc(NASTY)), _table(),
], ids=["line", "markdown", "prompt", "panel", "table"])
def test_no_control_code_in_what_somebody_wrote_is_printed(what):
    printed = _printed(what, color_system=None)
    assert not [c for c in printed if ord(c) < 0x20 and c != "\n" or 0x7F <= ord(c) < 0xA0]
    if not isinstance(what, (Markdown, Padding)):
        assert PLAIN in printed


def test_lines_tabs_and_other_alphabets_stay():
    assert _printed("a\n  b – é 日本 🎉", color_system=None) == "a\n  b – é 日本 🎉\n"
    assert "\x1b" not in _printed("a\tb", color_system=None)


def test_the_consoles_own_codes_still_work():
    assert "\x1b[31m" in _printed("[red]late[/red]", color_system="standard")
    assert "\x1b]8;" in _printed(link_text("https://example.com"), color_system="standard")
    assert "\x1b[2J" in _printed(Control.clear())


def test_ritual_pending_prints_a_prompt_without_them(capsys):
    import cli.main  # noqa: F401  (the console asks it whether this is --json)
    from cli.commands import shared

    shared.print_ritual_prompt(f"What did we learn?\n\n- {NASTY}")
    out = capsys.readouterr().out
    assert "What did we learn?" in out and "\x1b" not in out and "\x9b" not in out


def _clean(text):
    return not [c for c in text if ord(c) < 0x20 and c != "\n" or 0x7F <= ord(c) < 0xA0]


def test_a_waited_for_event_prints_plain_words():
    from cli.commands.await_events import _render_event_line

    line = _render_event_line({
        "activity_type": "commented", "issue_identifier": "ENG-1", "issue_title": NASTY,
        "user_name": f"{NASTY}\nand more", "new_value": NASTY,
    })
    assert line.count(PLAIN.replace("threefour", "three four")) == 3 and "\n" not in line and not set("\x07\x9b\r\x00") & set(line)


def test_a_question_and_an_error_say_plain_words(monkeypatch):
    import click

    from cli import main
    from cli.client import APIError

    asked = []
    monkeypatch.setattr(click, "confirm", lambda prompt, **_: asked.append(prompt) or True)
    assert main.confirm_action(f"Remove {NASTY}?")
    assert asked == [f"Remove {PLAIN}?"]

    @main.handle_error
    def fails(error):
        raise error

    for error in (click.ClickException(f"No {NASTY}\nTry again."), APIError(f"No {NASTY}\nTry again.")):
        with pytest.raises(click.ClickException) as raised:
            fails(error)
        assert _clean(raised.value.message) and PLAIN in raised.value.message


def test_warnings_from_the_server_are_plain(capsys):
    from cli.commands import shared

    shared.print_warnings({"warnings": [NASTY]})
    shared._report_close_followups({
        "parent_prompt": {"identifier": "ENG-1", "message": NASTY}, "open_children": {"message": NASTY}})
    err = capsys.readouterr().err
    assert err.count(PLAIN) == 3 and "\x07" not in err and "\x9b" not in err


def test_what_await_says_on_stderr_is_plain(capsys):
    from cli.commands.await_poll import _stderr

    _stderr(f"await: no project. Available: {NASTY}")
    assert capsys.readouterr().err == f"await: no project. Available: {PLAIN}\n"


def test_a_json_error_keeps_the_text_as_it_is(monkeypatch):
    import click

    from cli import main

    monkeypatch.setattr(main, "is_json_output", lambda: True)

    @main.handle_error
    def fails():
        raise click.ClickException(NASTY)

    with pytest.raises(click.ClickException) as raised:
        fails()
    assert raised.value.message == NASTY
