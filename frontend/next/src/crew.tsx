/** One crew: who's in it, the goals they have tickets in, and what they finish together. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { weekStart } from './agent.ts';
import { alsoIn, asides, byWeek, goals, opening, weeks, type Goal } from './crew.ts';
import { current, scroll } from './commands.tsx';
import { data, isOpen } from './data.ts';
import { who } from './issue.tsx';
import { Bar } from './list.tsx';
import { loadCrew, loadPaper, loadParts } from './load.ts';
import { called } from './paper.tsx';
import { changed, derive } from './redraw.ts';
import { cameFrom, crewPath, land, leavePaper, openCrew, openIssue, openPaper, pathOf, screen } from './screen.ts';
import type { Crew, Issue, Work } from './types.ts';
import { Face, Icon, Name, Some } from './ui.tsx';
import { day, plain } from './words.ts';

export function CrewPage({ name }: { name: string }) {
    const crew = data.crews?.find((c) => c.name === name), work = data.work.get(name), lost = data.unread.has(`crew ${name}`), paper = crew?.page_id;
    // Asked again until it comes, and whenever this page has been out of touch. Never once it's closed.
    const again = (ask: () => Promise<unknown>) => { let t = 0, over = false; const go = (next: number) => { ask().catch(() => { if (!over) t = window.setTimeout(go, next, Math.min(30000, next * 2)); }); }; go(2000); return () => { over = true; clearTimeout(t); }; };
    useEffect(() => { void loadParts(); return again(() => loadCrew(name)); }, [name, data.caught]);
    useEffect(() => paper ? again(() => loadPaper(paper)) : undefined, [paper, data.caught]);
    // Given another name while you look: the page goes with it.
    const id = useRef<string>(undefined), now = !crew && id.current ? data.crews?.find((c) => c.id === id.current)?.name : undefined;
    if (crew) id.current = crew.id;
    useEffect(() => { if (now) { screen.path = crewPath(now); history.replaceState(history.state, '', screen.path); changed(); } }, [now]);
    // Left open into the next week, a new one begins.
    const [monday, setMonday] = useState(() => weekStart());
    useEffect(() => { const next = new Date(monday); next.setDate(next.getDate() + 7); const t = window.setInterval(() => { if (Date.now() >= +next) { setMonday(weekStart()); loadCrew(name).catch(() => {}); } }, 60_000); return () => clearInterval(t); }, [monday, name]);
    useEffect(() => { data.crew = name; return () => { data.crew = ''; }; }, [name]);
    // No ticket is in front of you here, so no key may be about one.
    current.ids = []; current.fit = []; current.move = (d) => scroll(80 * d);
    return (
        <main className="panel">
            <Bar title=""><button className="quiet crumb" title="Back ( Escape )" onClick={leavePaper}>{called(cameFrom())}</button><span className="note">›</span><span className="crumb">{name}</span><span className="gap" /></Bar>
            <div className="body">{crew ? <Read key={monday} crew={crew} work={work ?? undefined} lost={lost} monday={monday} /> : <div className="empty">{work === null ? <><b>There is no crew called {name}</b><p>It may have another name now, or have been disbanded.</p></> : lost ? <p role="alert">This page could not be loaded. Trying again…</p> : <p className="loading">Loading…</p>}</div>}</div>
        </main>
    );
}
export const link = (path: string, open: () => void) => ({ href: path, onClick: (e: React.MouseEvent) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); open(); } });
const list = (all: React.ReactNode[]) => all.map((x, n) => <span key={n}>{n > 0 && (n === all.length - 1 ? ' and ' : ', ')}{x}</span>);
const Crews = ({ of }: { of: Crew[] }) => <>{list([...of.slice(0, of.length > 4 ? 3 : 4).map((c) => <a className="on" {...link(crewPath(c.name), () => openCrew(c.name))}>{c.name}</a>), ...(of.length > 4 ? [<span title={of.slice(3).map((c) => c.name).join(', ')}>{of.length - 3} more</span>] : [])])}</>;
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const many = (n: number, one: string, more: string) => `${NUMBER[n] ?? n} ${n === 1 ? one : more}`;

function Read({ crew, work, lost, monday }: { crew: Crew; work?: Work; lost: boolean; monday: string }) {
    const scroller = useRef<HTMLDivElement>(null), paper = crew.page_id ? data.papers.get(crew.page_id) : null;
    useLayoutEffect(() => { land(scroller.current!); }, []);
    const see = derive(`crew ${crew.id} ${monday}`, () => { const w = work ?? { started: [], finished: [] }; return { ...asides(data.crews ?? [], crew, goals(data, crew, w)), weeks: byWeek(data, w) }; });
    const says = paper ? plain(opening(paper.content)) : '', persons = crew.people.filter((p) => !p.user?.is_agent), agents = crew.people.length - persons.length;
    return (
        <article className="issue" aria-label={crew.name} data-id={crew.id}><div className="scroll" ref={scroller}><div className="page about-one">
            <div className="two"><div>
                <h1 className="name">{crew.name}</h1>
                {says && <p className="says">{says}</p>}
                {crew.page && <p className="how"><a className="on" {...link(`/next/document/${crew.page.id}`, () => openPaper(crew.page!.id))}>{crew.page.title}</a><span className="note">, how they work</span></p>}
                {lost && <p className="note" role="alert">What they did could not be loaded. Trying again…</p>}
                {!work && !lost ? <p className="note loading">Loading what they did…</p> : work && <section className="goals"><h2>Goals they have tickets in <span className="note">what’s in progress, and the latest finished</span></h2>
                    {!see.own.length && <p className="note">{crew.people.length ? `Nothing in progress, and nothing finished since ${day(weeks()[0])}.` : 'Nobody is in this crew yet.'}</p>}
                    <Some of={see.own} most={6}>{(g) => <One key={g.epic?.id ?? 'none'} g={g} crew={crew} />}</Some>
                    <Some of={see.aside} most={3}>{(a) => <p key={a.goal.epic!.id} className="note aside"><Name id={a.who}>{who(a.who)}</Name>, also in <Crews of={a.crews} />, has tickets in <On issue={a.goal.epic!} /> too.</p>}</Some></section>}
            </div><div>
                <section className="kids people"><h2>Who’s in it <span className="note">{[agents && many(agents, 'agent', 'agents'), persons.length && many(persons.length, 'person', 'people')].filter(Boolean).join(' and ')}</span></h2>
                    {crew.people.map((p) => { const parts = data.parts.filter((x) => x.user_id === p.user_id && x.rule && x.here), also = alsoIn(data.crews ?? [], p.user_id, crew.id), name = p.user?.name ?? who(p.user_id);
                        return <div key={p.user_id} className="member"><Face id={p.user_id} size={28} /><div><p><b><Name id={p.user_id}>{name}</Name></b>{parts.length > 0 && <> looks after {list(parts.map((x) => <>{x.rule}{data.projects.length > 1 && <span className="note"> in {data.projects.find((y) => y.id === x.project_id)?.name}</span>}</>))}</>}</p>
                            {also.length > 0 && <p className="note">also in <Crews of={also} /></p>}{!p.handle && <p className="note">No longer on this team</p>}</div></div>; })}
                    {!crew.people.length && <p className="note">Nobody yet.</p>}</section>
                {/* Never of one: a crew's pace isn't anybody's own. */}
                {work && crew.people.length > 1 && <Chart weeks={see.weeks} people={crew.people.length} />}
            </div></div>
        </div></div></article>
    );
}
const On = ({ issue: i }: { issue: Issue }) => <a className="on" {...link(pathOf(i), () => openIssue(i.id))}>{i.title}</a>;

