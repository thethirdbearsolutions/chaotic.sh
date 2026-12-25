/** The front door: what needs you, and the one you're on with all you need to answer it. */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { changed, data, loadThread, markRead } from './data.ts';
import { PARTS, movedTo, type Line } from './desk.ts';
import { Prose } from './editor.tsx';
import { current, putAway } from './commands.tsx';
import { Choice, IssueView, Row as Kid } from './issue.tsx';
import { Bar } from './list.tsx';
import { openIssue, openPaper, place, screen } from './screen.ts';
import { Face, Icon, Keys, StatusIcon, once, useLetGo } from './ui.tsx';
import { ago, count, when } from './words.ts';

const ICON: Partial<Record<Line['kind'], Parameters<typeof Icon>[0]['is']>> = { stopped: 'blocked', limbo: 'sprint', told: 'reply', nobody: 'person', drift: 'sprint', project: 'sprint', new: 'triage', skip: 'inbox', notice: 'bell' };
/**
 * Which line you're on. One you dealt with makes room for the next. One that
 * left by itself (somebody else approved it, say) stays under your eyes until
 * you go on, so that no key lands on a line you haven't seen.
 */
function useLine() {
    const all = data.desk, p = place('desk/'), ids = all.map((l) => l.id), mine = data.acts !== p.acts;
    // What needs you comes before the news, also when it's further up.
    const next = () => { const l = all[Math.min(p.at, all.length - 1)]; return (l && l.part !== 'needs' && p.last?.part === 'needs' && all.findLast((x) => x.part === 'needs')?.id) || l?.id || null; };
    let now = all.find((l) => l.id === p.focus), gone: Line | undefined;
    if (p.focus && !now && p.last?.id === p.focus && (p.hold === p.focus || (!mine && data.caught > 0))) gone = p.last;
    else if (!now || (mine && p.hold !== p.focus && p.last?.id === p.focus && p.last.part === 'needs' && now.part !== 'needs')) {
        p.focus = next(); now = all.find((l) => l.id === p.focus);
    }
    if (now) { p.at = ids.indexOf(now.id); p.last = now; }
    p.acts = data.acts;
    const move = (d: number) => { p.hold = null; p.focus = ids[Math.max(0, Math.min(ids.length - 1, p.at + (gone ? Math.min(d, 0) : d)))] ?? null; p.last = null; changed(); };
    return { all, p, now, gone, move };
}

/** Asked for, and not here yet. Each answer changes what's still to be asked. */
const asking = new Set<string>();

export function Desk() {
    const { all, p, now, gone, move } = useLine(), needs = all.filter((l) => l.part === 'needs').length;
    const under = gone && movedTo(gone, all), line = now ?? gone, shown = line?.issue && data.issues.get(line.issue.id), list = gone ? [...all.slice(0, p.at), gone, ...all.slice(p.at)] : all;
    current.ids = all.flatMap((l) => (l.issue ? [l.issue.id] : [])); current.title = 'Desk';
    current.move = move;
    current.stride = (d) => { const heads = all.flatMap((l, n) => (n === 0 || all[n - 1].part !== l.part ? [n] : [])), n = all.findIndex((l) => l.id === p.focus), to = d > 0 ? heads.find((h) => h > n) ?? all.length - 1 : heads.findLast((h) => h < n) ?? 0; if (all[to]) move(to - n); };
    const rows = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => { rows.current?.querySelector('[data-focus]')?.scrollIntoView({ block: 'nearest' }); }, [p.focus, screen.menu?.low, screen.prompt?.low]);
    // Reading it is what marks it read; passing over it is not.
    useEffect(() => { if (!now?.fresh) return; const t = setTimeout(() => markRead(now.entries), 700); return () => clearTimeout(t); }, [p.focus, now?.fresh]);
    // Only the team's newest words are here from the start. Yours may hide a question, or your answer to one.
    const unheard = all.filter((l) => l.issue && ['yours', 'question', 'told'].includes(l.kind) && !data.activity.has(l.id)).slice(0, 20).map((l) => l.id).concat(data.doubts.slice(0, 20)).join();
    useEffect(() => { for (const id of unheard.split(',')) if (id && !asking.has(id)) { asking.add(id); loadThread(id).catch(() => {}).finally(() => asking.delete(id)); } }, [unheard]);
    return (
        <main className="panel">
            <Bar title="Desk"><span className="note">since {when(data.since)}</span><span className="gap" /></Bar>
            <div className="body">
                <div className="rows letters" ref={rows} role="listbox" aria-label="Desk" data-split>
                    {!needs && <div className="clear"><Icon is="check" /><span><b>Nothing needs you</b><small>{all.length ? 'The rest is there if you have time.' : data.projects.length ? <>Go to what is active with <Keys of="active" /></> : 'There are no projects here yet. Make one in the current app first.'}</small></span></div>}
                    {PARTS.map(([part, name]) => { const some = list.filter((l) => l.part === part); return some.length > 0 && <section key={part} role="group" aria-label={name}>
                        <div className="group"><b>{name}</b>{part !== 'rest' && <span className="note">{some.filter((l) => l !== gone).length}</span>}</div>
                        {some.map((l) => (
                            <button key={l.id} className="letter" role="option" tabIndex={-1} aria-selected={l.id === p.focus} data-focus={l.id === p.focus || undefined} data-fresh={l.fresh || undefined} data-gone={l === gone || undefined} data-warn={['stopped', 'drift'].includes(l.kind) || undefined} onClick={() => { p.focus = l.id; changed(); }}>
                                {ICON[l.kind] && !l.who ? <span className="tile"><Icon is={ICON[l.kind]!} /></span> : <Face id={l.who ?? l.issue?.assignee_id ?? null} size={26} />}
                                <span className="text"><span className="title">{l.title}</span><span className="line">{l === gone ? (under ? `Now under “${under.title}”` : 'No longer waiting here') : l.line}</span></span>
                                <span className="end">{l.issue && <StatusIcon is={l.issue.status} />}{(!l.issue && !l.paper && l.kind !== 'notice') || !l.at ? null : <time>{ago(l.at)}</time>}</span>
                            </button>))}
                    </section>; })}
                </div>
                {shown ? <IssueView issue={shown} line={now} /> : line?.issue ? <div className="issue"><p className="empty">{line.issue.identifier} has been deleted.</p></div> : line ? <Several line={line} /> : <div className="issue" />}
            </div>
        </main>
    );
}

