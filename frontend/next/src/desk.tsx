/** The front door: what needs you, and the one you're on with all you need to answer it. */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { changed, data, loadThread, markRead } from './data.ts';
import { PARTS, type Line, type Part } from './desk.ts';
import { current, putAway } from './commands.tsx';
import { Choice, IssueView, Row as Kid } from './issue.tsx';
import { Bar } from './list.tsx';
import { openIssue, place } from './screen.ts';
import { Face, Icon, Keys, StatusIcon } from './ui.tsx';
import { ago, count, when } from './words.ts';

const ICON: Partial<Record<Line['kind'], Parameters<typeof Icon>[0]['is']>> = { stopped: 'blocked', nobody: 'person', drift: 'sprint', project: 'sprint', new: 'triage', skip: 'inbox', notice: 'bell' };
/** Where each line was, to tell when one you've dealt with has gone down the page. */
let was = new Map<string, Part>();

export function Desk() {
    const all = data.desk, p = place('desk/'), ids = all.map((l) => l.id);
    const held = p.focus && p.hold === p.focus && !ids.includes(p.focus) ? data.issues.get(p.focus) : undefined;
    // Dealt with: the one that took its place is next, wherever this one has gone. While you write on it, it stays.
    const moved = p.focus && p.hold !== p.focus && was.get(p.focus) === 'needs' && all.find((l) => l.id === p.focus && l.part !== 'needs');
    if (p.focus && (moved || !ids.includes(p.focus)) && !held) p.focus = ids[Math.min(p.at, ids.length - 1)] ?? null;
    if (!p.focus) p.focus = ids[0] ?? null;
    if (p.focus && !held) p.at = ids.indexOf(p.focus);
    useEffect(() => { was = new Map(all.map((l) => [l.id, l.part])); });
    const now = all.find((l) => l.id === p.focus), shown = held ?? now?.issue, needs = all.filter((l) => l.part === 'needs').length;
    current.ids = all.flatMap((l) => (l.issue ? [l.issue.id] : [])); current.title = 'Desk';
    current.move = (d) => { p.focus = ids[Math.max(0, Math.min(ids.length - 1, held ? p.at + Math.min(d, 0) : ids.indexOf(p.focus!) + d))] ?? null; changed(); };
    const list = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => { list.current?.querySelector('[data-focus]')?.scrollIntoView({ block: 'nearest' }); }, [p.focus]);
    // Reading it is what marks it read; passing over it is not.
    useEffect(() => { if (!now?.fresh) return; const t = setTimeout(() => markRead(now.entries), 700); return () => clearTimeout(t); }, [p.focus, now?.fresh]);
    // Only the team's newest words are here from the start. Yours may hide a question.
    const unheard = all.filter((l) => l.kind === 'yours' && !data.activity.has(l.id)).slice(0, 12).map((l) => l.id).join();
    useEffect(() => { for (const id of unheard.split(',')) if (id) loadThread(id).catch(() => {}); }, [unheard]);
    return (
        <main className="panel">
            <Bar title="Desk"><span className="note">since {when(data.since)}</span><span className="gap" /></Bar>
            <div className="body">
                <div className="rows letters" ref={list} role="listbox" aria-label="Desk" data-split>
                    {!needs && <div className="clear"><Icon is="check" /><span><b>Nothing needs you</b><small>{all.length ? 'The rest is there if you have time.' : <>Go to what is active with <Keys k="g a" /></>}</small></span></div>}
                    {PARTS.map(([part, name]) => { const some = all.filter((l) => l.part === part); return some.length > 0 && <section key={part} role="group" aria-label={name}>
                        <div className="group"><b>{name}</b>{part !== 'rest' && <span className="note">{some.length}</span>}</div>
                        {some.map((l) => (
                            <button key={l.id} className="letter" role="option" aria-selected={l.id === p.focus} data-focus={l.id === p.focus || undefined} data-fresh={l.fresh || undefined} data-warn={['stopped', 'drift'].includes(l.kind) || undefined} onClick={() => { p.focus = l.id; changed(); }}>
                                {ICON[l.kind] && !l.who ? <span className="tile"><Icon is={ICON[l.kind]!} /></span> : <Face id={l.who ?? l.issue?.assignee_id ?? null} size={26} />}
                                <span className="text"><span className="title">{l.title}</span><span className="line">{l.line}</span></span>
                                <span className="end">{l.issue && <StatusIcon is={l.issue.status} />}{(!l.issue && l.kind !== 'notice') || !l.at ? null : <time>{ago(l.at)}</time>}</span>
                            </button>))}
                    </section>; })}
                </div>
                {shown ? <IssueView issue={shown} line={now} /> : now ? <Several line={now} /> : <div className="issue" />}
            </div>
        </main>
    );
}

/** A line about more than one ticket, or about none. */
function Several({ line: l }: { line: Line }) {
    const { report: r } = l, n = r ? r.asked.length + r.unasked.length : 0, ids = l.sections?.flatMap((s) => s.issues.map((i) => i.id)) ?? [];
    const scroller = useRef<HTMLDivElement>(null);
    useEffect(() => { scroller.current!.scrollTop = 0; }, [l.id]);
    return (
        <article className="issue" aria-label={l.title}><div className="scroll" ref={scroller}><div className="page">
            <h2 className="name">{r ? (r.drifting ? `Most of what got finished in ${l.title.replace(' has drifted', '')} was not asked for` : `${l.title} is working on what you asked for`) : l.title}</h2>
            {l.kind === 'stopped' && <Choice yes="Close this sprint"><p>{l.line}</p></Choice>}
            {l.kind === 'notice' && <><p className="lede">{l.entries[0].body || l.line}</p><p className="note">Open it in the current app: this one has no page for it yet.</p></>}
            {r && <>
                <div className="budget split" role="img" aria-label={`${r.asked.length} asked for, ${r.unasked.length} not`} data-warn={r.drifting || undefined}><i style={{ flexGrow: r.asked.length }} /><i style={{ flexGrow: r.unasked.length }} /></div>
                <p className="lede">{count(n, 'ticket')} finished since {when(data.since)}{r.unasked.length ? `: ${r.asked.length} asked for, ${r.unasked.length} that agents found for themselves.` : ', all asked for.'}</p>
                <p className="note">Asked for means a person filed it, or made the epic it belongs to.</p>
            </>}
            {l.kind === 'skip' && <p className="lede">You were told, but nobody asked you anything, and nothing waits on you. <Keys k="backspace" /> puts them all away.</p>}
            {l.kind === 'new' && <p className="lede">Filed by others since you were last here. <Keys k="enter" /> goes through them one by one.</p>}
            {l.sections?.map((s) => <section className="kids" key={s.name}>{s.name && <h2>{s.name} <span className="note">{s.issues.length}</span></h2>}
                {s.issues.map((i) => <Kid key={i.id} issue={i} note={s.note?.(i)} onClick={() => openIssue(i.id, { ids, title: l.title })} />)}</section>)}
            {l.kind === 'skip' && l.entries.filter((e) => !data.issues.has(e.issue_id ?? '')).map((e) => <p key={e.id} className="event"><span>{e.body || e.title}</span><time>{ago(e.created_at)}</time></p>)}
            {(l.stamp || l.entries.length > 0) && l.kind !== 'stopped' && <footer className="end-of"><button onClick={putAway}>Put away <Keys k="backspace" /></button></footer>}
        </div></div></article>
    );
}
