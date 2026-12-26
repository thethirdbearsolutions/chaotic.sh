"""Server text in Rich output (CHT-1526).

Rich parses every string it prints as markup: `console.print(str)`,
`Panel(str)`, a `Table` title and each `str` table cell. Names, titles,
descriptions and error messages come from the server and from other
users, so a `[/x]` in one raised MarkupError mid-print, and a `[link=...]`
or `[red]` in one restyled the terminal.

- `esc(value)`: escape a value interpolated into a markup string.
- `Table`: a rich Table that escapes every plain `str` cell, title,
  caption, column header and footer, so none of them can carry markup by
  accident. One that is markup on purpose is passed as `Markup(...)` (or
  `markup(...)`, which keeps None as an empty cell), with any server text
  inside it already escaped.
"""
from rich.console import Console
from rich.markup import escape
from rich.style import Style
from rich.table import Table as _RichTable
from rich.text import Text


class Markup(str):
    """A table cell, title, caption or header that is Rich markup on purpose;
    `Table` leaves it as is. Build it from constants and `esc()`'d values
    only, and wrap last: any str operation on a Markup (`+`, slicing,
    `.strip()`, `.format()`) returns a plain str, which `Table` then
    escapes, so the tags print literally (safe, but wrong)."""


def markup(value: str | None) -> Markup | None:
    """`Markup(value)`, keeping None (an empty cell) as None."""
    return None if value is None else Markup(value)


def _text(value):
    """Escape a plain str; leave Markup, None and renderables alone."""
    return esc(value) if isinstance(value, str) and not isinstance(value, Markup) else value


def esc(value) -> str:
    """`value` as text that Rich prints literally inside markup."""
    return escape(str(value))


# How Rich's default highlighter shows a URL in plain printed text; a Text
# is not highlighted, so link_text sets it itself (PR #632 review 1).
LINK_STYLE = Style(underline=True, color="bright_blue")


def link_text(url: str) -> Text:
    """`url` as a terminal hyperlink to itself, for `console.print`.

    Not `[link={esc(url)}]` markup: escaping protects text, not a tag's
    parameter, so a `[` in the URL (an IPv6 host) broke the tag and the
    `[/link]` raised MarkupError (CHT-1596). A URL with a control
    character (ESC, BEL, ...) is shown with those removed and is not
    made a link: Rich writes the link target into the terminal's
    hyperlink escape sequence as is, so one could retitle or restyle the
    terminal (PR #632 review 6)."""
    shown = "".join(ch for ch in url if ch.isprintable())
    if shown != url:
        return Text(shown, style=LINK_STYLE)
    return Text(url, style=LINK_STYLE + Style(link=url))


class Table(_RichTable):
    """rich.table.Table, but a plain `str` cell, title, caption, column
    header or footer is printed as text, not parsed as markup (see the
    module docstring)."""

    def __init__(self, *headers, title=None, caption=None, **kwargs):
        # rich's __init__ adds each str header through add_column, which escapes it.
        super().__init__(*headers, title=_text(title), caption=_text(caption), **kwargs)

    def add_column(self, header="", footer="", **kwargs):
        return super().add_column(_text(header), _text(footer), **kwargs)

    def add_row(self, *renderables, **kwargs):
        return super().add_row(*(_text(cell) for cell in renderables), **kwargs)



# What a terminal obeys: C0 but for tab and newline, DEL, and C1.
_CONTROLS = dict.fromkeys(c for c in (*range(0x20), *range(0x7F, 0xA0)) if chr(c) not in "\t\n")


def plain(value) -> str:
    """Somebody else's words for `click.echo`, a question or an error, which
    `LineConsole` doesn't print: without the control codes (CHT-2671)."""
    return str(value).translate(_CONTROLS)


class LineConsole(Console):
    """A Rich console that prints a plain line of text whole (CHT-2211), and
    text without the control codes a terminal would obey (CHT-2671).

    `print` of nothing but strings (an error, the hint under it naming a
    command, a warning) is soft-wrapped: no newline is inserted at the
    terminal width, the terminal wraps it for display, and a command in it
    copies in one piece. Anything else (a Panel, Table, Markdown, Padding)
    lays out to the width as usual: soft wrap there would crop each line
    with no ellipsis (PR #730 re-review, N1). An explicit `soft_wrap=`
    always wins."""

    def print(self, *objects, **kwargs):
        if "soft_wrap" not in kwargs:
            kwargs["soft_wrap"] = bool(objects) and all(isinstance(o, str) for o in objects)
        return super().print(*objects, **kwargs)

    def render(self, renderable, options=None):
        """Titles, comments and prompts are somebody else's words, and could
        move the cursor, hide a line or rename the window. Rich drops only a
        few such codes. Its own (a colour, a link, a spinner's) are not in a
        segment's text, or say that they are controls. A link's address is
        not in the text either: make links with `link_text`, which looks."""
        for segment in super().render(renderable, options):
            if segment.control or segment.text.isprintable():
                yield segment
            else:
                yield segment._replace(text=plain(segment.text))
