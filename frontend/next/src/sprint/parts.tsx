/** What every way of drawing a sprint starts from, and the small parts they share. */
import { data, toast } from '../data.ts';
import { openIssue, go } from '../screen.ts';
import type { Issue } from '../types.ts';
import { Face, Icon, Keys } from '../ui.tsx';
import { points } from '../words.ts';
import { at, beforeOf, clock, comingOf, dayName, goals, leftBy, live, nowOf, paint, pauseOf, piecesOf, tell, type Goal, type Piece, type Question, type Room, type Sprint } from './live.ts';

export interface Past { s: Sprint; pieces: Piece[]; room?: Room; line: string; meant: { issue: Issue; done: boolean; sprint: string | null }[] }
export interface Look { s: Sprint; pieces: Piece[]; spent: number; budget: number; left: number; /** Everybody has stopped to look. */ stopped: boolean; room?: Room; asked: Question[]; next: string; coming: Issue[]; past: Past[]; meant: Set<string> }
export function look(p: string): Look | null {
    const s = nowOf(p); if (!s) return null;
    const past = beforeOf(p).map((x) => { const room = pauseOf(x); return { s: x, pieces: piecesOf(x), room, ...leftBy(room) }; }), limbo = live.limbo.get(p);
    const meant = new Set(past.at(-1)?.meant.filter((m) => !m.done).map((m) => m.issue.id)), pieces = piecesOf(s), budget = s.budget ?? Math.max(40, s.points_spent);
    return { s, pieces, spent: s.points_spent, budget, left: budget - s.points_spent, stopped: s.limbo, room: limbo?.room_id ? live.rooms.get(limbo.room_id) : undefined,
        asked: s.limbo ? [...(limbo?.completed_rituals ?? []), ...(limbo?.pending_rituals ?? [])].sort((a, b) => a.name.localeCompare(b.name)) : [],
        next: live.sprints.get(p)?.find((x) => x.status === 'planned')?.name ?? 'the next sprint', coming: comingOf(s, meant), past, meant };
}
export const stop = async (l: Look) => { try { await tell('POST', `/sprints/${l.s.id}/close`); } catch (e) { toast('The sprint is still open', { detail: (e as Error).message, bad: true }); } };
export const headline = (l: Look) => l.stopped ? 'Everybody has stopped to look' : l.left < 0 ? `Full, and ${points(-l.left)} over` : l.left === 0 ? 'Full' : l.pieces.length ? `Room for ${l.left} more ${l.left === 1 ? 'point' : 'points'} of change` : `${l.budget} points to change things with`;

export function Head({ l }: { l: Look }) {
    const full = l.left <= 0 && !l.stopped;
    return (
        <header className="s-head" data-full={full || undefined}>
            <div><h1>{headline(l)}</h1>
                <p>{l.stopped ? `${l.s.name} is over. Nobody starts or finishes anything until ${l.asked.length} questions are answered, once each, for everybody. Then ${l.next} opens.`
                    : full ? 'Nothing else can be finished until everybody has stopped to look at what changed.'
                    : `Every finished thing uses up some of the sprint’s ${l.budget} points. When they’re gone, everybody stops and looks at what they’ve done before doing more.`}</p></div>
            {!l.stopped && (full ? <button className="main" onClick={() => stop(l)}>Stop and look <Keys of="agree" /></button> : l.pieces.length > 0 && <button className="quiet" onClick={() => stop(l)} title="End the sprint now, though it isn’t full">Stop early</button>)}
        </header>
    );
}
export const Legend = ({ pieces, on, set }: { pieces: Piece[]; on: string | null; set: (g: string | null) => void }) => (
    <ul className="legend">{goals(pieces).map(({ goal: g, points: n }) => <li key={g.id} data-off={(on !== null && on !== g.id) || undefined} onMouseEnter={() => set(g.id)} onMouseLeave={() => set(null)}><i style={{ background: paint(g) }} />{g.name}<b>{n}</b></li>)}</ul>
);
const nameOf = (id: string | null) => (id && data.known.get(id)?.name) || 'somebody';
/** One finished thing, said in a line. */
export function About({ p, open }: { p: Piece; open?: boolean }) {
    const own = p.asked === p.by;
    return <div className="aboutit"><i style={{ background: paint(p.goal) }} /><div><b>{p.title}</b><span>{points(p.points)}, finished by {p.byName} {dayName(p.at)} at {clock(p.at)}. {own ? `Nobody asked for it: ${p.byName} found it.` : `${nameOf(p.asked)} asked for it.`} {p.goal.id ? `For ${p.goal.name}.` : ''}</span></div>{open !== false && <button className="quiet" onClick={() => openIssue(p.id)}>Open {p.key} <Keys of="open" /></button>}</div>;
}
export const Promise_ = ({ m, now }: { m: Past['meant'][number]; now?: boolean }) => (
    <button className="meant" data-done={m.done || undefined} data-lost={(!m.done && !(now && m.issue.assignee_id)) || undefined} onClick={() => openIssue(m.issue.id)}><Icon is={m.done ? 'check' : 'right'} /><span>{m.issue.title}</span><small>{m.done ? `done in ${m.sprint ?? 'a later sprint'}` : now && m.issue.assignee_id ? `${nameOf(m.issue.assignee_id)} has it` : now ? 'nobody has it' : 'still not done'}</small></button>
);
export const focusOn = (id: string | null) => { at().focus = id; };
export const roomPath = (r: Room) => `/next/room/${r.id}`;
export const enter = (r: Room) => go(roomPath(r));
export const Who = ({ id }: { id: string }) => <Face id={id} size={18} />;
export type { Goal };
