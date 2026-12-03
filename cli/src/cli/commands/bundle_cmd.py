"""`chaotic export` and `chaotic import`: bundles (CHT-2113, CHT-2114).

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


def _archive_of(path: Path, workdir: str) -> Path:
    """A bundle archive for ``path``: itself, or a directory packed."""
    if path.is_dir():
        out = Path(workdir) / "bundle.tar.gz"
        cb.pack(path, out)
        return out
    return path


def _print_plan(plan: dict) -> None:
    team = plan["team"]
    verb = "a new team" if team["action"] == "create" else "the existing team"
    console.print(f"[bold]Import into {esc(verb)} {esc(team['key'])} ({esc(team['name'])})[/bold]")
    for p in plan["projects"]:
        renamed = f" (renamed from {p['source_key']})" if p["renamed"] else ""
        console.print(f"  project {esc(p['key'])}{esc(renamed)}: {esc(p['name'])}")
    counts = plan["counts"]
    summary = (f"{counts.get('issue', 0)} issue(s), {counts.get('issue_comment', 0)} comment(s), "
               f"{counts.get('document', 0)} document(s), {counts.get('attachment', 0)} attachment(s)")
    console.print(f"  {esc(summary)}")
    by_action: dict[str, list[str]] = {}
    for person in plan["people"]:
        by_action.setdefault(person["action"], []).append(person["name"])
    labels = {
        "matched": "matched to accounts here",
        "placeholder": "placeholders from an earlier import",
        "new_placeholder": "new placeholders (cannot sign in, not invited)",
        "agent": "agents from an earlier import",
        "new_agent": "agents re-created (no keys)",
    }
    for action, names in by_action.items():
        shown = ", ".join(names[:8]) + (f" and {len(names) - 8} more" if len(names) > 8 else "")
        console.print(f"  {esc(len(names))} {esc(labels.get(action, action))}: {esc(shown)}")
    for kind in ("labels", "templates"):
        new = [x for x in plan[kind] if x["action"] == "create"]
        if new:
            console.print(f"  {esc(len(new))} new {esc(kind)}, {esc(len(plan[kind]) - len(new))} reused")
    for w in plan["warnings"]:
        console.print(f"  [yellow]Warning:[/yellow] {esc(w)}")
    for n in plan["notes"]:
        console.print(f"  [dim]Note from the bundle:[/dim] {esc(n)}")


def register(cli):
    """Register the export and import commands on the CLI group."""

    @cli.command("moved")
    @click.option("--project", "project_ref", help="The project that moved (key, name or id)")
    @click.option("--team", "team_ref", help="The whole team that moved (key, name or id)")
    @click.option("--to", "target_url", help="The other instance's address, e.g. https://chaotic.example.com")
    @click.option("--key", "key_pairs", multiple=True, metavar="OLD=NEW",
                  help="A project key the import renamed (repeatable)")
    @click.option("--undo", is_flag=True, help="Lift the mark: everything answers here again")
    @_main().json_option
    @_main().require_auth
    @_main().handle_error
    def moved(project_ref, team_ref, target_url, key_pairs, undo):
        """Mark a project or team as moved to another Chaotic instance.

        Do this after importing it there. From then on nothing in it can be
        changed here, though everything can still be read; opening one of
        its issues answers with where it went (410 moved_elsewhere), which
        the web app follows and the CLI and MCP show. Nothing is deleted;
        --undo lifts the mark, and deleting it here keeps the issue
        redirects for the team's members. Owners and admins only. With
        neither --to nor --undo it shows the mark, if any.

        \b
          chaotic moved --project APP --to https://chaotic.example.com
          chaotic moved --project APP --to https://chaotic.example.com --key APP=APP2
          chaotic moved --project APP
          chaotic moved --project APP --undo
        """
        m = _main()
        if bool(project_ref) == bool(team_ref):
            raise click.UsageError("Give exactly one of --project and --team.")
        if undo and target_url:
            raise click.UsageError("Give --to (to mark it) or --undo (to lift the mark), not both.")
        show = not undo and not target_url
        if show and key_pairs:
            raise click.UsageError("--key goes with --to.")
        key_map = {}
        for pair in key_pairs:
            old, sep, new = pair.partition("=")
            if not sep or not old or not new:
                raise click.UsageError(f"--key takes OLD=NEW, not {pair!r}")
            key_map[old.strip().upper()] = new.strip().upper()
        client = _client()
        if team_ref:
            kind, row_id, what = "team", resolve_team_id(team_ref), f"team {team_ref}"
        else:
            if not m.get_current_team():
                raise click.ClickException("No team selected. Run 'chaotic team use <key>' first.")
            project = m.resolve_project(project_ref)
            kind, row_id, what = "project", project["id"], f"project {project['key']}"
        if show:
            mark = client.get_team_moved(row_id) if kind == "team" else client.get_project_moved(row_id)
            if m.is_json_output():
                m.output_json(mark or {"moved": False})
            elif not mark:
                console.print(f"{esc(what)} is not marked as moved.")
            else:
                console.print(f"{esc(what)} has moved to {esc(mark['target_url'])}.")
                for old, new in sorted((mark.get("key_map") or {}).items()):
                    if old != new:
                        console.print(f"  [dim]{esc(old)} is now {esc(new)} there[/dim]")
            return
        if kind == "team":
            result = client.unmark_team_moved(row_id) if undo else client.mark_team_moved(row_id, target_url, key_map)
        else:
            result = (client.unmark_project_moved(row_id) if undo
                      else client.mark_project_moved(row_id, target_url, key_map))
        if m.is_json_output():
            m.output_json(result)
            return
        if undo:
            console.print(f"[green]{esc(what)} is no longer marked as moved.[/green]")
        else:
            console.print(f"[green]{esc(what)} now points to {esc(result['target_url'])}.[/green]")
            console.print("[dim]Undo with --undo; deleting it here makes the move final.[/dim]")

    @cli.command("import")
    @click.argument("bundle", type=click.Path(exists=True))
    @click.option("--into-team", "team_ref", help="Import into this existing team (key, name or id) "
                                                  "instead of creating one")
    @click.option("--dry-run", is_flag=True, help="Show the plan and stop")
    @click.option("-y", "--yes", is_flag=True, help="Do not ask before importing")
    @_main().json_option
    @_main().require_auth
    @_main().handle_error
    def import_(bundle, team_ref, dry_run, yes):
        """Import a bundle: an archive from `chaotic export` or a converter,
        or a bundle directory.

        Without --into-team it creates a new team, which you own. With it,
        the projects go into that team; you must be its owner or admin.
        Keys that are taken here are renamed (APP -> APP2), and the old
        identifiers keep working.

        People are matched by email to members of the team (and you).
        Everyone else becomes a placeholder account that cannot sign in
        and is never invited; agents are re-created without keys.

        It always shows the plan first and asks before changing anything.

        \b
          chaotic import eng.chaotic.tar.gz --dry-run
          chaotic import app.chaotic.tar.gz --into-team ENG
        """
        m = _main()
        if m.is_json_output() and not (yes or dry_run):
            # Before anything is uploaded (#573 M11).
            raise click.ClickException("Pass --yes to import with --json (or --dry-run to see the plan).")
        client = _client()
        team_id = resolve_team_id(team_ref) if team_ref else None
        with tempfile.TemporaryDirectory(prefix="chaotic-import-") as workdir:
            archive = _archive_of(Path(bundle), workdir)
            try:
                with cb.Bundle.open(archive) as opened:
                    problems = cb.validate(opened)
            except (cb.BundleError, cb.BundleVersionError) as e:
                raise click.ClickException(f"{bundle} is not a readable bundle: {e}")
            if problems:
                listed = "\n".join(f"  {p}" for p in problems[:20])
                more = f"\n  ... and {len(problems) - 20} more" if len(problems) > 20 else ""
                raise click.ClickException(f"{bundle} does not validate:\n{listed}{more}")
            plan = client.import_bundle(str(archive), team_id=team_id, dry_run=True)
            if dry_run:
                if m.is_json_output():
                    m.output_json(plan)
                else:
                    _print_plan(plan)
                return
            if not m.is_json_output():
                _print_plan(plan)
            if not yes:
                if not click.confirm("Import this?", default=False):
                    console.print("[dim]Cancelled; nothing was imported.[/dim]")
                    return
            result = client.import_bundle(str(archive), team_id=team_id, dry_run=False,
                                          plan_hash=plan["plan_hash"])
        if m.is_json_output():
            m.output_json(result)
            return
        team = result["team"]
        console.print(f"[green]Imported into team {esc(team['key'])} ({esc(team['name'])})[/green]")
        for p in result["projects"]:
            console.print(f"  {esc(p['source_key'])} -> {esc(p['key'])}")
        for w in result["warnings"]:
            console.print(f"  [yellow]Warning:[/yellow] {esc(w)}")
        console.print(f"[dim]Switch to it with 'chaotic team use {esc(team['key'])}'.[/dim]")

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