/** One goal: how far it is, what they have under way in it, and what they finished last. */
function One({ g, crew }: { g: Goal; crew: Crew }) {
    const p = g.epic && data.projects.find((x) => x.id === g.epic!.project_id), /** Of a goal that's finished, only the last weeks were asked for. And no count of one's own. */ ours = g.epic && isOpen(g.epic) && crew.people.length > 1 ? g.did.length : null, [every, setEvery] = useState(false);
    const doing = every ? g.doing : g.doing.slice(0, 5), did = every ? g.did : g.did.slice(0, 2), rest = g.doing.length + g.did.length - doing.length - did.length;
    const ids = [...doing.map((d) => d.issue.id), ...did.map((d) => d.issue.id)], open = (id: string) => openIssue(id, { ids, title: `${crew.name}, ${g.epic?.title ?? 'under no goal'}` });
    return (
        <section className="goal">
            <h3>{g.epic ? <On issue={g.epic} /> : 'Under no goal'}{p && <span className="of"><i style={{ background: p.color }} />{p.name}</span>}<span className="gap" />
                {g.epic && <span className="note">{g.done} of {g.of} {g.of === 1 ? 'ticket' : 'tickets'} finished{g.done > 0 && ours !== null && `, ${ours >= g.done ? 'all' : ours || 'none'} by this crew`}</span>}</h3>
            {g.epic && <div className="far" aria-hidden><i style={{ width: `${g.of ? g.done / g.of * 100 : 0}%` }} /></div>}
            {doing.map((d) => <button key={d.issue.id} className="kid" onClick={() => open(d.issue.id)}><Face id={d.who} size={20} /><span className="title">{d.issue.title}</span><span className="gap" />{d.start && <span className="note">{d.start.user_id ? `${who(d.start.user_id)} started it` : 'Started'} {day(d.start.at)}</span>}</button>)}
            {did.map((d) => <button key={d.issue.id} className="kid did-it" onClick={() => open(d.issue.id)}><Icon is="check" c="var(--done)" /><span className="title">{d.issue.title}</span><span className="gap" /><span className="note">{who(d.user_id)} finished it {day(d.at)}{d.approved_by.length > 0 && `, ${d.approved_by.map((x) => who(x)).join(' and ')} approved it`}</span></button>)}
            {(rest > 0 || every) && <button className="quiet" onClick={() => setEvery(!every)}>{every ? 'Show fewer' : `Show ${rest} more`}</button>}
        </section>
    );
}

/** The crew together, never one of them. This week isn't over, and looks it. */
function Chart({ weeks, people }: { weeks: { from: string; n: number }[]; people: number }) {
    const most = Math.max(1, ...weeks.map((w) => w.n)), last = weeks.length - 1;
    return (
        <section className="kids"><h2 className="over">Tickets they finished each week</h2>
            <ol className="weeks">{weeks.map((w, n) => <li key={w.from} title={n === last ? `Since ${day(w.from)}: ${w.n} so far` : `Week of ${day(w.from)}: ${w.n}`}>
                <span className="n">{w.n}</span><i data-now={n === last || undefined} style={{ height: w.n / most * 84 }} /><small>{n === last ? 'so far' : n % 2 ? '' : day(w.from)}</small></li>)}</ol>
            <p className="note">Every ticket these {NUMBER[people] ?? people} finished, whatever it was for.</p>
        </section>
    );
}
