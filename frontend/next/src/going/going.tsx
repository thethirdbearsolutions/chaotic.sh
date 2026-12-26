/** A project's front page: is the work going where you asked, and what can you do about it if it isn't? */
import { useEffect, useRef, useState } from 'react';
import { current, type Command } from '../commands.tsx';
import { act, activeSprint, change, changed, data, toast, useData } from '../data.ts';
import { Who, openPerson, worded } from '../crew/crew.tsx';
import { everyone, floor, wanting, watch } from '../crew/floor.ts';
import { Bar } from '../list.tsx';
import { go, openIssue, project, screen, where } from '../screen.ts';
import type { Issue } from '../types.ts';
import { Face, Icon, Keys, PriorityIcon } from '../ui.tsx';
import { count, lasting, points, when } from '../words.ts';
import { live, things } from '../sprint/live.ts';
import { SPANS, around, gaps, left, lookAt, sum, worth, type Look, type Piece, type Span } from './look.ts';

const state = { span: 'week' as Span, focus: null as string | null, /** Found by agents, and you said to carry on. The server has no word for it yet. */ adopted: new Set<string>() };
const look = (span = state.span) => lookAt({ issues: data.issues.values(), isAgent: (id, as) => !!id && (data.known.get(id)?.is_agent ?? !!as?.is_agent), adopted: state.adopted, now: Date.now(), sized: project()!.default_sprint_budget != null }, project()!.id, span);
const called = (p: Piece) => p.epic?.title ?? (p.asked ? 'One-off things' : 'Odds and ends');
const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const much = (l: Look, n: number) => (l.sized ? points(n) : things(n));
/** Who filed it: you, if you're the only person here. */
const filers = () => ([...data.people.values()].filter((p) => !p.is_agent).length > 1 ? 'People' : 'You');
/** What happens when the sprint is full, which depends on what this project asks for then. */
function whenFull(id: string) {
    const rites = live.rituals.get(id) ?? [], n = rites.length === 1 ? 'one question' : `${worded(rites.length).toLowerCase()} questions`;
    return !rites.length ? 'then it closes and the next one opens' : data.projects.find((p) => p.id === id)?.limbo_room ? 'then everybody pauses and you look back together' : `then work stops until ${n} ${rites.length === 1 ? 'is' : 'are'} answered${rites.some((r) => r.approval_mode === 'review') ? '' : ', which agents can do'}`;
}
const during = { day: 'the last 24 hours', week: 'the last 7 days', month: 'the last 30 days' };

