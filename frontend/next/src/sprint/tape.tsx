/** Idea 2. Change laid down over time: each finished thing is a layer, a full sprint is a cliff or a slope, and between them are the doors where everybody stopped. */
import { useLayoutEffect, useRef, useState } from 'react';
import { changed } from '../data.ts';
import { at, pace, paint, type Piece, type Sprint } from './live.ts';
import { About, Answers, Head, Legend, Promise_, enter, openPiece, focusOn, type Look, type Past } from './parts.tsx';
import { Here, Questions, Talk } from './talk.tsx';

const AHEAD = 230, MEANT = 58;
let HOUR = 5.2, DOOR = 216, TOP = 47;
interface Stretch { s: Sprint; pieces: Piece[]; x: number; wide: number; past?: Past }
export function Tape({ l }: { l: Look }) {
    const [goal, setGoal] = useState<string | null>(null), box = useRef<HTMLDivElement>(null), focus = at().focus, spot = useRef((_: string): number | undefined => undefined);
    // As tall as the fullest of them, and a busy sprint is short, so its hours are wider.
    TOP = 1.17 * Math.max(8, l.budget ?? 0, l.spent, ...l.past.map((p) => p.s.points_spent)); HOUR = l.spent > 100 ? 13 : 5.2; DOOR = l.rites.length ? 216 : 34;
    const now = Date.now(); let x = 24;
    const all: Stretch[] = [...l.past.map((p) => ({ s: p.s, pieces: p.pieces, past: p })), { s: l.s, pieces: l.pieces }].map((e) => {
        const from = Date.parse(e.s.activated_at!), to = 'past' in e && e.past?.room ? Date.parse(e.past.room.opened_at) : l.room ? Date.parse(l.room.opened_at) : now;
        const st = { ...e, x, wide: Math.max(60, ((to - from) / 36e5) * HOUR) }; x += st.wide + DOOR; return st;
    });
    const here = all.at(-1)!, end = here.x + here.wide + (l.stopped ? 0 : AHEAD);
    useLayoutEffect(() => { const el = box.current!; el.scrollLeft = el.scrollWidth; }, [end > 0, l.stopped, l.s.id]);
    // The one you've moved to by key comes into view.
    useLayoutEffect(() => { const el = box.current!, s = focus ? spot.current(focus) : undefined; if (s !== undefined && (s < el.scrollLeft || s > el.scrollLeft + el.clientWidth - 60)) el.scrollTo({ left: s - 260, behavior: 'smooth' }); }, [focus]);
    const [more, setMore] = useState(true);
    const [tall, setTall] = useState(500);
    useLayoutEffect(() => { const o = new ResizeObserver(([e]) => setTall(e.contentRect.height - 68)); o.observe(box.current!); return () => o.disconnect(); }, []);
    const left = (st: Stretch, p: Piece) => st.x + Math.min(st.wide - 5, Math.max(0, ((p.at - Date.parse(st.s.activated_at!)) / 36e5) * HOUR));
    const spots = new Map<string, { x: number; y: number }>();
    for (const st of all) { let y = 0; for (const p of st.pieces) { spots.set(p.id, { x: left(st, p), y: y + p.points / 2 }); y += p.points; } }
    spot.current = (id) => spots.get(id)?.x;
    const pct = (y: number) => `${(y / TOP) * 100}%`, shown = l.pieces.find((p) => p.id === focus) ?? l.past.flatMap((p) => p.pieces).find((p) => p.id === focus);
    let up = l.spent; const ghosts = l.stopped ? [] : l.coming.flatMap((i) => { const k = i.estimate ?? 1; if (l.budget !== null && up + k > l.budget) return []; const y = up; up += k; return [{ i, y, k }]; });
    const tape = (
        <div className="tape" onScroll={() => setMore(box.current!.scrollLeft > 30)} ref={box} tabIndex={-1}><div className="ribbon" style={{ width: end }}>
            {all.map((st) => {
                let y = 0; const days: number[] = []; const from = Date.parse(st.s.activated_at!), to = from + (st.wide / HOUR) * 36e5; const d = new Date(from); d.setHours(24, 0, 0, 0); for (; d.getTime() < to - 6 * 36e5; d.setDate(d.getDate() + 1)) days.push(d.getTime());
                return (
                    <div key={st.s.id} className="stretch" data-now={st === here || undefined} style={{ left: st.x, width: st.wide }}>
                        <div className="hill">
                            {st.pieces.map((p) => { const at0 = left(st, p) - st.x, bottom = y; y += p.points; const w = st.wide - at0; return (
                                <button key={p.id} className="layer" data-on={p.id === focus || undefined} data-off={(goal !== null && goal !== p.goal.id) || undefined} aria-label={p.title} style={{ left: at0, width: w, bottom: pct(bottom), height: pct(p.points), '--c': paint(p.goal) } as React.CSSProperties}
                                    onMouseEnter={() => { focusOn(p.id); changed(); }} onClick={() => openPiece(p.id)}>{(p.points / TOP) * tall > 15 && (w > 90 ? <span>{p.title}</span> : <em>{p.title}</em>)}</button>
                            ); })}
                            {st.s.budget !== null && <div className="full-at" style={{ bottom: pct(st.s.budget) }}>{st === here && <span>Full at {st.s.budget}</span>}</div>}
                        </div>
                        {days.map((t) => <i key={t} className="day" style={{ left: ((t - from) / 36e5) * HOUR }} />)}
                        <footer><div><b>{st.s.name}</b> <span>{st.wide > 250 ? pace(st.pieces, l.budget !== null) : `${st.s.points_spent} points`}</span></div></footer>
                    </div>
                );
            })}
            {all.slice(0, -1).map((st) => { const p = st.past!; return !l.rites.length ? <i key={st.s.id} className="shut-here" title={`${st.s.name} was closed here`} style={{ left: st.x + st.wide, width: DOOR }} /> : (
                <div key={st.s.id} className="door" style={{ left: st.x + st.wide, width: DOOR }}>
                    {p.room ? <button className="line" onClick={() => enter(p.room!)}><small>Everybody stopped</small>“{p.line}”</button> : <Answers of={p} />}
                    <div className="meants">{p.meant.map((m) => <div key={m.issue.id} onMouseEnter={() => { focusOn(m.issue.id); changed(); }}><Promise_ m={m} now={p === l.past.at(-1)} /></div>)}</div>
                </div>
            ); })}
            <svg className="threads" width={end} height={tall}>
                {all.slice(0, -1).flatMap((st) => st.past!.meant.map((m, k, all) => { const to = spots.get(m.issue.id), x0 = st.x + st.wide + DOOR - 16, y0 = tall - (all.length - k) * MEANT + 9, y1 = to ? tall * (1 - to.y / TOP) : 0; return to && to.x >= x0 - 20 ? <path key={m.issue.id} data-on={m.issue.id === focus || undefined} d={`M${x0} ${y0} C ${x0 + 40} ${y0}, ${Math.max(x0 + 4, to.x - 50)} ${y1}, ${to.x + 4} ${y1}`} /> : null; }))}
            </svg>
            {!l.stopped && <div className="ahead" style={{ left: here.x + here.wide, width: AHEAD }}><div className="hill"><i className="now" /><b className="nowis">{l.s.name}, now</b>
                {ghosts.map(({ i, y, k }) => <button key={i.id} className="layer ghost" style={{ left: 8, right: 12, bottom: pct(y), height: pct(k) }} title={i.title} onClick={() => openPiece(i.id)}>{(k / TOP) * tall > 15 && <span>{i.title}</span>}</button>)}
                {l.budget !== null && <div className="full-at" style={{ bottom: pct(l.budget) }} />}</div><footer><span>{ghosts.length ? l.budget === null ? 'Under way' : 'Under way, and would fit' : l.left <= 0 ? 'No room for more' : ''}</span></footer></div>}
        </div></div>
    );
    const seen = [...l.pieces, ...l.past.flatMap((p) => p.pieces)];
    return (
        <div className="p-page" data-stopped={l.stopped || undefined}>
            <div className="p-main"><Head l={l} />{l.stopped && !l.room && <Questions asked={l.asked} next={l.next} />}<div className="reel" data-more={more || undefined}>{tape}{more && !l.stopped && l.past.length > 0 && <button className="earlier float" onClick={() => box.current!.scrollBy({ left: -box.current!.clientWidth * 0.7, behavior: 'smooth' })}>Earlier sprints</button>}</div><div className="under-land">{shown ? <About p={shown} /> : <Legend threads={l.past.some((p) => p.meant.length > 0)} says={l.pieces.length || !l.past.length ? '' : `The last ${l.past.length} sprints`} pieces={l.pieces.length ? l.pieces : seen} on={goal} set={setGoal} />}</div></div>
            {l.stopped && l.room && <div className="p-door"><header className="t-head"><b>The room is open</b><Here room={l.room} /></header><Questions room={l.room} asked={l.asked} next={l.next} /><Talk room={l.room} asked={l.asked} /></div>}
        </div>
    );
}
