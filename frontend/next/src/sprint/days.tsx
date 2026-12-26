/**
 * Idea 4. The shape of the days: a rush, a quiet spell, steady work, and that's
 * all there has to be. Each thing a project sets up adds its own piece: a budget
 * the line it fills to, epics the colour, rituals the pause, and a room the
 * conversation. Tickets are listed only for the day you ask about.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { changed, data } from '../data.ts';
import { lookAt } from '../going/look.ts';
import { screen } from '../screen.ts';
import { Face } from '../ui.tsx';
import { points } from '../words.ts';
import { at, clock, costOf, dayName, paint, span, things, type Piece } from './live.ts';
import { About, Answers, Ender, Legend, Promise_, enter, explain, focusOn, headline, openPiece, type Look, type Past } from './parts.tsx';
import { Here, Questions, Talk } from './talk.tsx';

const DAY = 864e5, WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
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
function Lately({ l, far }: { l: Look; far: boolean }) {
    const all = l.pieces, week = far ? all : all.filter((p) => p.at >= start(Date.now() - 13 * DAY)), last = all.at(-1), by = [...new Set((week.length ? week : all).map((p) => p.byName))];
    const names = by.length > 4 ? `${by.length} people and agents` : by.length > 1 ? `${by.slice(0, -1).join(', ')} and ${by.at(-1)}` : by[0];
    return <div><h1>{!last ? 'Nothing is finished yet' : week.length ? `${cap(things(week.length))} finished ${far ? `since ${dayName(all[0].at)}` : 'in the last 2 weeks'}` : 'Nothing finished in the last 2 weeks'}</h1>
        <p>{last ? <>{week.length ? `By ${names}. ` : ''}The last was “{last.title}”, {span(Date.now() - last.at)} ago.</> : 'What gets finished is listed here, day by day.'}</p></div>;
}
/** What's under way and would still fit, taken in order. */
const fits = (l: Look) => { let up = l.spent; return l.stopped || l.budget === null ? [] : l.coming.flatMap((i) => { const k = i.estimate ?? 1; if (up + k > l.budget!) return []; up += k; return [{ i, k }]; }); };
function Meter({ l, on }: { l: Look; on: string | null }) {
    const budget = l.budget!, whole = Math.max(budget, l.spent), pc = (n: number) => `${(n / whole) * 100}%`, soon = fits(l);
    return (
        <div className="gauge" data-over={l.over || undefined}>
            <div className="fill">{l.pieces.map((p) => <button key={p.id} aria-label={p.title} data-on={p.id === at().focus || undefined} data-off={(on !== null && on !== p.goal.id) || undefined} style={{ width: pc(p.points), background: paint(p.goal) }} onMouseEnter={() => hover(p.id)} onClick={() => openPiece(p.id)} />)}
                {soon.map(({ i, k }) => <button key={i.id} className="soon" aria-label={i.title} title={`${i.title}, under way`} style={{ width: pc(k) }} onClick={() => openPiece(i.id)} />)}
                <i style={{ left: pc(budget) }} /></div>
            <p><span>{l.s.name}: {l.spent} of {points(budget)}</span>{soon.length > 0 && <span className="key"><u />the next of what’s under way</span>}</p>
        </div>
    );
}
/** Rows, only for what you asked about. */
const Rows = ({ children, two }: { children: React.ReactNode; two?: boolean }) => <ul data-two={two || undefined}>{children}</ul>;
function Doing({ l }: { l: Look }) {
    const held = l.stopped || l.over, sum = l.coming.reduce((n, i) => n + (i.estimate ?? 1), 0);
    const note = (i: Look['coming'][number]) => [l.meant.has(i.id) ? 'we said we’d fix this first' : i.status === 'in_review' ? (data.waiting.get(i.id)?.length ? 'waiting for approval' : 'being looked over') : '', l.budget === null ? '' : costOf(l.s.project_id, i.estimate), held || (i.estimate ?? 1) <= l.left ? '' : 'too big for what’s left'].filter(Boolean).join(', ');
    return <section className="oneday"><header><b>Under way</b><span>{things(l.coming.length)}{!held && l.budget !== null && `, ${points(sum)}${sum > l.left ? `. That’s ${sum - l.left} more than there’s room for` : ''}`}{held && `. They can’t be finished until ${l.next} opens`}</span></header>
        <Rows two={l.coming.length > 8}>{l.coming.map((i) => <li key={i.id}><button onClick={() => openPiece(i.id)}><Face id={i.assignee_id} size={18} /><b>{i.title}</b><small>{note(i)}</small></button></li>)}</Rows></section>;
}
function OneDay({ d, l, found }: { d: Day; l: Look; found: Found }) {
    const focus = at().focus;
    return (
        <section className="oneday"><header><b>{cap(dayName(d.at))}</b><span>{things(d.pieces.length)}{l.budget !== null ? `, ${points(total(d.pieces))}` : ''}</span></header>
            <Rows two={d.pieces.length > 8}>{d.pieces.map((p) => <li key={p.id} data-id={p.id} data-focus={p.id === focus || undefined}><button onMouseEnter={() => hover(p.id)} onClick={() => openPiece(p.id)}><Face id={p.by} size={18} />{l.goals && <i style={{ background: paint(p.goal) }} />}<b>{p.title}</b><small>{found(p) ? (l.goals ? 'found by an agent, ' : 'filed by an agent, ') : ''}{l.budget !== null ? `${costOf(l.s.project_id, p.size ? p.points : null)}, ` : ''}{clock(p.at)}</small></button></li>)}</Rows></section>
    );
}
/** What the mouse is on. The page can move under a mouse that's still, and that mustn't open a day. */
let over: string | null = null;
const hover = (id: string) => { over = id; focusOn(id); changed(); };
type Found = (p: Piece) => boolean;
const AHEAD = 84, TALL = 330;
/**
 * The days themselves. What somebody asked for stands on the line, what agents
 * found for themselves hangs below it, and a day with nothing is a gap. Each
 * block is one thing, as tall as it was big, and named as long as there's room.
 */