/** A line about more than one ticket, or about none. */
function Several({ line: l }: { line: Line }) {
    const { report: r } = l, n = r ? r.asked.length + r.unasked.length : 0, ids = [...(l.sections?.flatMap((s) => s.issues) ?? []), ...(l.said?.map((x) => x.issue) ?? [])].map((i) => i.id);
    const scroller = useRef<HTMLDivElement>(null);
    useEffect(() => { scroller.current!.scrollTop = 0; }, [l.id]);
    const whole = useRef<HTMLElement>(null);
    useLetGo(whole, l.id);
    return (
        <article className="issue" ref={whole} data-what={l.id} aria-label={l.title}><div className="scroll" ref={scroller}><div className="page">
            <h2 className="name">{r ? (r.drifting ? `Most of what got finished in ${l.title.replace(' has drifted', '')} was not asked for` : r.unasked.length ? `${count(n, 'ticket')} finished in ${l.title}` : `${l.title} is working on what you asked for`) : l.title}</h2>
            {l.kind === 'stopped' && <Choice yes="Close this sprint" key={l.id}><p>{l.line}</p></Choice>}
            {l.paper && <>
                {l.words && <section className="decide" aria-label="Said to you"><header><b>{data.known.get(l.words.by ?? '')?.name ?? 'Someone'} {l.words.asks ? 'asks' : 'writes'}</b><time className="note">{ago(l.words.at)}</time></header><Prose md={l.words.text} /></section>}
            </>}
            {l.kind === 'notice' && !l.paper && <><p className="lede">{l.entries[0].body || l.line}</p><p className="note">Open it in the current app: this one has no page for it yet.</p></>}
            {r && <>
                <div className="budget split" role="img" aria-label={`${r.asked.length} asked for, ${r.unasked.length} not`} data-warn={r.drifting || undefined}><i style={{ flexGrow: r.asked.length }} /><i style={{ flexGrow: r.unasked.length }} /></div>
                <p className="lede">{count(n, 'ticket')} finished since {when(data.since)}{r.unasked.length ? `: ${r.asked.length} asked for, ${r.unasked.length} that agents found for themselves.` : ', all asked for.'}</p>
                <p className="note">Asked for means a person filed it, or made the epic it belongs to.</p>
            </>}
            {l.kind === 'skip' && <p className="lede">Tickets handed to you and closed since, mentions you’ve answered, and what has been settled. <Keys of="archive" /> puts them all away.</p>}
            {l.said?.map((x) => <section key={x.issue.id} className="decide"><header><Face id={x.by} /><b>{data.known.get(x.by ?? '')?.name}</b><button className="quiet" onClick={() => openIssue(x.issue.id, { ids, title: l.title })}>{x.issue.identifier} {x.issue.title}</button><span className="gap" /><time>{ago(x.at)}</time></header><Prose md={x.text} /></section>)}
            {l.kind === 'told' && !l.paper && <p className="note">None of them seems to ask you anything. That’s a guess from the words.</p>}
            {l.kind === 'limbo' && <><p className="lede">{l.line}.</p><p className="note">Finish them in the current app: there’s no page for them here yet.</p></>}
            {l.kind === 'new' && <p className="lede">Filed by others since you were last here. <Keys of="open" /> goes through them one by one.</p>}
            {l.sections?.map((s) => <section className="kids" key={s.name}>{s.name && <h2>{s.name} <span className="note">{s.issues.length}</span></h2>}
                {s.issues.map((i) => <Kid key={i.id} issue={i} note={s.note?.(i)} onClick={() => openIssue(i.id, { ids, title: l.title })} />)}</section>)}
            {l.kind === 'skip' && l.entries.filter((e) => !data.issues.has(e.issue_id ?? '')).map((e) => <p key={e.id} className="event"><span>{e.body || e.title}</span><time>{ago(e.created_at)}</time></p>)}
            {(l.asides || l.entries.length > 0) && l.kind !== 'stopped' && <footer className="end-of">{l.paper && <button onClick={once(() => openPaper(l.paper!))}>Open the document <Keys of="open" /></button>}<button onClick={once(putAway)}>Put away <Keys of="archive" /></button></footer>}
        </div></div></article>
    );
}
