"""Comments on an issue, and the files attached to it."""
import errno
import os
import sys
from pathlib import Path

import click
import httpx

from ..output import yes_option
from ..markup import esc
from chaotic_mcp_tools import ToolInputError
from chaotic_mcp_tools.attachments import (
    check_local_file,
    OUTCOME_UNKNOWN,
    attachment_markdown,
    read_local_file,
    removal_note,
    lift_warnings,
    with_attachment_lines,
)
from chaotic_mcp_tools.tools.issues import ALREADY_ASSIGNED
from ..principals import principal_markup
from .shared import (
    assignee_on,
    _client,
    console,
    fetch_all_comments,
    resolve_content_value,
    resolve_said_value,
    size_text,
)


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


def _read_attachment(path: str) -> tuple[bytes, str]:
    """A file to upload (CHT-1996)."""
    try:
        return read_local_file(path)
    except ToolInputError as e:
        raise click.ClickException(str(e)) from e


def _check_attachment(path: str) -> None:
    """Refuse a file `_read_attachment` would, without reading it."""
    try:
        check_local_file(path)
    except ToolInputError as e:
        raise click.ClickException(str(e)) from e


def _outcome_unknown(e: Exception) -> bool:
    """A write that went out and got no answer (CHT-1957): it may have
    been done. A connection refused never reached the server."""
    detail = getattr(e, "detail", None)
    return isinstance(detail, dict) and detail.get("error_code") == OUTCOME_UNKNOWN


def _print_attachments(attachments) -> None:
    for a in attachments:
        console.print(
            f"  \u2022 {esc(a.get('filename'))} [dim]({esc(a.get('content_type'))}, "
            f"{esc(size_text(a.get('size')))}, id {esc(a.get('id'))})[/dim]"
        )


_CURSOR_PROBE_ID = "00000000-0000-0000-0000-000000000000"


_COMMENT_PAGE = 200


def _server_reads_after_a_cursor(issue_id: str) -> bool:
    """Whether the server honours `after`/`since` on an issue's comments
    (CHT-2249). One that does answers an `after` naming no comment with a
    404; one that predates it ignores the parameter and answers 200."""
    try:
        _client().get_comments(issue_id, limit=1, after=_CURSOR_PROBE_ID)
    except _main().APIError as exc:
        if getattr(exc, "status_code", None) == 404:
            return True
        raise
    return False


def _comments_after(issue_id: str, *, after=None, since=None, limit=None) -> list:
    """An issue's comments, oldest first, after a cursor and/or from a
    time, paged to the end (or `limit`).

    With neither, it pages by offset as `issue show` does, which every
    server supports. With either, it first checks that the server
    honours them: an older one would ignore them and answer from the
    first comment, which is an error here rather than a wrong answer
    (PR #643 review)."""
    if after is None and since is None:
        comments = fetch_all_comments(issue_id)
        return comments if limit is None else comments[:limit]
    if not _server_reads_after_a_cursor(issue_id):
        raise click.ClickException(
            "This Chaotic server cannot list comments after a given one or from a time "
            "(--after/--since); upgrade the server, or read them all with "
            "`chaotic issue comments` without those options."
        )
    out: list = []
    cursor = after
    while limit is None or len(out) < limit:
        want = _COMMENT_PAGE if limit is None else min(_COMMENT_PAGE, limit - len(out))
        page = _client().get_comments(issue_id, limit=want, after=cursor, since=since) or []
        out.extend(page)
        if len(page) < want:
            break
        cursor = page[-1]["id"]
    return out


