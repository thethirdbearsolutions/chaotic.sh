/**
 * Idea 4. What got finished, day by day, and that's all there has to be. Each
 * thing a project sets up adds its own piece: a budget adds the line it fills
 * to, epics the colour, rituals the pause, and a room the conversation.
 */
import { useEffect, useState } from 'react';
import { changed, data } from '../data.ts';
import { Face } from '../ui.tsx';
import { points } from '../words.ts';
import { at, clock, costOf, dayName, paint, span, things, type Piece } from './live.ts';
import { Answers, Ender, Legend, Promise_, enter, explain, focusOn, headline, openPiece, type Look, type Past } from './parts.tsx';
import { Here, Questions, Talk } from './talk.tsx';

const DAY = 864e5, FEW = 6;
export interface Day { key: string; at: number; pieces: Piece[]; /** The sprint that ended before any of this day's, so it's said above them. */ sprint: string }
const cache = new WeakMap<Look, Day[]>();
/** Newest first. A day in which a sprint ended is two, one on each side of it. */
export function inDays(l: Look): Day[] {
    const had = cache.get(l); if (had) return had;
    const out: Day[] = [];
    for (const { s, pieces } of [{ s: l.s, pieces: l.pieces }, ...[...l.past].reverse()]) for (const p of [...pieces].reverse()) {
        const d = out.at(-1), key = `${s.id} ${new Date(p.at).toDateString()}`;
        if (d?.key === key) d.pieces.push(p); else out.push({ key, at: p.at, pieces: [p], sprint: s.id });
    }
    cache.set(l, out); return out;
}
const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const total = (all: Piece[]) => all.reduce((n, p) => n + p.points, 0);
/** How long a day's bar is. With nothing to fill, a thing's a thing: most have no size, and one that has isn't more. */
const long = (l: Look, all: Piece[]) => (l.budget === null ? all.length : total(all));
const start = (t: number) => new Date(t).setHours(0, 0, 0, 0);

