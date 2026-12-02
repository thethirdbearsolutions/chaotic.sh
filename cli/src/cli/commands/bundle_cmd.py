"""`chaotic export`: a team or a project as a bundle archive (CHT-2113).

The server builds the bundle (docs/bundle-format.md) from one snapshot
and sends it as a .tar.gz; this streams it to a file, then opens it with
the same reader the import uses and checks it before saying it is done.
A download that fails or does not check out leaves no file behind.
"""
from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

import click

import chaotic_bundle as cb

from ..markup import esc
from .shared import _client, console, resolve_team_id


def _main():
    """Late-bind to cli.main for test mock compatibility."""
    return sys.modules['cli.main']


DEFAULT_NAME = "export.chaotic.tar.gz"


def safe_name(filename: str | None) -> str:
    """The server's file name as a bare name in the target directory,
    never a path out of it (PR #572 review, I1): the last path component,
    without control characters, not hidden, else DEFAULT_NAME."""
    name = (filename or "").replace("\\", "/").rsplit("/", 1)[-1]
    name = "".join(ch for ch in name if ch.isprintable()).strip()
    if name in ("", ".", "..") or name.startswith(".") or ":" in name:
        return DEFAULT_NAME
    return name


def _publish(tmp: str, final: Path, force: bool) -> None:
    """Give the finished temp file its name. Without --force a file that
    appeared there meanwhile is never replaced: a hard link fails if the
    name exists (where links are not supported, an exclusive create of
    the name stands in)."""
    if force:
        os.replace(tmp, final)
        return
    try:
        os.link(tmp, final)
    except FileExistsError:
        raise click.ClickException(f"{final} exists; pass --force to overwrite it, or -o another name.")
    except OSError:
        try:
            fd = os.open(final, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o666)
        except FileExistsError:
            raise click.ClickException(f"{final} exists; pass --force to overwrite it, or -o another name.")
        os.close(fd)
        os.replace(tmp, final)
        return
    os.unlink(tmp)


def register(cli):
    """Register the export command on the CLI group."""

    @cli.command("export")
    @click.option("--project", "project_ref", help="Export this project (key, name or id)")
    @click.option("--team", "team_ref", help="Export this whole team (key, name or id)")
    @click.option("-o", "--output", "output_path", type=click.Path(dir_okay=False),
                  help="Where to write the archive (default: the server's file name, here)")
    @click.option("--force", is_flag=True, help="Overwrite the output file if it exists")
    @_main().json_option
    @_main().require_auth
    @_main().handle_error
    def export(project_ref, team_ref, output_path, force):
        """Export a project or a whole team as a bundle archive.

        A bundle carries the issues and their history, comments,
        attachments, sprints, rituals and attestations, documents, labels,
        templates and the people involved (as names and emails, never
        credentials). See docs/bundle-format.md.

        Only a human owner or admin of the team can export. Give exactly
        one of --project and --team.

        \b
          chaotic export --project APP
          chaotic export --team ENG -o eng.chaotic.tar.gz
        """
        m = _main()
        if bool(project_ref) == bool(team_ref):
            raise click.UsageError("Give exactly one of --project and --team.")
        client = _client()
        if team_ref:
            what = f"team {team_ref}"
            team_id = resolve_team_id(team_ref)
            fetch = lambda out: client.export_team(team_id, out)  # noqa: E731
        else:
            if not m.get_current_team():
                # A project key resolves within the current team.
                raise click.ClickException("No team selected. Run 'chaotic team use <key>' first.")
            project = m.resolve_project(project_ref)
            what = f"project {project['key']}"
            fetch = lambda out: client.export_project(project["id"], out)  # noqa: E731

        target_dir = Path(output_path).parent if output_path else Path.cwd()
        if not target_dir.is_dir():
            raise click.ClickException(f"{target_dir} is not a directory.")
        if output_path and Path(output_path).exists() and not force:
            raise click.ClickException(f"{output_path} exists; pass --force to overwrite it.")
        fd, tmp = tempfile.mkstemp(dir=target_dir, prefix=".chaotic-export-", suffix=".part")
        # mkstemp makes it 0600; an export is an ordinary file of the user's.
        umask = os.umask(0)
        os.umask(umask)
        os.chmod(tmp, 0o666 & ~umask)
        try:
            with os.fdopen(fd, "wb") as out:
                if not m.is_json_output():
                    console.print(f"[dim]Exporting {esc(what)}...[/dim]")
                info = fetch(out)
            final = Path(output_path) if output_path else target_dir / safe_name(info["filename"])
            try:
                with cb.Bundle.open(tmp) as bundle:
                    problems = cb.validate(bundle)
                    manifest = bundle.manifest
            except (cb.BundleError, cb.BundleVersionError) as e:
                raise click.ClickException(f"The server sent an archive that is not a readable bundle: {e}")
            if problems:
                listed = "\n".join(f"  {p}" for p in problems[:10])
                raise click.ClickException(f"The exported bundle does not validate:\n{listed}")
            _publish(tmp, final, force)
        except BaseException:
            if os.path.exists(tmp):
                os.unlink(tmp)
            raise

        counts = {t.name: manifest.count(t.name) for t in cb.RECORD_TYPES}
        if m.is_json_output():
            m.output_json({
                "path": str(final), "bytes": info["bytes"], "scope": manifest.scope,
                "schema_version": manifest.schema_version, "counts": counts, "notes": manifest.notes,
            })
            return
        console.print(f"[green]Exported {esc(what)} to {esc(str(final))}[/green]")
        summary = (
            f"{counts['project']} project(s), {counts['issue']} issue(s), {counts['issue_comment']} comment(s), "
            f"{counts['document']} document(s), {counts['person']} people, "
            f"{manifest.blobs.count} file(s); {info['bytes']:,} bytes"
        )
        console.print(f"  {esc(summary)}")
        for note in manifest.notes:
            console.print(f"  [yellow]Note:[/yellow] {esc(note)}")
