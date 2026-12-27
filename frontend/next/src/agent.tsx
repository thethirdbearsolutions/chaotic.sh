/** One agent: what's written down about it, and what it asked you. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { answerOn } from './acts.ts';
import { between, finished, helped, inReview, lastWords, onItsPlate, perhaps, startedAt, thisWeek, unanswered, underWay, wanted, type Question } from './agent.ts';
import { current, scroll } from './commands.tsx';
import { data } from './data.ts';
import { byName } from './desk.ts';
import { Prose, Writing, type Hand } from './editor.tsx';
import { who } from './issue.tsx';
import { Bar } from './list.tsx';
import { loadGiven, loadLog, loadParts, loadThread } from './load.ts';
import { called } from './paper.tsx';
import { derive } from './redraw.ts';
import { cameFrom, land, leavePaper, openIssue, pathOf, screen } from './screen.ts';
import type { Issue } from './types.ts';
import { Face, Icon, Keys, Name } from './ui.tsx';
import { day, plain } from './words.ts';
import { reply } from './writing.ts';

export function AgentPage({ id }: { id: string }) {
    const it = data.known.get(id), log = data.logs.get(id), lost = data.unread.has(`log ${id}`);
    // Asked again until it comes, and whenever this page has been out of touch. Never once it's closed.
    const tries = useRef({ over: false, timers: new Set<number>(), had: new Map<string, number>() });
    useEffect(() => { const t = tries.current; t.over = false; return () => { t.over = true; t.timers.forEach(clearTimeout); t.timers.clear(); t.had.clear(); }; }, []);
    const keep = (ask: () => Promise<unknown>, next = 2000) => { ask().catch(() => { const { over, timers } = tries.current; if (over) return; const t = window.setTimeout(() => { timers.delete(t); keep(ask, Math.min(30000, next * 2)); }, next); timers.add(t); }); };
    useEffect(() => { keep(() => loadLog(id)); keep(() => loadLog(data.me)); void loadParts(); }, [id, data.caught]);
    useEffect(() => { data.reading = id; return () => { data.reading = ''; }; }, [id]);
    // What it said last, when it started, and whether you've answered are in the tickets' own threads. Each is asked for once; what's new in it comes by itself.
    const all = derive(`wanted ${id}`, () => wanted(data, id)), need = all.slice(0, 40), wants = [...need].sort().join();
    useEffect(() => { const { had } = tries.current; for (const on of wants.split(',')) if (on && had.get(on) !== data.caught) { had.set(on, data.caught); keep(() => loadThread(on)); } }, [wants, data.caught]);
    // A question from before its logbook begins may be on another ticket of yours. Ask only who gave you each.
    const older = derive(`perhaps ${id}`, () => perhaps(data, id)), look = older.slice(0, 150), [missed, setMissed] = useState(0), begun = !!log?.from;
    useEffect(() => { let over = false; if (begun) void loadGiven(look).then((n) => { if (!over) setMissed(n); }); return () => { over = true; }; }, [begun, data.caught]);
    const unsure = !!log && (missed > 0 || older.length > look.length || need.length < all.length || need.some((on) => data.unread.has(on)));
    // No ticket is in front of you here, so no key may be about one.
    current.ids = []; current.fit = []; current.move = (d) => scroll(80 * d);
    const nobody = !it && !!log;
    return (
        <main className="panel">
            <Bar title=""><button className="quiet crumb" title="Back ( Escape )" onClick={leavePaper}>{called(cameFrom())}</button><span className="note">›</span><span className="crumb">{it?.name ?? 'Agent'}</span><span className="gap" /></Bar>
            <div className="body">{it?.is_agent ? <Read id={id} lost={lost} unsure={unsure} /> : <div className="empty">{it ? <><b>{it.name} is a person</b><p>Only agents have a page here.</p></> : nobody ? <><b>There is no agent here</b><p>It may have been deleted, or be somewhere you cannot see.</p></> : lost ? <p role="alert">This page could not be loaded. Trying again…</p> : <p className="loading">Loading…</p>}</div>}</div>
        </main>
    );
}

/** The first few, and the rest when you ask. */
function Some<T>({ of, most, children }: { of: T[]; most: number; children: (x: T) => React.ReactNode }) {
    const [every, setEvery] = useState(false);
    return <>{(every ? of : of.slice(0, most)).map(children)}{of.length > most && <button className="quiet" onClick={() => setEvery(!every)}>{every ? 'Show fewer' : `Show all ${of.length}`}</button>}</>;
}
const epicOf = (i: Issue) => (i.parent_id && data.issues.get(i.parent_id)?.title) || '';
/** A ticket by its title, as part of a sentence. */
const On = ({ issue: i }: { issue: Issue }) => <a className="on" href={pathOf(i)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openIssue(i.id); }}>{i.title}</a>;

