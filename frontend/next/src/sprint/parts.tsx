/** What every way of drawing a sprint starts from, and the small parts they share. */
import { useState } from 'react';
import { data, toast } from '../data.ts';
import { openIssue, go, rooms } from '../screen.ts';
import type { Issue } from '../types.ts';
import { Face, Icon, Keys } from '../ui.tsx';
import { points } from '../words.ts';
import { at, beforeOf, clock, comingOf, dayName, goals, leftBy, live, nowOf, paint, pauseOf, piecesOf, tell, type Goal, type Piece, type Question, type Room, type Sprint } from './live.ts';

/** What you can go through, in order, so Escape from any of it comes back here. */
export const walk = { ids: [] as string[], title: 'Sprint' };
export const openPiece = (id: string) => openIssue(id, { ids: walk.ids.includes(id) ? walk.ids : [id], title: walk.title });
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
export const waiting = (l: Look) => l.asked.find((q) => q.attestation && q.approval_mode === 'review' && !q.attestation.approved_at);
export const answered = (l: Look) => l.asked.length > 0 && l.asked.every((q) => q.attestation);
export const headline = (l: Look) => l.stopped ? (answered(l) ? (waiting(l) ? 'Everything is answered. One needs your yes' : 'Everything is answered') : 'Everybody has stopped to look') : l.left < 0 ? `Full, and ${points(-l.left)} over` : l.left === 0 ? 'Full' : l.pieces.length ? `Room for ${l.left} more ${l.left === 1 ? 'point' : 'points'}` : `A fresh start, with ${l.budget} points to spend`;

export function Head({ l }: { l: Look }) {
    const [sure, setSure] = useState(false), full = l.left <= 0 && !l.stopped;
    return (
        <header className="s-head" data-full={full || undefined}>
            <div><h1>{headline(l)}</h1>
                <p>{l.stopped ? answered(l) ? `Your yes ends the pause and opens ${l.next}. Until then nobody starts or finishes anything, so there’s time to say more.` : `Nobody starts or finishes anything until these ${l.asked.length} questions are answered${l.asked.some((q) => q.approval_mode === 'review') ? ', and a person has said yes where one is needed' : ''}. Then ${l.next} opens. Take a question, or just talk in the room: talking doesn’t end the pause.`
                    : full ? 'Nothing else can be finished until everybody has stopped to look at what changed.'
                    : `Each thing we finish uses some of the sprint’s ${l.budget} points: 1 for something small, 8 for something big. When they’re gone, everybody stops and looks back before doing more.`}</p></div>
            {!l.stopped && (full ? <button className="main" onClick={() => stop(l)}>Stop and look <Keys of="agree" /></button> : l.pieces.length > 0 && (sure ? <span className="sure"><button onClick={() => { setSure(false); void stop(l); }}>Stop everybody at {l.spent} of {l.budget}</button><button className="quiet" onClick={() => setSure(false)}>Carry on</button></span> : <button className="quiet" onClick={() => setSure(true)}>Stop early…</button>))}
        </header>
    );
}
export const Legend = ({ pieces, on, set, says, threads }: { says?: string; threads?: boolean; pieces: Piece[]; on: string | null; set: (g: string | null) => void }) => (
    <ul className="legend">{says && <li><b>{says}</b></li>}{goals(pieces).map(({ goal: g, points: n }) => <li key={g.id} data-off={(on !== null && on !== g.id) || undefined} onMouseEnter={() => set(g.id)} onMouseLeave={() => set(null)}><i style={{ background: paint(g) }} />{g.name}<b>{n}</b></li>)}{threads && <li><u className="strand" />From what we said we’d fix to where it got done</li>}</ul>
);
const nameOf = (id: string | null) => (id && data.known.get(id)?.name) || 'somebody';
/** One finished thing, said in a line. */
export function About({ p, open }: { p: Piece; open?: boolean }) {
    const own = p.asked === p.by;
    return <div className="aboutit"><i style={{ background: paint(p.goal) }} /><div><b>{p.title}</b><span>{points(p.points)}, finished by {p.byName} {dayName(p.at)} at {clock(p.at)}. {own ? (p.goal.id ? `${p.byName} found it on the way.` : `Nobody asked for it: ${p.byName} found it.`) : `${nameOf(p.asked)} asked for it.`} {p.goal.id ? `For ${p.goal.name}.` : ''}</span></div>{open !== false && <button className="quiet" onClick={() => openPiece(p.id)}>Open {p.key} <Keys of="open" /></button>}</div>;
}
export const Promise_ = ({ m, now }: { m: Past['meant'][number]; now?: boolean }) => (
    <button className="meant" data-done={m.done || undefined} data-lost={(!m.done && !(now && m.issue.assignee_id)) || undefined} onClick={() => openPiece(m.issue.id)}><Icon is={m.done ? 'check' : 'right'} /><span>{m.issue.title}</span><small>{m.done ? `done in ${m.sprint ?? 'a later sprint'}` : now && m.issue.assignee_id ? `${nameOf(m.issue.assignee_id)} has it` : now ? 'nobody has it' : 'still not done'}</small></button>
);
export const focusOn = (id: string | null) => { at().focus = id; };
/** A pause has one home while it lasts: its sprint. Afterwards what was said is a room like any other. */
export const roomPath = (r: Room) => (r.sprint_id && !r.ended_at ? `/next/${data.projects.find((p) => p.id === r.project_id)?.key}/sprint` : `/next/room/${r.id}`);
export const enter = (r: Room) => go(roomPath(r));
rooms.path = (id) => { const r = live.rooms.get(id); return r && roomPath(r); };
export const Who = ({ id }: { id: string }) => <Face id={id} size={18} />;
export type { Goal };