/** Without a budget, what matters is what happened lately. */
function Lately({ l }: { l: Look }) {
    const all = l.pieces, week = all.filter((p) => p.at > Date.now() - 7 * DAY), last = all.at(-1), by = [...new Set((week.length ? week : all).map((p) => p.byName))];
    const names = by.length > 4 ? `${by.length} people and agents` : by.length > 1 ? `${by.slice(0, -1).join(', ')} and ${by.at(-1)}` : by[0];
    return <div><h1>{!last ? 'Nothing is finished yet' : week.length ? `${cap(things(week.length))} finished in the last 7 days` : 'Nothing finished in the last 7 days'}</h1>
        <p>{last ? <>{week.length ? `By ${names}. ` : ''}The last was “{last.title}”, {span(Date.now() - last.at)} ago.</> : 'What gets finished is listed here, day by day.'}</p></div>;
}
/** What's under way and would still fit, taken in order. */
const fits = (l: Look) => { let up = l.spent; return l.stopped || l.budget === null ? [] : l.coming.flatMap((i) => { const k = i.estimate ?? 1; if (up + k > l.budget!) return []; up += k; return [{ i, k }]; }); };
function Meter({ l, on }: { l: Look; on: string | null }) {
    const budget = l.budget!, whole = Math.max(budget, l.spent), pc = (n: number) => `${(n / whole) * 100}%`, soon = fits(l);
    return (
        <div className="gauge" data-over={l.over || undefined}>
            <div className="fill">{l.pieces.map((p) => <button key={p.id} aria-label={p.title} data-on={p.id === at().focus || undefined} data-off={(on !== null && on !== p.goal.id) || undefined} style={{ width: pc(p.points), background: paint(p.goal) }} onMouseEnter={() => { focusOn(p.id); changed(); }} onClick={() => openPiece(p.id)} />)}
                {soon.map(({ i, k }) => <button key={i.id} className="soon" aria-label={i.title} title={`${i.title}, under way`} style={{ width: pc(k) }} onClick={() => openPiece(i.id)} />)}
                <i style={{ left: pc(budget) }} /></div>
            <p><span>{l.s.name}: {l.spent} of {points(budget)}</span>{soon.length > 0 && <span className="key"><u />under way, and would fit</span>}</p>
        </div>
    );
}
function Doing({ l }: { l: Look }) {
    const [all, setAll] = useState(false), show = all ? l.coming : l.coming.slice(0, FEW), fit = new Set(fits(l).map((x) => x.i.id));
    const held = l.stopped || l.over, note = (i: Look['coming'][number]) => [l.meant.has(i.id) ? 'we said we’d fix this first' : i.status === 'in_review' ? (data.waiting.get(i.id)?.length ? 'waiting for approval' : 'being looked over') : '', l.budget === null ? '' : costOf(l.s.project_id, i.estimate), l.budget === null || held || fit.has(i.id) ? '' : 'would go over'].filter(Boolean).join(', ');
    if (!l.coming.length) return null;
    return <section className="oneday"><header><b>Under way</b><span>{things(l.coming.length)}{held && `. They can’t be finished until ${l.next} opens`}</span></header><div><ul>{show.map((i) => <li key={i.id}><button onClick={() => openPiece(i.id)}><Face id={i.assignee_id} size={18} /><b>{i.title}</b><small>{note(i)}</small></button></li>)}</ul>
        {l.coming.length > FEW && <button className="others quiet" onClick={() => setAll(!all)}>{all ? 'Fewer' : `${l.coming.length - FEW} more`}</button>}</div></section>;
}
function OneDay({ d, most, on, l }: { d: Day; most: number; on: string | null; l: Look }) {
    const [all, setAll] = useState(false), focus = at().focus, inIt = d.pieces.some((p) => p.id === focus), sized = d.pieces.some((p) => p.size);
    // On a busy day, the biggest by name, in the order they happened.
    const big = new Set([...d.pieces].sort((a, b) => b.points - a.points).slice(0, FEW).map((p) => p.id)), few = d.pieces.length > FEW + 2 && !all, show = few ? d.pieces.filter((p) => big.has(p.id) || p.id === focus) : d.pieces;
    useEffect(() => { if (inIt) document.querySelector(`.daily [data-id="${focus}"]`)?.scrollIntoView({ block: 'nearest' }); }, [focus]);
    return (
        <section className="oneday"><header><b>{cap(dayName(d.at))}</b><span>{things(d.pieces.length)}{sized && l.budget !== null ? `, ${points(total(d.pieces))}` : ''}</span></header>
            <div><div className="bits" style={{ width: `${(long(l, d.pieces) / most) * 100}%` }} aria-hidden>{d.pieces.map((p) => <i key={p.id} data-on={p.id === focus || undefined} data-off={(on !== null && on !== p.goal.id) || undefined} style={{ flexGrow: long(l, [p]), background: paint(p.goal) }} onMouseEnter={() => { focusOn(p.id); changed(); }} />)}</div>
                <ul data-two={show.length > 8 || undefined}>{show.map((p) => <li key={p.id} data-id={p.id} data-focus={p.id === focus || undefined} data-off={(on !== null && on !== p.goal.id) || undefined}><button onMouseEnter={() => { focusOn(p.id); changed(); }} onClick={() => openPiece(p.id)}><Face id={p.by} size={18} />{l.goals && <i style={{ background: paint(p.goal) }} />}<b>{p.title}</b><small>{l.budget !== null ? `${costOf(l.s.project_id, p.size ? p.points : null)}, ` : ''}{clock(p.at)}</small></button></li>)}</ul>
                {d.pieces.length > FEW + 2 && <button className="others quiet" onClick={() => setAll(!all)}>{all ? 'Only the biggest' : `${d.pieces.length - show.length} more that day`}</button>}</div></section>
    );
}
/** Where one sprint ended and the next began. What's in it depends on what they stopped for. */
function Ended({ p, last }: { p: Past; last: boolean }) {
    return (
        <section className="sprint-end"><header><b>{p.s.name} ended</b><span>{p.s.budget !== null ? `${p.s.points_spent} of ${points(p.s.budget)}` : things(p.pieces.length)}</span></header>
            {p.room && <div><button className="line" onClick={() => enter(p.room!)}>“{p.line}”</button>{p.meant.map((m) => <Promise_ key={m.issue.id} m={m} now={last} />)}</div>}
            {!p.room && p.answers.length > 0 && <div><Answers of={p} /></div>}</section>
    );
}
export function Days({ l }: { l: Look }) {
    const [on, setOn] = useState<string | null>(null), [far, setFar] = useState(false), days = inDays(l), most = Math.max(...days.map((d) => long(l, d.pieces)), 1), room = l.stopped ? l.room : undefined;
    const upto = far ? days : days.filter((d) => d.sprint === l.s.id || d.sprint === l.past.at(-1)?.s.id);
    const list = upto.flatMap((d, n) => {
        const before = upto[n - 1], ended = d.sprint !== (before?.sprint ?? l.s.id) && l.past.find((p) => p.s.id === d.sprint), quiet = Math.round((start(before?.at ?? Date.now()) - start(d.at)) / DAY) - 1;
        return [quiet > 0 && <p key={`${d.key}q`} className="quiet-days">{quiet === 1 ? 'A quiet day' : `Nothing for ${quiet} days`}</p>, ended && <Ended key={`${d.key}e`} p={ended} last={ended === l.past.at(-1)} />, <OneDay key={d.key} d={d} most={most} on={on} l={l} />];
    });
    const page = (
        <div className="daily">
            <header className="s-head" data-full={l.over || undefined}>{l.budget === null && !l.stopped ? <Lately l={l} /> : <div><h1>{headline(l)}</h1><p>{explain(l)}</p></div>}<Ender l={l} /></header>
            {l.budget !== null && <Meter l={l} on={on} />}
            {l.goals && l.pieces.length > 0 && <Legend pieces={l.pieces} on={on} set={setOn} />}
            {l.stopped && <Questions room={l.room} asked={l.asked} next={l.next} />}
            <Doing l={l} />
            {list}
            {upto.length < days.length && <button className="older" onClick={() => setFar(true)}>Earlier sprints</button>}
        </div>
    );
    if (!room) return page;
    return <div className="g-pause d-pause">{page}<div className="g-right"><header className="t-head"><b>What’s being said</b><Here room={room} /></header><Talk room={room} asked={l.asked} /></div></div>;
}