function Read({ id, lost, unsure }: { id: string; lost: boolean; /** Not all that may hold a question could be read. */ unsure: boolean }) {
    const scroller = useRef<HTMLDivElement>(null), it = data.known.get(id)!, log = data.logs.get(id);
    useLayoutEffect(() => { land(scroller.current!); }, []);
    const see = derive(`agent ${id}`, () => ({ asked: unanswered(data, id), doing: underWay(data, id), review: inReview(data, id), plate: onItsPlate(data, id), done: finished(data, id), week: thisWeek(data, id), others: helped(data, id), talk: between(data, id) }));
    const yours = !!it.owner_name && byName(data, it.owner_name) === data.me;
    const parts = data.parts.filter((p) => p.user_id === id && p.rule && p.here), asked = new Set(see.asked.flatMap((q) => q.words.map((c) => c.id)));
    const line = (list: Issue[], title: string) => (i: Issue, note?: React.ReactNode, tick = false) => (
        <button className="kid" onClick={() => openIssue(i.id, { ids: list.map((x) => x.id), title: `${it.name}, ${title}` })}>{tick && <Icon is="check" c="var(--done)" />}<span className="title">{i.title}</span><span className="gap" /><span className="note epic">{epicOf(i)}</span>{note && <span className="note date">{note}</span>}</button>
    );
    const doing = line(see.doing, 'in progress'), review = line(see.review, 'in review'), plate = line(see.plate, 'on its plate'), did = line(see.done.map((f) => f.issue), 'finished lately');
    return (
        <article className="issue" aria-label={it.name} data-id={id}><div className="scroll" ref={scroller}><div className="page about-one">
            <header className="one"><Face id={id} size={52} /><div>
                <h1 className="name">{it.name}</h1>
                <p>{yours ? 'Your agent' : it.owner_name ? `${it.owner_name}’s agent` : 'An agent'}.{log && ` ${see.week.more && !see.week.n ? 'It did too much this week to count what it finished' : `${see.week.n || 'No'}${see.week.more ? ' or more' : ''} ${see.week.n === 1 && !see.week.more ? 'ticket' : 'tickets'} finished this week`}.`}</p>
                {parts.map((p) => <p key={p.project_id} className="note">Looks after, in {data.projects.find((x) => x.id === p.project_id)?.name}: {p.rule}</p>)}
            </div></header>
            {lost && <p className="note" role="alert">What it did lately could not be loaded. Trying again…</p>}
            <div className="two"><div>
                {unsure && <p className="note" role="status">Not every ticket of yours could be read, so a question may be missing here.</p>}
                {see.asked.map((q, n) => <Asked key={`${q.issue.id}${screen.redraw}`} q={q} name={it.name} first={!n} />)}
                <section className="kids"><h2>In progress</h2>
                    <Some of={see.doing} most={8}>{(i) => { const at = startedAt(data, id, i), said = lastWords(data, id, i.id); return <div key={i.id}>{doing(i, at && `Started ${day(at)}`)}{said && <p className="quote"><span>“{plain(said.content)}”</span><time title={new Date(said.created_at).toLocaleString()}>{it.name}, {day(said.created_at)}</time></p>}</div>; }}</Some>
                    {!see.doing.length && <p className="note">No tickets in progress.</p>}</section>
                {see.review.length > 0 && <section className="kids"><h2>In review</h2><Some of={see.review} most={8}>{(i) => <div key={i.id}>{review(i)}</div>}</Some></section>}
                <section className="kids"><h2>On its plate</h2>
                    <Some of={see.plate} most={5}>{(i) => <div key={i.id}>{plate(i)}</div>}</Some>
                    {!see.plate.length && <p className="note">Nothing else is assigned to it.</p>}</section>
                {log ? <section className="kids"><h2>Finished lately</h2>
                    <Some of={see.done} most={8}>{(f) => <div key={f.issue.id}>{did(f.issue, day(f.at), true)}</div>}</Some>
                    {!see.done.length && <p className="note">Nothing that we can see{log.from && ` since ${day(log.from)}`}.</p>}</section> : !lost && <p className="note loading">Loading what it did…</p>}
            </div><div>
                {see.others.length > 0 && <section className="kids helped"><h2>What it did on others’ tickets</h2>
                    <Some of={see.others} most={6}>{(h) => <div key={h.issue.id} className="did"><p>{{ approved: 'Approved', sent_back: 'Sent back', commented: 'Commented on' }[h.did]} <On issue={h.issue} />{(h.issue.assignee_id || h.back) && <small>{h.issue.assignee_id && (h.issue.assignee_id === data.me ? 'Your ticket' : <><Name id={h.issue.assignee_id}>{who(h.issue.assignee_id)}</Name>’s ticket</>)}{h.back && `${h.issue.assignee_id ? ', s' : 'S'}ent back on ${day(h.back)}`}</small>}</p><time title={new Date(h.at).toLocaleString()}>{day(h.at)}</time></div>}</Some></section>}
                {see.talk.length > 0 && <section className="kids talk"><h2>What you last said to each other</h2>
                    {see.talk.map((t) => <div key={t.issue.id}><p className="note">On <On issue={t.issue} /></p>
                        {t.said.map((s) => <div key={s.id} className="line"><Face id={s.by} /><div><b>{s.by === data.me ? 'You' : it.name}</b> <time title={new Date(s.at).toLocaleString()}>{day(s.at)}</time><p>{cut(s.text, asked.has(s.id) ? 60 : 220)}</p></div></div>)}</div>)}</section>}
            </div></div>
        </div></div></article>
    );
}
const cut = (s: string, most: number) => (s.length > most ? `${s.slice(0, most - 1).replace(/\s+\S*$/, '')}…` : s);