def register(issue):
    """Register these on the `issue` group."""

    _ASSIGNED = "the issue was assigned as asked; running it again re-sends that assignee"

    _NO_HARD_LINKS = {errno.EPERM, errno.EXDEV, getattr(errno, "ENOTSUP", errno.EPERM),
                      getattr(errno, "EOPNOTSUPP", errno.EPERM)}

    @issue.command("comment")
    @click.argument("identifier")
    @click.argument("content", callback=resolve_said_value)
    @click.option("--note", "--notes", help="Additional context appended to the comment (e.g., commit hash)", callback=resolve_content_value)
    @click.option("--assign-to", help="Also assign the issue (use 'me', a user ID, or name/email)")
    @click.option("--attach", "attach_paths", multiple=True, metavar="FILE",
                  help="Attach a file with the comment (repeatable): PNG, JPEG, GIF, WebP, PDF or "
                       "plain text. Images show inline.")
    @_main().require_auth
    @_main().handle_error
    def issue_comment(identifier, content, note, assign_to, attach_paths):
        """Add a comment to an issue.

        CONTENT is the text itself, or @FILE to post what a file says, or -
        for standard input. A text that begins with an @mention is posted as
        it is.

        With --attach, the files are uploaded first and the comment ends
        with a line linking each one. If a file is refused, nothing is
        posted and the files already uploaded are removed again.

        With --assign-to, the issue is assigned just before the comment is
        posted: if the assignment is refused, nothing is posted (and any
        files are removed again), so the command can be run again without
        a duplicate comment. Use it to ask a person to decide something:
        when it gives them the ticket, the web app shows them your comment
        at the top of it until they reply, with a button that answers and
        hands it back to you. If the ticket was theirs already, they are
        not notified: @mention them instead.
        """
        m = _main()
        body = "\n".join([content, note]) if note else content
        files = [_read_attachment(path) for path in attach_paths]
        iss = _client().get_issue_by_identifier(identifier)
        # Resolved before anything is sent: an unknown name posts nothing.
        assignee_id = None
        if assign_to:
            try:
                assignee_id = assignee_on(iss, assign_to)
            except click.ClickException as e:
                raise click.ClickException(f"{e.format_message()} (nothing was assigned or posted).") from e
            except m.APIError as e:
                raise _noted(m, e, "", "nothing was assigned or posted") from e
        if files:
            return _comment_with_attachments(m, identifier, iss, body, files, assign_to, assignee_id)
        _assign_before_posting(m, identifier, iss, assign_to, assignee_id, uploaded=[])
        try:
            comment = _client().create_comment(iss["id"], body)
        except m.APIError as e:
            if not assign_to:
                raise
            if _outcome_unknown(e):
                raise _noted(m, e, "The comment may or may not have been posted: ", _ASSIGNED) from e
            raise _noted(m, e, "The comment was not posted: ", _ASSIGNED) from e
        console.print(f"[green]Comment added to {esc(identifier)}.[/green]")
        # @handles that reached nobody (CHT-1735); also in the --json output.
        comment = _warn_if_already_assigned(comment, iss, assign_to, assignee_id)
        for warning in comment.get("warnings") or []:
            console.print(f"[yellow]Warning: {esc(warning)}[/yellow]")
        return comment

    @issue.command("comments")
    @click.argument("identifier")
    @click.option("--after", "after", default=None, metavar="COMMENT_ID",
                  help="Only comments posted after this one: pass the last id you read "
                       "(or a wake's comment_id) to read just what is new.")
    @click.option("--since", "since", default=None, metavar="TIME",
                  help="Only comments created at or after TIME (ISO 8601, e.g. 2026-12-12T10:00:00Z).")
    @click.option("--limit", "-n", type=click.IntRange(min=1), default=None,
                  help="At most N comments (default: all of them).")
    @_main().require_auth
    @_main().handle_error
    def issue_comments(identifier, after, since, limit):
        """List an issue's comments, oldest first.

        On a ticket used as a team channel, read only what arrived since
        your last look (CHT-2249):

        \b
          chaotic issue comments CHT-1334 --after <last comment id> --json
        """
        m = _main()
        iss = _client().get_issue_by_identifier(identifier)
        comments = _comments_after(iss["id"], after=after, since=since, limit=limit)

        if m.is_json_output():
            m.output_json(comments)
            return
        if not comments:
            console.print("[yellow]No comments.[/yellow]" if not (after or since) else "[yellow]Nothing new.[/yellow]")
            return
        for c in comments:
            date = (c.get("created_at") or "")[:19].replace("T", " ")
            by_markup = principal_markup(c.get("author"), c.get("author_name") or "-")
            console.print(f"[dim]{esc(date)}[/dim] {by_markup} [dim]{esc(c['id'])}[/dim]")
            console.print(esc(c.get("content") or ""))
            console.print()

    @issue.command("comment-edit")
    @click.argument("identifier")
    @click.argument("comment_id")
    @click.argument("content", callback=resolve_said_value)
    @_main().require_auth
    @_main().handle_error
    def issue_comment_edit(identifier, comment_id, content):
        """Edit a comment on an issue.

        CONTENT is the text itself, or @FILE, or - for standard input.
        """
        iss = _client().get_issue_by_identifier(identifier)
        comment = _client().update_comment(iss["id"], comment_id, content)
        console.print(f"[green]Comment updated on {esc(identifier)}.[/green]")
        return comment

    @issue.command("comment-delete")
    @click.argument("identifier")
    @click.argument("comment_id")
    @yes_option
    @_main().require_auth
    @_main().handle_error
    def issue_comment_delete(identifier, comment_id):
        """Delete a comment on an issue."""
        m = _main()
        if not m.confirm_action("Are you sure you want to delete this comment?"):
            raise SystemExit(0)
        iss = _client().get_issue_by_identifier(identifier)
        _client().delete_comment(iss["id"], comment_id)
        console.print(f"[green]Comment deleted from {esc(identifier)}.[/green]")
        return {"deleted": True, "id": comment_id, "issue_id": iss["id"], "identifier": identifier}

    def _noted(m, e, prefix, note):
        """``e`` as an APIError still, so --json keeps its error_code, with
        ``prefix`` and ``note`` around its message (CHT-1858)."""
        message = f"{prefix}{str(e).rstrip('.')}" + (f" ({note})." if note else ".")
        detail = {**e.detail, "message": message} if isinstance(e.detail, dict) else e.detail
        # Same class (WriteOutcomeUnknown stays one), built without its own
        # __init__, whose arguments differ (PR #637 re-review, N1).
        noted = type(e).__new__(type(e))
        Exception.__init__(noted, message)
        noted.status_code, noted.detail = e.status_code, detail
        return noted

    def _assign_before_posting(m, identifier, iss, assign_to, assignee_id, uploaded):
        """Assign just before the comment is posted (CHT-1858): a refused
        assignment leaves no comment for a rerun to post twice, and removes
        the files already uploaded for it. A rerun after a failed post
        re-sends the assignee it was asked for."""
        if not assign_to:
            return
        try:
            _client().update_issue(iss["id"], assignee_id=assignee_id)
        except m.APIError as e:
            note = "; ".join(filter(None, ["the comment was not posted", _undo_uploads(uploaded) if uploaded else ""]))
            if _outcome_unknown(e):
                raise _noted(m, e, "The assignment may or may not have been made: ", note) from e
            raise _noted(m, e, "The issue was not assigned: ", note) from e
        except BaseException:
            # A connection error, Ctrl-C, anything else: the comment is not
            # posted, so its files go too (PR #637 re-review, N3).
            note = _undo_uploads(uploaded) if uploaded else ""
            click.echo("The assignment did not complete; the comment was not posted"
                       + (f" ({note})" if note else "") + ".", err=True)
            raise
        console.print(f"[green]Issue {esc(identifier)} assigned.[/green]")

    def _comment_with_attachments(m, identifier, iss, body, files, assign_to=None, assignee_id=None):
        """`issue comment --attach`: upload, then post the comment linking
        each file. A failed upload, or a comment the server refused,
        removes what was uploaded and posts nothing; a comment that got no
        answer keeps them, since it may be there, linking to them."""
        uploaded = []
        for data, name in files:
            try:
                uploaded.append(_client().upload_attachment(iss["id"], data, filename=name))
            except (m.APIError, httpx.HTTPError) as e:
                note = _undo_uploads(uploaded)
                if _outcome_unknown(e):
                    note = "; ".join(filter(None, [note, f"{name} itself may have been stored: see `chaotic issue attachments {identifier}`"]))
                raise click.ClickException(
                    f"Could not attach {name}, so the comment was not posted: {e}" + (f" ({note})." if note else "")
                ) from e
            except BaseException:
                # Ctrl-C, or anything else, between uploads: the comment is
                # not posted, so its files go too, then the interrupt goes on.
                note = _undo_uploads(uploaded)
                click.echo(
                    f"Interrupted while attaching {name}; the comment was not posted"
                    + (f" ({note})" if note else "")
                    + f". {name} itself may have been stored: see `chaotic issue attachments {identifier}`.",
                    err=True,
                )
                raise
            console.print(f"[dim]Uploaded {esc(name)}[/dim]")
        _assign_before_posting(m, identifier, iss, assign_to, assignee_id, uploaded)
        assigned = _ASSIGNED if assign_to else ""
        try:
            comment = _client().create_comment(iss["id"], with_attachment_lines(body, uploaded))
        except BaseException as e:
            if not isinstance(e, (m.APIError, httpx.HTTPError)):
                kept = ", ".join(f"{a['filename']} ({a['id']})" for a in uploaded)
                click.echo(f"Interrupted: the comment may or may not have been posted (its files are attached: {kept}).",
                           err=True)
                raise
            if _outcome_unknown(e):
                kept = ", ".join(f"{a['filename']} ({a['id']})" for a in uploaded)
                note = "; ".join(filter(None, [f"its files are attached: {kept}", assigned]))
                raise _noted(m, e, "The comment may or may not have been posted: ", note) from e
            note = "; ".join(filter(None, [_undo_uploads(uploaded), assigned]))
            if not isinstance(e, m.APIError):
                # A network error (httpx) has no code or detail to keep.
                raise click.ClickException(f"The comment was not posted: {e}" + (f" ({note})." if note else ".")) from e
            raise _noted(m, e, "The comment was not posted: ", note) from e
        console.print(f"[green]Comment added to {esc(identifier)} with {esc(len(uploaded))} attachment(s).[/green]")
        nearly_full = lift_warnings(uploaded)
        comment = _warn_if_already_assigned(comment, iss, assign_to, assignee_id)
        if nearly_full:
            comment = {**comment, "warnings": [*(comment.get("warnings") or []), *nearly_full]}
        for warning in comment.get("warnings") or []:
            console.print(f"[yellow]Warning: {esc(warning)}[/yellow]")
        return {**comment, "attachments": uploaded}

    def _warn_if_already_assigned(comment, iss, assign_to, assignee_id):
        """Assigning a ticket to whoever holds it changes nothing, so nobody
        is told (CHT-2146). Not worth saying about yourself."""
        if not assign_to or iss.get("assignee_id") != assignee_id or comment.get("author_id") == assignee_id:
            return comment
        return {**comment, "warnings": [*(comment.get("warnings") or []), ALREADY_ASSIGNED]}

    def _undo_uploads(uploaded) -> str:
        """Delete what a failed `comment --attach` uploaded; what became
        of them, for the error."""
        m = _main()
        removed, left = [], []
        for attachment in uploaded:
            try:
                _client().delete_attachment(attachment["id"])
            except (m.APIError, httpx.HTTPError):
                left.append(attachment)
            else:
                removed.append(attachment["id"])
        return removal_note(removed, left)

    @issue.command("attach")
    @click.argument("identifier")
    @click.argument("files", nargs=-1, required=True, metavar="FILE...")
    @_main().require_auth
    @_main().handle_error
    def issue_attach(identifier, files):
        """Attach files to an issue, with no comment.

        Each file is a PNG, JPEG, GIF, WebP, PDF or UTF-8 plain text, at
        most 10 MiB unless the server is configured otherwise. Prints the
        markdown that shows each in a comment (--json: a list, one entry
        per file). To attach files with a comment, use
        `chaotic issue comment ID "text" --attach FILE`.
        """
        m = _main()
        # Each checked first, so a bad one sends nothing; then read and
        # sent one at a time, so only one is ever held in memory.
        for path in files:
            _check_attachment(path)
        iss = _client().get_issue_by_identifier(identifier)
        attached = []
        for path in files:
            data, name = _read_attachment(path)
            try:
                attachment = _client().upload_attachment(iss["id"], data, filename=name)
            except (m.APIError, httpx.HTTPError) as e:
                if attached:
                    # Each file is its own attachment: the ones before it stay.
                    done = ", ".join(f"{a['filename']} ({a['id']})" for a in attached)
                    raise click.ClickException(f"Could not attach {name}: {e} (attached before it: {done}).") from e
                raise
            attached.append({**attachment, "markdown": attachment_markdown(attachment)})
            console.print(f"[green]Attached {esc(attachment['filename'])} to {esc(identifier)}[/green] [dim]({esc(attachment['id'])})[/dim]")
            console.print(f"  {esc(attachment_markdown(attachment))}")
        # Once, after the last file: each upload past 90% carries it.
        latest = next((a["warnings"] for a in reversed(attached) if a.get("warnings")), [])
        for warning in latest:
            console.print(f"[yellow]Warning: {esc(warning)}[/yellow]")
        return attached

    @issue.command("attachments")
    @click.argument("identifier")
    @_main().require_auth
    @_main().handle_error
    def issue_attachments(identifier):
        """List the files attached to an issue."""
        iss = _client().get_issue_by_identifier(identifier)
        attachments = _client().list_attachments(iss["id"]) or []
        if not attachments:
            console.print(f"[dim]No attachments on {esc(identifier)}.[/dim]")
        else:
            _print_attachments(attachments)
        return attachments

    @issue.command("attachment-download")
    @click.argument("attachment_id")
    @click.option("--output", "-o", type=click.Path(dir_okay=True, writable=True),
                  help="Where to save it: a file, or a directory to save it in under its name "
                       "(default: the current directory). '-' writes to stdout.")
    @click.option("--force", is_flag=True, help="Overwrite an existing file")
    @_main().require_auth
    @_main().handle_error
    def issue_attachment_download(attachment_id, output, force):
        """Download an attachment by its id (`chaotic issue attachments ID` lists them)."""
        if output == "-" and _main().is_json_output():
            raise click.UsageError("--json reports where the file was saved; it cannot go with -o -.")
        download = _client().download_attachment(attachment_id)
        data = download["content"]
        if output == "-":
            click.echo(data, nl=False)
            return None
        target = Path(output) if output else Path.cwd()
        if target.is_dir():
            target = target / _download_name(download.get("filename"), attachment_id)
        try:
            _save(target, data, force)
        except FileExistsError:
            raise click.ClickException(f"{target} already exists; pass --force to overwrite it.") from None
        except OSError as e:
            raise click.ClickException(f"Could not save to {target}: {e.strerror or e}") from e
        console.print(f"[green]Saved {esc(len(data))} bytes to {esc(target)}[/green]")
        return {"id": attachment_id, "path": str(target), "size": len(data),
                "content_type": download.get("content_type")}

    def _save(target: Path, data: bytes, force: bool) -> None:
        """Write `data` to `target` whole or not at all, never through a
        symbolic link there: written beside it and moved into place. With
        `force` it replaces whatever is at `target` (a link itself, not
        what it points to); without, anything at all there, a dangling
        link included, is FileExistsError."""
        temp = target.with_name(f".{target.name}.{os.getpid()}.part")
        fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0), 0o644)
        try:
            with os.fdopen(fd, "wb") as out:
                out.write(data)
            if force:
                os.replace(temp, target)
            else:
                # A hard link fails when anything is at `target`, so two
                # downloads cannot both think they made it.
                try:
                    os.link(temp, target)
                except OSError as e:
                    if e.errno not in _NO_HARD_LINKS:
                        raise
                    # A filesystem without hard links: checked, then moved.
                    if os.path.lexists(target):
                        raise FileExistsError(target) from None
                    os.replace(temp, target)
        finally:
            try:
                os.unlink(temp)
            except FileNotFoundError:
                pass

    def _download_name(filename: str | None, attachment_id: str) -> str:
        """The server's name for the file as a bare file name in the
        target directory, never a path out of it; the id when there is
        no such name."""
        name = (filename or "").replace("\\", "/").rsplit("/", 1)[-1].strip()
        if name in ("", ".", "..") or name.startswith("."):
            return attachment_id
        return name

    @issue.command("attachment-delete")
    @click.argument("attachment_id")
    @yes_option
    @_main().require_auth
    @_main().handle_error
    def issue_attachment_delete(attachment_id):
        """Delete an attachment: its uploader or a team admin may.
        Comments that link to it then show a broken link."""
        m = _main()
        if not m.confirm_action("Are you sure you want to delete this attachment?"):
            raise SystemExit(0)
        _client().delete_attachment(attachment_id)
        console.print(f"[green]Attachment {esc(attachment_id)} deleted.[/green]")
        return {"deleted": True, "id": attachment_id}