function Shape({ l, on, found, picked, pick, far, setFar }: { far: boolean; setFar: (f: boolean) => void; l: Look; on: string | null; found: Found; picked: string | null; pick: (k: string | null) => void }) {
    const [wide, setWide] = useState(900), box = useRef<HTMLDivElement>(null), focus = at().focus;
    useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setWide(e.contentRect.width)); o.observe(box.current!); return () => o.disconnect(); }, []);
    const all = [...l.past.flatMap((p) => p.pieces), ...l.pieces], first = all.length ? start(all[0].at) : start(Date.now()), today = start(Date.now()), whole = Math.round((today - first) / DAY) + 1, n = Math.max(7, far ? whole : Math.min(14, whole)), from = new Date(today); from.setDate(from.getDate() - n + 1);
    const cols = Array.from({ length: n }, (_, k) => { const d = new Date(from); d.setDate(d.getDate() + k); const t = d.getTime(), mine = all.filter((p) => start(p.at) === t); return { t, up: mine.filter((p) => !found(p)), down: mine.filter(found) }; });
    const top = Math.max(1, ...cols.map((c) => long(l, c.up))), low = Math.max(...cols.map((c) => long(l, c.down))), unit = Math.min(66, TALL / (top + low)), col = (wide - AHEAD) / n;
    // A sprint may end in the middle of a day. The day is cut where its work was, not by the clock, so what's over a sprint was in it.
    const x = (t: number) => { const k = cols.findIndex((c, i) => t >= c.t && (i === n - 1 || t < cols[i + 1].t)); if (k < 0) return 0; const mine = [...cols[k].up, ...cols[k].down]; return (k + (mine.length ? long(l, mine.filter((p) => p.at <= t)) / long(l, mine) : (t - cols[k].t) / DAY)) * col; };
    const seen = cols.flatMap((c) => c.up), dug = cols.flatMap((c) => c.down), say = (ps: Piece[]) => (l.budget === null ? things(ps.length) : points(total(ps)));
    const block = (p: Piece) => { const h = long(l, [p]) * unit, lines = Math.floor((h - 7) / 14), named = col > 58 && lines > (col > 100 ? 0 : 1); return <i key={p.id} className="block" data-on={p.id === focus || undefined} data-off={(on !== null && on !== p.goal.id) || undefined} style={{ height: h, '--c': paint(p.goal) } as React.CSSProperties} onMouseEnter={() => hover(p.id)}>{named && <span style={{ WebkitLineClamp: lines }}>{p.title}</span>}</i>; };
    // The sprints lie under the days, as long as they turned out to be.
    const sprints = l.budget === null && !l.past.length ? [] : [...l.past.map((p) => ({ s: p.s, past: p as Past | undefined, end: Date.parse(p.s.closed_at ?? p.s.activated_at!) })), { s: l.s, past: undefined, end: Date.now() }].filter((e) => e.end > from.getTime());
    const here = all.find((p) => p.id === focus), faces = Math.max(1, Math.min(6, Math.floor((top * unit) / 24) - 1));
    return (
        <div className="shape" ref={box} onMouseLeave={() => { focusOn(null); changed(); }}>
            <p className="tally"><b title={l.goals ? 'A person filed it, or it’s for a goal a person set' : undefined}>{l.goals ? 'Asked for' : 'Filed by people'}</b> {say(seen)}{whole > 14 && <button className="quiet" onClick={() => setFar(!far)}>{far ? 'Only the last 2 weeks' : 'Earlier days'}</button>}</p>
            <div className="cols">{cols.map((c) => { const key = String(c.t), none = !c.up.length && !c.down.length; return (
                <button key={key} className="col" disabled={none} aria-pressed={picked === key} aria-label={`${cap(dayName(c.t + DAY / 2))}, ${things(c.up.length + c.down.length)}`} style={{ width: col }} onClick={() => pick(picked === key ? null : key)}>
                    <span className="rise" style={{ height: top * unit }}>{[...c.up].reverse().map(block)}</span>
                    <time data-today={c.t === today || undefined}>{c.t === today ? 'Today' : col > 40 || new Date(c.t).getDay() === 1 ? WEEKDAY.format(c.t) : ''}{c.t !== today && (col > 58 || new Date(c.t).getDay() === 1) && <small>{new Date(c.t).getDate()}</small>}</time>
                    <span className="hang" style={{ height: low * unit }}>{c.down.map(block)}</span>
                </button>); })}
                {l.coming.length > 0 && <button className="col ahead-of" aria-pressed={picked === 'now'} style={{ width: AHEAD }} onClick={() => pick(picked === 'now' ? null : 'now')}><span className="rise" style={{ height: top * unit }}>{l.coming.slice(0, faces).map((i) => <Face key={i.id} id={i.assignee_id} size={20} />)}{l.coming.length > faces && <small>+{l.coming.length - faces}</small>}</span><time>{l.coming.length} under way</time></button>}
            </div>
            {low > 0 && <p className="tally"><b>{l.goals ? 'Found by agents' : 'Filed by agents'}</b> {say(dug)}</p>}
            {sprints.length > 0 && <div className="band">{sprints.map((e, k) => { const a = k ? x(sprints[k - 1].end) : x(Math.max(from.getTime(), Date.parse(e.s.activated_at!))), w = Math.max(6, (e.past ? x(e.end) : n * col) - a), key = `s:${e.s.id}`; return <button key={key} disabled={!e.past} aria-pressed={picked === key} style={{ left: a, width: w }} title={e.past?.line || e.s.name} onClick={() => pick(picked === key ? null : key)}>{w > 60 && <><b>{e.s.name}</b>{e.past?.line && w > 150 && <span>“{e.past.line}”</span>}</>}</button>; })}</div>}
            <div className="under-land">{here ? <About p={here} open={false} /> : <p className="note">{all.length && !picked ? `Pick a day to see what was finished in it${l.past.length ? ', or a sprint to see how it ended' : ''}.` : ''}</p>}</div>
        </div>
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
    const [on, setOn] = useState<string | null>(null), [pickedAt, setPicked] = useState<string | null>(null), [far, setFar] = useState(false), days = inDays(l), room = l.stopped ? l.room : undefined;
    const focus = at().focus;
    // The same answer How it's going gives: a person filed it, or a person made the goal it's for.
    const mine = new Set(lookAt({ issues: data.issues.values(), isAgent: (id, as) => !!id && (data.known.get(id)?.is_agent ?? !!as?.is_agent), adopted: new Set(), now: Date.now() }, l.s.project_id, 'month').found.map((i) => i.id)), found: Found = (p) => mine.has(p.id);
    // Moving by key opens the day you've come to. The mouse only names what it's over.
    if (over !== focus) over = null;
    const byKey = focus && !over ? days.flatMap((d) => (d.pieces.some((p) => p.id === focus) ? [String(start(d.at))] : []))[0] : undefined, picked = byKey ?? pickedAt;
    const pick = (k: string | null) => { setPicked(k); focusOn(null); changed(); };
    useEffect(() => { if (byKey) { setPicked(byKey); document.querySelector(`.daily [data-id="${focus}"]`)?.scrollIntoView({ block: 'nearest' }); } }, [focus, byKey]);
    // What you asked about comes into sight, with as much of the picture as fits.
    const asked = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => { if (pickedAt && !byKey) asked.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [pickedAt]);
    // Escape closes the day you asked about, before it means anything to the rest of the app.
    useEffect(() => { if (!picked) return; const f = (e: KeyboardEvent) => { if (e.key !== 'Escape' || (e.target as HTMLElement).closest?.('textarea, input') || screen.menu) return; e.preventDefault(); e.stopImmediatePropagation(); pick(null); }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, [picked]);
    const day = days.filter((d) => String(start(d.at)) === picked), one = day.length ? { ...day[0], pieces: day.flatMap((d) => d.pieces) } : null, ended = l.past.find((p) => `s:${p.s.id}` === picked);
    const page = (
        <div className="daily">
            <header className="s-head" data-full={l.over || undefined}>{l.budget === null && !l.stopped ? <Lately l={l} far={far} /> : <div><h1>{headline(l)}</h1><p>{explain(l)}</p></div>}<Ender l={l} /></header>
            {l.budget !== null && <Meter l={l} on={on} />}
            {l.stopped && <Questions room={l.room} asked={l.asked} next={l.next} />}
            {l.goals && l.pieces.length > 0 && <Legend pieces={l.pieces} on={on} set={setOn} />}
            <Shape l={l} on={on} found={found} picked={picked} pick={pick} far={far} setFar={setFar} />
            <div ref={asked}>{picked === 'now' ? <Doing l={l} /> : one ? <OneDay d={one} l={l} found={found} /> : ended ? <Ended p={ended} last={ended === l.past.at(-1)} /> : null}</div>
        </div>
    );
    if (!room) return page;
    return <div className="g-pause d-pause">{page}<div className="g-right"><header className="t-head"><b>What’s being said</b><Here room={room} /></header><Talk room={room} asked={l.asked} /></div></div>;
}