/** What it asked, with somewhere to answer. The same words, kept in the same place, as on the ticket. */
function Asked({ q: { issue: i, words, asks }, name, first }: { q: Question; name: string; first: boolean }) {
    const [text, setText] = useState(() => reply.get(i.id)), editor = useRef<Hand>(null), end = useRef<HTMLDivElement>(null), by = words[0].author_id!;
    // The key is for the one at the top.
    useEffect(() => { if (first) current.reply = () => { editor.current?.focus(); end.current?.scrollIntoView({ block: 'nearest' }); }; });
    const send = (how: 'send' | 'send+') => {
        const say = text.trim();
        if (!say) return;
        setText(''); reply.set(i.id, '');
        editor.current?.clear();
        (document.activeElement as HTMLElement)?.blur();
        // Only what was in front of you here has been answered.
        answerOn(i.id, say, how === 'send+' && data.people.has(by) ? by : null, data.inbox.filter((e) => e.issue_id === i.id && e.source_user_id === by && (e.kind === 'assignment' || (e.kind === 'mention' && (e.comment_id ? words.some((c) => c.id === e.comment_id) : e.created_at <= words.at(-1)!.created_at)))));
    };
    return (
        <section className="decide asked" aria-label="Not answered yet">
            <p><b>Not answered yet</b> <span className="note">{name} {asks ? 'asked' : 'wrote'} on {day(words[0].created_at)}, on <On issue={i} />, now your ticket</span></p>
            {words.map((c) => <Prose key={c.id} md={c.content} />)}
            <div className="reply" ref={end}>
                <Writing value={text} label="Your answer" hint="Your answer" into={(e) => { editor.current = e; }} onChange={(md) => { setText(md); reply.set(i.id, md); }} onSend={send} />
                <footer>{!text.trim() && first && <span className="note"><Keys k="r" /> to answer</span>}
                    {data.people.has(by) && <button disabled={!text.trim()} onClick={() => send('send+')}>Answer and hand back <Keys k="mod+shift+enter" /></button>}
                    <button className="main" disabled={!text.trim()} onClick={() => send('send')}>Answer <Keys k="mod+enter" /></button></footer>
            </div>
        </section>
    );
}
