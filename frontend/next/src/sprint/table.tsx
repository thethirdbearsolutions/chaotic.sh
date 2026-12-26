/** Idea 3. The budget is a ring that closes. When it has, it's the table everybody sits down at. */
import { useState } from 'react';
import { changed, data } from '../data.ts';
import { Face, Icon } from '../ui.tsx';
import { plain, points } from '../words.ts';
import { at, clock, dayName, goals, live, pace, paint, useLive, type Goal, type Piece } from './live.ts';
import { Head, enter, focusOn, openPiece, type Look } from './parts.tsx';
import { talkBox } from './keys.tsx';
import { Questions, Talk, plainName } from './talk.tsx';

const TAU = Math.PI * 2, on = (r: number, a: number) => [300 + r * Math.sin(a), 300 - r * Math.cos(a)];
const arc = (r0: number, r1: number, a: number, b: number) => { const [x0, y0] = on(r1, a), [x1, y1] = on(r1, b), [x2, y2] = on(r0, b), [x3, y3] = on(r0, a), big = b - a > Math.PI ? 1 : 0; return `M${x0} ${y0}A${r1} ${r1} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${big} 0 ${x3} ${y3}Z`; };
/** What somebody's asking, if they are, or how what they said begins. Whole sentences: the rest is beside it. */
function gist(md: string) {
    const took = /^I've got \*\*([\w-]+)\*\*/.exec(md); if (took) return `I’ll answer “${plainName({ name: took[1] })}”.`;
    const ask = /\*\*([^*]+\?)\*\*/.exec(md); if (ask) return ask[1];
    let out = ''; for (const s of plain(md).match(/[^.?!]+[.?!]+[”’]?\s*|.+$/g) ?? []) { if (out && out.length + s.length > 130) break; out += s; }
    return out.trim();
}
/** The biggest of them by name, and how many more. */
const bought = (all: Piece[]) => { const top = [...all].sort((a, b) => b.points - a.points).slice(0, 2).map((p) => p.title), n = all.length - top.length; return n ? `${top.join('; ')}; and ${n} more` : top.join('; '); };
/** So many people fit round it. The rest are counted. */
const SEATS = 14;
function Small({ pieces, budget }: { pieces: Piece[]; budget: number }) {
    let n = 0; return <svg viewBox="0 0 600 600" width="52" height="52" aria-hidden>{pieces.map((p) => { const a = n; n += p.points; const cut = Math.min(n, budget); return cut > a ? <path key={p.id} d={arc(170, 290, (a / budget) * TAU, (cut / budget) * TAU - 0.02)} fill={paint(p.goal)} /> : null; })}</svg>;
}
export function Table({ l }: { l: Look }) {
    useLive(...(l.room ? [`said:${l.room.id}`] : []));
    const [who, setWho] = useState<string | null>(null), [goal, setGoal] = useState<Goal | null>(null), focus = at().focus, piece = l.pieces.find((p) => p.id === focus);
    const sat = l.stopped && !!l.room, budget = l.budget ?? 1, step = TAU / budget, gap = Math.min(0.012, step / 8); let n = 0;
    // Everybody's part of it together, so they can stand beside what they did.
    const names = [...new Set([...l.pieces].sort((a, b) => a.byName.localeCompare(b.byName)).map((p) => p.by))];
    const arcs = names.flatMap((id) => l.pieces.filter((p) => p.by === id)).map((p) => { const a = n; n += p.points; return { p, a, b: n }; });
    // Whoever did some of it, or asked for some of it. In the pause, whoever came.
    const did = new Map<string, number>(), asked = new Map<string, number>();
    for (const p of l.pieces) { if (p.by) did.set(p.by, (did.get(p.by) ?? 0) + p.points); if (p.asked && p.asked !== p.by) asked.set(p.asked, (asked.get(p.asked) ?? 0) + p.points); }
    const came = l.room?.people.filter((p) => p.joined_at || p.wanted) ?? [], ids = sat ? [...new Set([...came.map((p) => p.user_id), data.me])] : [...did.keys()].sort((a, b) => did.get(b)! - did.get(a)!).slice(0, SEATS), more = sat ? 0 : did.size - ids.length;
    const seats = ids.sort((a, b) => Number(data.known.get(a)?.is_agent ?? 0) - Number(data.known.get(b)?.is_agent ?? 0) || (data.known.get(a)?.name ?? '').localeCompare(data.known.get(b)?.name ?? ''));
    const said = l.room ? live.said.get(l.room.id) ?? [] : [], last = said.at(-1), hers = who ? [...said].reverse().find((c) => c.author_id === who) : last;
    const lit = (p: Piece) => (piece ? p === piece : who && !sat ? p.by === who || p.asked === who : goal ? p.goal.id === goal.id : true);
    const name = (id: string) => data.known.get(id)?.name ?? '?', yes = l.asked.find((q) => q.attestation && q.approval_mode === 'review' && !q.attestation.approved_at);
    const middle = piece ? <button className="mid" onClick={() => openPiece(piece.id)}><small style={{ color: paint(piece.goal) }}>{piece.goal.name}</small><b>{piece.title}</b><span>{piece.size && `${piece.size}, `}{piece.byName}, {dayName(piece.at)}</span><span className="note">{piece.asked === piece.by ? `${piece.byName} found it` : `${name(piece.asked!)} asked for it`}</span></button>
        : who && !sat ? <div className="mid"><b>{name(who)}</b>{!!did.get(who) && <span>finished {points(did.get(who)!)} of it</span>}{!!asked.get(who) && <span>asked for {points(asked.get(who)!)} of it</span>}</div>
        : sat ? hers && <div className="mid saying"><small>{hers.author_name}, {clock(hers.created_at)}</small><p>{gist(hers.content)}</p></div>
        : <div className="mid count" data-over={l.left < 0 || undefined}><strong>{l.spent}</strong><span>of {l.budget} points spent</span>{l.over && <em>{l.rites.length ? 'Time to sit down' : 'Time to close it'}</em>}</div>;
    const ring = (
        <div className="ring" data-stopped={sat || undefined} onMouseLeave={() => { focusOn(null); changed(); }}>
            <svg viewBox="0 0 600 600" role="img" aria-label={`${l.spent} of ${l.budget} points`}>
                {sat && <circle cx="300" cy="300" r="140" className="top" />}
                {Array.from({ length: budget }, (_, k) => <path key={k} className="notch" d={arc(176, 214, k * step + gap, (k + 1) * step - gap)} />)}
                {arcs.map(({ p, a, b }) => { const over = a >= budget, cut = Math.min(b, budget); return [
                    !over && <path key={p.id} className="arc" data-off={!lit(p) || undefined} data-on={p === piece || undefined} fill={paint(p.goal)} d={arc(176, 214, a * step + gap, cut * step - gap)} onMouseEnter={() => { focusOn(p.id); changed(); }} onClick={() => openPiece(p.id)} />,
                    b > budget && <path key={`${p.id}+`} className="arc" data-off={!lit(p) || undefined} fill={paint(p.goal)} d={arc(148, 168, (Math.max(a, budget) - budget) * step + gap, (b - budget) * step - gap)} onMouseEnter={() => { focusOn(p.id); changed(); }} />]; })}
            </svg>
            <div className="middle">{middle}</div>
            {seats.map((id, k) => { const mine = arcs.filter((x) => x.p.by === id), beside = mine.length ? ((mine[0].a + Math.min(mine.at(-1)!.b, budget)) / 2) * step : 0, a = sat ? (k / seats.length) * TAU + TAU / seats.length / 2 : beside, r = sat ? 258 : 264, [x, y] = on(r, a), p = came.find((c) => c.user_id === id), away = sat && !p?.here, talking = sat && last?.author_id === id, holds = l.asked.find((q) => q.claim?.user_id === id);
                return <button key={id} className="seat" data-away={away || undefined} data-talks={talking || undefined} style={{ left: `${x / 6}%`, top: `${y / 6}%` }} onMouseEnter={() => { focusOn(null); setWho(id); }} onMouseLeave={() => setWho(null)} onClick={() => { if (id === data.me && sat) talkBox.focus(); }}>
                    <Face id={id} size={42} /><span>{id === data.me ? (away ? 'Sit down' : 'You') : name(id)}</span>{holds && <i title={`Writing ${holds.name}`}><Icon is="edit" /></i>}{away && id !== data.me && <small>called</small>}</button>; })}
        </div>
    );
    const past = <div className="olds">{[...l.past].reverse().map((p) => <button key={p.s.id} onClick={() => p.room && enter(p.room)}><Small pieces={p.pieces} budget={p.s.budget ?? p.s.points_spent} /><span><small>{p.s.name}</small>{p.room ? `“${p.line}”` : p.answers[0]?.note ?? points(p.s.points_spent)}<em>{!p.room ? '' : p === l.past.at(-1) && !p.meant.some((m) => m.done) ? `${p.meant.length} things to fix first` : `${p.meant.filter((m) => m.done).length} of ${p.meant.length} things we said we’d fix are fixed`}</em></span></button>)}</div>;
    if (l.stopped && l.room) return (
        <div className="r-pause"><div className="r-left"><Head l={l} />{ring}{yes && <p className="asks">One answer is waiting for your yes. It’s on the right.</p>}</div>
            <div className="r-right"><Questions room={l.room} asked={l.asked} next={l.next} /><Talk room={l.room} asked={l.asked} /></div></div>
    );
    return (
        <div className="r-page"><Head l={l} />{l.stopped && <Questions asked={l.asked} next={l.next} />}
            <div className="r-body">{l.budget === null ? <p className="no-ring">The ring is a budget filling up. This project hasn’t got one, so there’s nothing to draw.</p> : <div>{ring}{more > 0 && <p className="asks">and {more} more people did some of it</p>}</div>}<div className="r-side"><p className="pace">{pace(l.pieces, l.budget !== null)}</p>
                <ul className="legend big">{l.goals && goals(l.pieces).map(({ goal: g, points: k }) => <li key={g.id} onMouseEnter={() => { focusOn(null); setGoal(g); }} onMouseLeave={() => setGoal(null)}><i style={{ background: paint(g) }} /><span>{g.name}<small>{bought(l.pieces.filter((p) => p.goal.id === g.id))}</small></span><b>{k}</b></li>)}</ul>
                {l.past.length > 0 && <><h2>{l.rites.length ? 'The last times we sat down' : 'The last sprints'}</h2>{past}</>}</div></div></div>
    );
}
