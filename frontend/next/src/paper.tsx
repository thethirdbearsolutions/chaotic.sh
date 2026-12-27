/** A document, to read and to answer. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { remarkOn } from './acts.ts';
import { data, issueOf } from './data.ts';
import { loadPaper } from './load.ts';
import { changed } from './redraw.ts';
import { remark } from './writing.ts';
import { current, scroll } from './commands.tsx';
import { Prose, Writing, headings, reach, toPart, type Hand } from './editor.tsx';
import { Remark, Row, who } from './issue.tsx';
import { Bar, Tool } from './list.tsx';
import { cameFrom, isPage, titleOf, land, leavePaper, openIssue, screen, where, type Origin } from './screen.ts';
import type { Issue, Paper } from './types.ts';
import { Dot, Face, Keys, Name } from './ui.tsx';
import { ago } from './words.ts';

const LISTS: Partial<Record<ReturnType<typeof where>['view'], string>> = { desk: 'Desk', mine: 'My issues', triage: 'Triage', active: 'Active', backlog: 'Backlog', all: 'All issues', sprint: 'Sprint', epic: 'Epic', search: 'Search' };
/** What the place you came from is called. */
export const called = (o: Origin) => { const w = where(o.path); return w.view === 'issue' ? issueOf(w.key!)?.identifier ?? 'Back' : isPage(w) ? titleOf(w) : LISTS[w.view] ?? 'Back'; };

export function PaperPage({ id }: { id: string }) {
    const paper = data.papers.get(id), lost = data.unread.has(id);
    // Asked again until it comes, and whenever this page has been out of touch.
    useEffect(() => {
        let t = 0;
        const load = (next: number) => { loadPaper(id).catch(() => { t = window.setTimeout(load, next, Math.min(30000, next * 2)); }); };
        load(2000);
        return () => clearTimeout(t);
    }, [id, data.caught]);
    // No ticket is in front of you here, so no key may be about one.
    current.ids = []; current.fit = []; current.move = (d) => scroll(80 * d);
    return (
        <main className="panel">
            <Bar title=""><button className="quiet crumb" title="Back ( Escape )" onClick={leavePaper}>{called(cameFrom())}</button><span className="note">›</span><span className="crumb">Document</span><span className="gap" />
                {!!paper && contents(body(paper)) && <Tool id="details" icon="side" name="Contents" k="mod+i" />}
            </Bar>
            <div className="body">{paper ? <Read paper={paper} lost={lost} /> : <div className="empty">{paper === null ? <><b>There is no document here</b><p>It may have been deleted, or be somewhere you cannot see.</p></> : lost ? <p role="alert">This document could not be loaded. Trying again…</p> : <p className="loading">Loading…</p>}</div>}</div>
        </main>
    );
}

/** Enough headings to be worth a list of them. A guess from the text, for the button beside the title. */
export const contents = (md: string) => (md.replace(/^(```|~~~)[\s\S]*?^\1/gm, '').match(/^ {0,3}#{1,3}[ \t]+\S/gm)?.length ?? 0) > 2;
/** Many begin with their own title, which is on the page already. */
const body = (p: Paper) => { const [, first, rest] = /^\s*#[ \t]+(.+?)[ \t#]*(?:\r?\n|$)([\s\S]*)$/.exec(p.content ?? '') ?? []; return first === p.title.trim() ? rest : p.content ?? ''; };

function Read({ paper: p, lost }: { paper: Paper; lost: boolean }) {
    const scroller = useRef<HTMLDivElement>(null), text = body(p), project = data.projects.find((x) => x.id === p.project_id);
    const [parts, setParts] = useState<{ level: number; name: string }[]>([]);
    const heads = () => headings(scroller.current!.querySelector('.paper')!);
    useLayoutEffect(() => setParts(heads().map((h) => ({ level: Number(h.tagName[1]), name: h.textContent ?? '' }))), [text]);
    useLayoutEffect(() => { if (!land(scroller.current!) && location.hash) toPart(scroller.current!.querySelector('.paper')!, location.hash); }, []);
    const theirs = p.team_id !== data.team.id && data.teams.find((t) => t.id === p.team_id);
    const top = Math.min(...parts.map((x) => x.level)), tickets = (data.linked.get(p.id) ?? []).map((x) => data.issues.get(x)).filter((i): i is Issue => !!i);
    const said = data.remarks.get(p.id) ?? [];
    return (
        <article className="issue" aria-label={p.title} data-id={p.id}>
            {screen.details && contents(text) && parts.length > 0 && <nav className="details contents" aria-label="Contents"><h3>Contents</h3>{parts.map((x, n) => <button key={n} className="prop" style={{ paddingLeft: 8 + 12 * (x.level - top) }} onClick={() => { const h = heads()[n]; if (h) reach(h); }}><span>{x.name}</span></button>)}</nav>}
            <div className="scroll" ref={scroller}><div className="page">
                <h1 className="name">{p.icon && <span aria-hidden>{p.icon} </span>}{p.title}</h1>
                <p className="byline"><Face id={p.author_id ?? 'gone'} size={16} /><Name id={p.author_id}>{who(p.author_id, p.author_name)}</Name><span>·</span><time title={new Date(p.updated_at).toLocaleString()}>changed {ago(p.updated_at)}</time>{project && <><span>·</span>{project.name}</>}{p.labels.map((l) => <span key={l.id} className="tag"><Dot c={l.color} />{l.name}</span>)}</p>
                {theirs && <p className="note">This is in {theirs.name}. Its tickets and new comments show there. <button className="link" onClick={() => { localStorage.setItem('chaotic_next_team', theirs.id); location.reload(); }}>Switch to {theirs.name}</button></p>}
                {lost && <p className="note" role="alert">What’s new here could not be loaded. Trying again…</p>}
                <div className="paper">{text.trim() ? <Prose md={text} /> : <p className="note">There’s nothing in it yet.</p>}</div>
                {tickets.length > 0 && <section className="kids"><h2>Linked issues</h2>{tickets.map((i) => <Row key={i.id} issue={i} onClick={() => openIssue(i.id, { ids: tickets.map((x) => x.id), title: p.title })} />)}</section>}
                <section className="thread"><h2>Comments</h2>{said.map((c) => <Remark key={c.id} said={c} />)}<Answer key={screen.redraw} id={p.id} /></section>
            </div></div>
        </article>
    );
}

function Answer({ id }: { id: string }) {
    const [text, setText] = useState(() => remark.get(id));
    const editor = useRef<Hand>(null), end = useRef<HTMLDivElement>(null);
    useEffect(() => { current.reply = () => { editor.current?.focus(); end.current?.scrollIntoView({ block: 'nearest' }); }; }, []);
    const send = () => {
        const say = text.trim();
        if (!say) return;
        setText(''); remark.set(id, '');
        editor.current?.clear();
        (document.activeElement as HTMLElement)?.blur();
        remarkOn(id, say);
        changed();
    };
    return (
        <div className="reply" ref={end}>
            <Writing value={text} label="Comment" hint="Leave a comment…" into={(e) => { editor.current = e; }} onChange={(md) => { setText(md); remark.set(id, md); }} onSend={send} />
            <footer>{!text.trim() && <span className="note"><Keys k="r" /> to comment</span>}<button className="main" disabled={!text.trim()} onClick={send}>Comment <Keys k="mod+enter" /></button></footer>
        </div>
    );
}
