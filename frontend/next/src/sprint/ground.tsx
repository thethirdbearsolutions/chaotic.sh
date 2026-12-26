/** Idea 1. The budget is a piece of ground, and what's finished takes up room on it. */
import { useState } from 'react';
import { data, changed } from '../data.ts';
import { Face } from '../ui.tsx';
import { points } from '../words.ts';
import { at, goals, pace, paint } from './live.ts';
import { About, Head, Legend, Promise_, focusOn, openPiece, type Look } from './parts.tsx';
import { Here, Questions, Talk } from './talk.tsx';

let WIDE = 10; // Twice that when there's a lot of ground.
interface Run { row: number; from: number; to: number; /** It goes on from the row above, at this column. */ joins?: number }
/** `n` squares from the `start`th on, winding left and right, so everything finished is one piece of ground. */
function runs(start: number, n: number): Run[] {
    const out: Run[] = [];
    for (let k = start; k < start + n; k++) {
        const row = Math.floor(k / WIDE), col = row % 2 ? WIDE - 1 - (k % WIDE) : k % WIDE, r = out.at(-1);
        if (r && r.row === row) { r.from = Math.min(r.from, col); r.to = Math.max(r.to, col); } else out.push({ row, from: col, to: col, joins: r ? col : undefined });
    }
    return out;
}
export function Ground({ l }: { l: Look }) {
    const [by, setBy] = useState<'time' | 'goal'>('time'), [goal, setGoal] = useState<string | null>(null);
    const focus = at().focus, order = goals(l.pieces).map((g) => g.goal.id), small = l.stopped;
    const pieces = by === 'time' ? l.pieces : [...l.pieces].sort((a, b) => order.indexOf(a.goal.id) - order.indexOf(b.goal.id) || a.at - b.at);
    // With no budget there's no edge to it: it's as big as what's on it.
    const edge = l.budget ?? l.spent; WIDE = edge > 100 ? 20 : 10;
    const rows = Math.ceil(edge / WIDE), spill = l.over ? -l.left : 0;
    let n = 0; const placed = pieces.map((p) => { const r = runs(n, p.points); n += p.points; return { p, r }; });
    const wide = (r: Run) => r.to - r.from + 1, longest = (r: Run[]) => { const first = r.findIndex((x) => wide(x) > 1); return first < 0 ? 0 : first; };
    // A new sprint is empty, but for what everybody said they'd fix first.
    const coming = l.pieces.length ? l.coming : l.coming.filter((i) => l.meant.has(i.id));
    // What's under way is drawn where it would land, for as long as it fits.
    let room = l.left, on = l.spent; const ghosts: { i: Look['coming'][number]; r: Run[] }[] = [], wont: Look['coming'] = [];
    if (!small && l.left > 0) for (const i of coming) { const k = i.estimate ?? 1; if (k <= room) { ghosts.push({ i, r: runs(on, k) }); on += k; room -= k; } else wont.push(i); }
    const tall = l.budget === null ? Math.ceil(on / WIDE) : rows;
    const shown = pieces.find((p) => p.id === focus);
    const plot = (r: Run) => ({ left: `${(r.from / WIDE) * 100}%`, width: `${((r.to - r.from + 1) / WIDE) * 100}%`, top: `calc(${r.row} * var(--cell)${l.budget !== null && r.row >= rows ? ' + var(--over)' : ''})` });
    const last = l.past.at(-1);
    const land = (
        <div className="land" data-small={small || undefined} data-many={WIDE > 10 || undefined} style={{ '--rows': rows, height: `calc(${tall} * var(--cell)${spill ? ' + var(--cell) + var(--over)' : ''})` } as React.CSSProperties}>
            {l.budget !== null && <div className="fence" />}
            {Array.from({ length: l.budget ?? 0 }, (_, k) => k >= l.spent && <i key={k} className="square" style={plot(runs(k, 1)[0])} />)}
            {placed.map(({ p, r }) => r.map((x, k) => (
                <button key={`${p.id}${k}`} className="lot" data-one={wide(x) === 1 || undefined} data-on={p.id === focus || undefined} data-off={(goal !== null && goal !== p.goal.id) || undefined} aria-label={k ? undefined : `${p.title}, ${p.size || 'no size'}`} tabIndex={k ? -1 : 0} style={{ ...plot(x), '--c': paint(p.goal) } as React.CSSProperties}
                    onMouseEnter={() => { focusOn(p.id); changed(); }} onFocus={() => { focusOn(p.id); changed(); }} onClick={() => openPiece(p.id)}>
                    {x.joins !== undefined && <u style={{ left: `${((x.joins - x.from) / (x.to - x.from + 1)) * 100}%`, width: `${100 / (x.to - x.from + 1)}%` }} />}
                    {!small && k === longest(r) && <span><b>{p.title}</b><Face id={p.by} size={16} /></span>}
                </button>
            )))}
            {ghosts.map(({ i, r }) => r.map((x, k) => <button key={`${i.id}${k}`} className="lot ghost" style={plot(x)} onClick={() => openPiece(i.id)}>{x.joins !== undefined && <u style={{ left: `${((x.joins - x.from) / wide(x)) * 100}%`, width: `${100 / wide(x)}%` }} />}{k === longest(r) && <span><b>{i.title}</b><em>{l.meant.has(i.id) ? 'what we said we’d fix first' : i.status === 'in_review' ? (data.waiting.get(i.id)?.length ? 'waiting for approval' : 'looked over, nearly done') : i.assignee_id ? 'being worked on' : 'ready to start'}</em></span>}</button>))}
            {!!spill && <p className="spill">{points(spill)} over{!small && `, with “${pieces.at(-1)!.title}”`}</p>}
        </div>
    );
    if (l.stopped && l.room) return (
        <div className="g-pause">
            <div className="g-left"><Head l={l} />{land}
                <div className="under-land">{shown ? <About p={shown} /> : <Legend pieces={l.pieces} on={goal} set={setGoal} />}</div>
                <Questions room={l.room} asked={l.asked} next={l.next} /></div>
            <div className="g-right"><header className="t-head"><b>What’s being said</b><Here room={l.room} /></header><Talk room={l.room} asked={l.asked} /></div>
        </div>
    );
    return (
        <div className="g-page"><Head l={l} />{l.stopped && <Questions asked={l.asked} next={l.next} />}
            {l.pieces.length > 0 && <div className="g-bar"><Legend pieces={l.pieces} on={goal} set={setGoal} /><span className="gap" />{l.goals && <nav className="tabs"><button aria-current={by === 'time' || undefined} onClick={() => setBy('time')}>As it happened</button><button aria-current={by === 'goal' || undefined} onClick={() => setBy('goal')}>By what it was for</button></nav>}</div>}
            {land}
            <div className="under-land">{shown ? <About p={shown} /> : <p>{l.pieces.length ? pace(l.pieces, l.budget !== null) : 'Nothing has been finished in it yet.'}</p>}</div>
            <div className="g-foot">
                {wont.length > 0 && <section><h2>Under way, and won’t fit</h2><p className="wont">{wont.slice(0, 5).map((i) => <button key={i.id} onClick={() => openPiece(i.id)}><Face id={i.assignee_id} size={16} />{i.title}</button>)}</p></section>}
                {last && last.meant.length > 0 && <section><h2>Last time we stopped</h2><p className="quote">“{last.line}”</p><p className="note">What we said we’d fix:</p>{last.meant.map((m) => <Promise_ key={m.issue.id} m={m} now />)}</section>}
            </div>
        </div>
    );
}