/** The one or two things that took most of it. Nothing, if it went on many. */
function mostly(l: Look): string[] {
    const asked = l.verdict !== 'drift', all = sum(asked ? l.asked : l.found), by = l.pieces.filter((p) => p.asked === asked && p.done.length).sort((a, b) => sum(b.done) - sum(a.done)), name = (p: Piece) => (p.epic ? called(p) : called(p).toLowerCase());
    for (const n of [1, 2]) if (by.length > n - 1 && by.slice(0, n).reduce((t, p) => t + sum(p.done), 0) > all / 2) return by.slice(0, n).map(name);
    return [];
}
const HEAD = { yours: 'Going well, and mostly what you asked for', half: 'Only about half is what you asked for', drift: 'Drifting: most of it isn’t what you asked for', quiet: '' };
/** The answer in a sentence, and what's behind it in one or two more. Work that has stopped says so first, however well it went before. */
export function say(l: Look, name: string, idle: boolean, before: Look = l, asking: string[] = []): { head: string; more: string } {
    const total = sum(before.asked) + sum(before.found), all = sum(before.asked) === total, most = mostly(before);
    const none = l.waiting.length ? ` Nobody has started ${list(l.waiting.slice(0, 2).map(called))}.` : '';
    if (!l.last) return { head: 'Nothing has been finished yet', more: `${idle ? `Nobody is at work on the ${name}.` : `${worded(l.doing.length)} ${l.doing.length === 1 ? 'thing is' : 'things are'} under way.`}${none}` };
    const who = filers(), mine = sum(before.asked), theirs = total - mine;
    const of = `${all ? `All ${much(l, total)}` : `${before.verdict === 'drift' ? 'only ' : ''}${sum(before.asked)} of ${much(l, total)}`} finished in ${during[before.span]} ${all || sum(before.asked) !== 1 ? 'were' : 'was'} for things you asked for`;
    const plainly = l !== before || idle && l.verdict === 'quiet' ? `${much(l, total)} finished in ${during[before.span]}: ${mine} filed by ${who === 'You' ? 'you' : 'people'}, ${theirs} by agents.` : !theirs ? `${who} filed all of them.` : !mine ? 'Agents filed all of them.' : `${who} filed ${mine} of them, and agents filed ${theirs}.`;
    const why = !total ? '' : !l.goals ? plainly : before.verdict === 'drift' ? `${of}. The rest agents found for themselves${most.length ? `, mostly ${list(most)}` : ''}.` : `${of}${most.length ? `, mostly ${list(most)}` : ''}.`, cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
    const long = l.now - Date.parse(l.last.completed_at!) > 30 * 36e5, need = asking.length ? ` ${list(asking)} ${asking.length === 1 ? 'is' : 'are'} waiting on you.` : '';
    if (idle && (long || l.verdict === 'quiet')) return { head: `Stopped for ${lasting(l.last.completed_at!)}`, more: `Nobody is at work on the ${name}.${need}${none}${why && ` Before it stopped, ${why.replace(/^All/, 'all')}`}` };
    if (long || l.verdict === 'quiet') return { head: `Nothing finished for ${lasting(l.last.completed_at!)}`, more: `${worded(l.doing.length)} ${l.doing.length === 1 ? 'thing is' : 'things are'} under way.${need}${none}${why && ` ${cap(why)}`}` };
    const idling = l.verdict === 'drift' ? l.pieces.filter((p) => p.asked && p.epic && p.before && p.todo.length && !p.doing.length && !p.done.length).slice(0, 2).map(called) : [];
    if (!l.goals) return { head: `${much(l, total)} finished in ${during[l.span]}${l.urgent.length ? `, but ${l.urgent.length === 1 ? 'something urgent has nobody on it' : `${l.urgent.length} urgent things have nobody on them`}` : ''}`, more: cap(why) };
    const head = all ? 'Going well, and all of it is what you asked for' : HEAD[l.verdict];
    return { head: l.urgent.length && l.verdict === 'yours' ? `Going well, except ${l.urgent.length === 1 ? 'something urgent has nobody on it' : `${l.urgent.length} urgent things have nobody on them`}` : head, more: `${cap(why)}${idling.length ? ` Nobody is on ${list(idling)}, which you did ask for.` : ''}${none}` };
}

export function GoingPage() {
    useData();
    useEffect(watch, [data.ready]);
    const p = project(), told = p && look(), l = told && around(told, look), sprint = p && activeSprint(p.id), pieces = l ? inOrder(l) : [];
    current.ids = []; current.title = p?.name ?? '';
    current.move = (d) => { const side = pieces.filter((x) => x.asked === (pieces.find((y) => y.id === state.focus)?.asked ?? true)), n = side.findIndex((x) => x.id === state.focus); state.focus = side[Math.max(0, Math.min(side.length - 1, n + d))]?.id ?? null; changed(); };
    current.stride = (d) => { const to = pieces.find((x) => x.asked === d < 0); if (to) { state.focus = to.id; changed(); } };
    if (!p || !l) return <main className="panel"><Bar title="How it’s going" /></main>;
    const eye = wanting().filter((s) => (s.issue?.project_id ?? live.rooms.get(s.ask?.paper ?? '')?.project_id) === p.id), idle = ![...everyone().values()].some((s) => s.on?.project_id === p.id), words = say(told!, p.name, idle, l, eye.filter((s) => s.is === 'asks').map((s) => s.name));
    const sides = l.goals ? ['You asked for', 'They found for themselves'] : [`${filers()} filed`, 'Agents filed'];
    const side = (asked: boolean) => pieces.filter((x) => x.asked === asked);
    return (
        <main className="panel">
            <Bar title={`How the ${p.name} is going`}><span className="gap" /><div className="tabs" role="group" aria-label="How far back">{(Object.keys(SPANS) as Span[]).map((s) => <button key={s} aria-current={s === state.span || undefined} onClick={() => { state.span = s; changed(); }}>{SPANS[s].name}</button>)}</div></Bar>
            <div className="body"><div className="going">
                <h2 data-is={told!.verdict}>{words.head}</h2>
                <p className="lede">{words.more}</p>
                {l.urgent.length > 0 && <div className="urgent" aria-label="Urgent, and nobody has it">{l.urgent.slice(0, 3).map((i) => <p key={i.id}><PriorityIcon is="urgent" /><button className="name-of" onClick={() => openIssue(i.id)}>{i.title}</button><span className="note">urgent, filed {lasting(i.created_at)} ago, and nobody has it</span><span className="gap" /><button className="give" onClick={() => next(i)}>{free(i) ? `Give it to ${free(i)!.name}` : 'Put it next'}</button></p>)}</div>}
                {sprint && (sprint.limbo || sprint.budget) && (sprint.limbo
                    ? <button className="strip" data-warn onClick={() => go(`/next/${p.key}/sprint`)}><Icon is="sprint" /><b>{sprint.name} is full, and everything has paused.</b><span>Nothing can start or finish until its questions are answered.</span><Icon is="right" /></button>
                    : <button className="strip" onClick={() => go(`/next/${p.key}/sprint`)}><Icon is="sprint" /><b>{sprint.name}</b><><span className="meter" role="img" aria-label={`${sprint.points_spent} of ${sprint.budget!} points`}><i style={{ width: `${Math.min(100, (100 * sprint.points_spent) / sprint.budget!)}%` }} /></span><span>{sprint.points_spent} of {points(sprint.budget!)}{sprint.points_spent > sprint.budget! ? ', so it has to close before anything else can finish' : `. ${sprint.budget! - sprint.points_spent} more, ${whenFull(p.id)}`}</span></><Icon is="right" /></button>)}
                {eye.length > 0 && <p className="eye">{eye.map((s) => <button key={s.id} data-is={s.is} onClick={() => openPerson(s.id)}><Who s={s} size={16} />{s.name} {s.is === 'asks' ? 'is waiting on you' : 'stopped halfway'}</button>)}</p>}
                {told !== l && <p className="other"><b>{during[l.span].replace('the last', 'The last')}</b>, because nothing was finished in {during[told!.span]}</p>}
                <Chart l={l} />
                <div className="sides">
                    {[true, false].map((asked) => <section key={String(asked)} aria-label={sides[+!asked]}>
                        <h3><i data-side={asked ? 'asked' : 'found'} />{sides[+!asked]}<span className="note">{much(l, sum(asked ? l.asked : l.found))}</span></h3>
                        {side(asked).map((x) => <PieceRow key={x.id} p={x} l={l} />)}
                        {!side(asked).length && <p className="note">{asked && l.goals ? 'Nothing is open. File an epic, and it shows here.' : 'Nothing.'}</p>}
                    </section>)}
                </div>
                <p className="note foot">{l.goals ? 'Asked for means a person filed it, or made the epic (the bigger goal) it’s for.' : 'Agents often file what you told them to, so this can’t say what was asked for. Put work under an epic (a bigger goal) that a person made, and it can.'}{l.sized && ' Points are how big a job is: 1 is small, 8 is large.'}</p>
            </div></div>
        </main>
    );
}
const inOrder = (l: Look) => [...l.pieces.filter((p) => p.asked), ...l.pieces.filter((p) => !p.asked)];

function PieceRow({ p, l }: { p: Piece; l: Look }) {
    const { span } = l, few = l.goals ? 3 : 6, points = (n: number) => much(l, n);
    const who = [...new Set([...p.doing, ...p.done].map((i) => i.assignee_id).filter(Boolean) as string[])].slice(0, 4), still = !p.done.length && !p.doing.length, size = Math.max(1, p.before + sum(p.done) + sum(p.doing) + sum(p.todo));
    const facts = [p.epic ? `${p.before + sum(p.done)} of ${points(size)} done${p.done.length ? `, ${sum(p.done)} in ${during[span]}` : ''}` : l.goals && p.done.length && `${points(sum(p.done))} done`, p.doing.length && `${points(sum(p.doing))} under way`, p.todo.length && !still && (left(p) ? 'the rest left for later' : !p.epic && `${points(sum(p.todo))} not started`)].filter(Boolean).join(', ');
    // You put it next: somebody has it and hasn't begun.
    const next = still ? p.todo.find((i) => i.status === 'todo' && i.priority === 'urgent' && i.assignee_id && data.known.get(i.assignee_id)?.is_agent) : undefined;
    const [all, setAll] = useState(false);
    const box = useRef<HTMLDivElement>(null), on = p.id === state.focus;
    useEffect(() => { if (on) box.current?.scrollIntoView({ block: 'nearest' }); }, [on]);
    return (
        <div ref={box} className="piece" data-focus={on || undefined} data-still={still || undefined} onMouseEnter={() => { if (state.focus !== p.id) { state.focus = p.id; changed(); } }}>
            {l.goals && <button className="what" onClick={() => p.epic && openIssue(p.epic.id)}><b>{called(p)}</b><span className="faces">{who.map((id) => <Face key={id} id={id} size={16} />)}</span></button>}
            {p.epic && <span className="amount" data-side={p.asked ? 'asked' : 'found'} role="img" aria-label={`${Math.round((100 * (p.before + sum(p.done))) / size)}% done`} title={`${p.before + sum(p.done)} of ${points(size)} done${p.before && p.done.length ? `, ${sum(p.done)} of them lately` : ''}`}><i data-before style={{ width: `${(100 * p.before) / size}%` }} /><i style={{ width: `${(100 * sum(p.done)) / size}%` }} /></span>}
            {p.done.length > 0 && <ul className="latest">{p.done.slice(0, all ? undefined : few).map((i) => <li key={i.id}><button onClick={() => openIssue(i.id)}><Icon is="check" /><span>{i.title}</span><time>{when(i.completed_at!)}</time></button></li>)}{p.done.length > few && <li><button className="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : `and ${p.done.length - few} more`}</button></li>}</ul>}
            <p>{!still ? facts : next ? `${data.known.get(next.assignee_id!)!.name} has the next of it: “${next.title}”.` : p.before ? `${p.before} of ${points(size)} done, and nobody is on it now.` : `Nobody has started. You asked ${lasting(p.epic!.created_at)} ago.`}</p>
            {!p.asked && p.epic?.description && <p className="reason">{p.epic.description}</p>}
            {p.asked && p.epic && p.todo.length > 0 && !p.doing.length && !next && <div className="answers" data-quiet={!still || undefined}><button onClick={() => putNext(p)}>Put this next <Keys of="going-next" /></button></div>}
            {!p.asked && p.epic && !left(p) && <div className="answers"><button title="From now on it counts as something you asked for" onClick={() => carryOn(p)}>Carry on <Keys of="going-yes" /></button><button title="What’s under way gets finished, and the rest goes to the backlog" onClick={() => enough(p)}>That’s enough <Keys of="going-no" /></button>{p.todo.length > 0 && <span className="note">leaves the last {points(sum(p.todo))} for later</span>}</div>}
        </div>
    );
}

// ---- what you can do about it --------------------------------------------------------
const RANK = { urgent: 0, high: 1, medium: 2, low: 3, no_priority: 4 };
/** The first of it goes to somebody who's here and has nothing on, one of the crew who know this project if there is one. */
function putNext(p: Piece) {
    next([...p.todo].sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.number - b.number)[0]);
}
/** Whoever is here with nothing on: one of those who look after this project, if there is one. */
function free(first: Issue) {
    const knows = new Set(floor.owners.filter((o) => o.project_id === first.project_id).map((o) => o.user_id));
    return [...everyone().values()].filter((s) => s.is === 'rests' && s.hears === 'now').sort((a, b) => +knows.has(b.id) - +knows.has(a.id) || a.name.localeCompare(b.name))[0];
}
function next(first: Issue) {
    const to = free(first);
    change([first.id], { status: 'todo', priority: 'urgent', ...(to ? { assignee_id: to.id } : {}) }, to ? `is next, and ${to.name} has it` : 'is next', true, undefined, to ? `“${first.title}”. ${to.name} was resting, and is listening now.` : `“${first.title}”. Nobody free is listening, so whoever is here next takes it.`);
}
function carryOn(p: Piece) { state.adopted.add(p.id); state.focus = p.id; changed(); toast(`${called(p)} counts as asked for now`); }
function enough(p: Piece) {
    const label = `Enough of “${called(p)}”`;
    act(label, [{ kind: 'comment', make: { issue_id: p.epic!.id, content: 'That’s enough of this for now. Finish what’s under way, and leave the rest.' }, line: `issue:${p.epic!.id}` }, ...p.todo.map((i) => ({ kind: 'issue', ref: i.id, set: { status: 'backlog' as const, assignee_id: null } }))], true,
        `They’re told.${p.todo.length ? ` ${count(p.todo.length, 'ticket')} not started ${p.todo.length === 1 ? 'goes' : 'go'} to the backlog.` : ''}${p.doing.length ? ' What’s under way gets finished.' : ''}`);
}
const focused = () => (where().view === 'going' && !screen.draft && project() ? around(look(), look).pieces.find((p) => p.id === state.focus) : undefined);
const turn = (d: number) => { const all = Object.keys(SPANS) as Span[]; state.span = all[Math.max(0, Math.min(2, all.indexOf(state.span) + d))]; changed(); };
const there = () => where().view === 'going' && !screen.draft;
export const GOING: Command[] = [
    { id: 'going', title: 'How it’s going', keys: ['g h', '3'], section: 'Go to', icon: <Icon is="going" />, run: () => go(`/next/${project()?.key}/going`) },
    { id: 'going-next', title: 'Put this next', keys: ['p'], section: 'How it’s going', icon: <Icon is="up" />, line: 'put next', when: () => { const p = focused(); return !!p?.asked && !!p.epic && p.todo.length > 0; }, run: () => putNext(focused()!) },
    { id: 'going-yes', title: 'Tell them to carry on', keys: ['y'], section: 'How it’s going', icon: <Icon is="check" />, line: 'carry on', when: () => { const p = focused(); return !!p?.epic && !p.asked && !left(p); }, run: () => carryOn(focused()!) },
    { id: 'going-no', title: 'Tell them that’s enough', keys: ['n'], section: 'How it’s going', icon: <Icon is="x" />, line: 'that’s enough', when: () => { const p = focused(); return !!p?.epic && !p.asked && !left(p); }, run: () => enough(focused()!) },
    { id: 'going-open', title: 'Open it', keys: ['enter', 'o'], section: 'How it’s going', hide: true, line: 'open', when: () => !!focused()?.epic, run: () => openIssue(focused()!.epic!.id) },
    { id: 'going-back', title: 'Look less far back', keys: ['<'], section: 'How it’s going', line: 'less far back', when: () => there() && state.span !== 'day', run: () => turn(-1) },
    { id: 'going-more', title: 'Look further back', keys: ['>'], section: 'How it’s going', line: 'further back', when: () => there() && state.span !== 'month', run: () => turn(1) },
];

// ---- the picture ------------------------------------------------------------------------
const TIME = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }), DAY = new Intl.DateTimeFormat('en', { weekday: 'short' }), DATE = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
/** What got finished, as it happened: what you asked for above the line, what they found below. A gap is a gap. */
function Chart({ l }: { l: Look }) {
    const points = (n: number) => much(l, n), named = l.goals ? ['You asked for', 'They found'] : [`${filers()} filed`, 'Agents filed'];
    const [on, setOn] = useState<number | null>(null), top = Math.max(4, ...l.bars.flatMap((b) => [sum(b.asked), sum(b.found)])), b = on == null ? null : l.bars[on];
    const tallest = Math.max(...l.bars.flatMap((x) => [sum(x.asked), sum(x.found)]));
    const part = (list: Issue[], name: string) => list.length > 0 && <><b>{points(sum(list))} {name}</b>{list.slice(0, 5).map((i) => <span key={i.id}>{i.title}{l.sized && <em>{worth(i)}</em>}</span>)}{list.length > 5 && <span>and {list.length - 5} more</span>}</>;
    // A day is named under its own middle, a date under each fifth.
    const labels = l.span === 'day' ? Array.from({ length: 6 }, (_, n) => { const d = new Date(l.from); d.setHours(d.getHours() + 1, 0, 0, 0); d.setHours(Math.ceil(d.getHours() / 4) * 4 + n * 4); return [+d, TIME.format(d)] as const; })
        : Array.from({ length: l.span === 'week' ? 8 : 6 }, (_, n) => { const d = new Date(l.from); d.setHours(l.span === 'week' ? 12 : 0, 0, 0, 0); d.setDate(d.getDate() + n * (l.span === 'week' ? 1 : 5) + (l.span === 'week' ? 0 : 1)); return [+d, (l.span === 'week' ? DAY : DATE).format(d)] as const; }).filter(([t]) => t >= l.from && t <= l.now);
    const x = (t: number) => (100 * (t - l.from)) / (l.now - l.from);
    return (
        <figure className="flow" data-span={l.span} aria-label={`${l.sized ? 'Points' : 'Things'} finished over ${during[l.span]}: ${named[0]} ${sum(l.asked)}, ${named[1]} ${sum(l.found)}`} onMouseLeave={() => setOn(null)}>
            <div className="plot">
                <span className="side-of" data-side="asked">{named[0]}</span><span className="side-of" data-side="found">{named[1]}</span>{tallest > 0 && <span className="side-of" data-side="span">Tallest bar: {points(tallest)}</span>}
                {l.bars.map((x, n) => <span key={n} className="bar-of" data-on={n === on || undefined} onMouseEnter={() => setOn(x.asked.length || x.found.length ? n : null)}>
                    <span><i data-side="asked" style={{ height: `${(100 * sum(x.asked)) / top}%` }} /></span><span><i data-side="found" style={{ height: `${(100 * sum(x.found)) / top}%` }} /></span>
                </span>)}
                {gaps(l).map(([a, z]) => <span key={a} className="none" style={{ left: `${x(a)}%`, width: `${x(z) - x(a)}%` }}>nothing finished</span>)}
                {b && <div className="tip float" data-far={on! > l.bars.length / 2 || undefined} style={on! > l.bars.length / 2 ? { right: `${100 - x(b.from) + 1}%` } : { left: `${x(b.to) + 1}%` }}><small>{l.span === 'month' ? DATE.format(b.from) : `${l.span === 'week' ? `${DAY.format(b.from)} ` : ''}${TIME.format(b.from)} to ${TIME.format(b.to)}`}</small>{part(b.asked, named[0].toLowerCase())}{part(b.found, named[1].toLowerCase())}</div>}
            </div>
            <div className="days">{labels.map(([t, name]) => <span key={t} style={{ left: `${x(t)}%` }}>{name}</span>)}</div>
        </figure>
    );
}
