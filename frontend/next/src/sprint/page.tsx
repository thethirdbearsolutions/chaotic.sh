/** The sprint, drawn one of three ways, and a room. */
import { useEffect } from 'react';
import { changed, data, useData } from '../data.ts';
import { current, type Command } from '../commands.tsx';
import { go, project, where } from '../screen.ts';
import { Bar } from '../list.tsx';
import { Face, Icon } from '../ui.tsx';
import { at, clock, dayName, leftBy, live, useLive, tell } from './live.ts';
import { Ground } from './ground.tsx';
import { Table } from './table.tsx';
import { Tape } from './tape.tsx';
import { Promise_, look, stop } from './parts.tsx';
import { Talk, talkBox } from './talk.tsx';
import './sprint.css';

export const sketch = { idea: (new URLSearchParams(window.location.search).get('idea') ?? 'ground') as 'ground' | 'tape' | 'table' };
const IDEAS = { ground: Ground, tape: Tape, table: Table };

export function SprintPage() {
    useData();
    const p = project(), s = live.sprints.get(p?.id ?? '') ?? [];
    useLive(...s.filter((x) => x.status !== 'planned').map((x) => `paid:${x.id}`));
    const l = p ? look(p.id) : null, Idea = IDEAS[sketch.idea], walk = l ? [...l.past.flatMap((x) => (sketch.idea === 'tape' ? x.pieces : [])), ...l.pieces].map((x) => x.id) : [];
    current.ids = walk; current.fit = []; current.title = l?.s.name ?? 'Sprint';
    current.move = (d) => { const n = walk.indexOf(at().focus ?? ''); at().focus = walk[n < 0 ? (d > 0 ? 0 : walk.length - 1) : Math.max(0, Math.min(walk.length - 1, n + d))] ?? null; changed(); };
    useEffect(() => { at().focus = null; }, [l?.s.id, l?.stopped]);
    return <main className="panel sprinting">{l && (l.pieces.length || !l.spent) ? <Idea l={l} /> : <div className="empty"><p>{l === null && live.sprints.size ? 'No sprint is running here.' : ''}</p></div>}</main>;
}

export function RoomPage() {
    useData();
    const id = where().key!, r = live.rooms.get(id);
    useLive(`said:${id}`);
    if (!r) return <main className="panel"><Bar title="Room" /><div className="empty"><p>{live.rooms.size ? 'There is no such room, or it’s somewhere you can’t see.' : ''}</p></div></main>;
    const s = r.sprint_id ? [...live.sprints.values()].flat().find((x) => x.id === r.sprint_id) : null, on = data.projects.find((p) => p.id === r.project_id), { line, meant } = leftBy(r);
    const there = r.people.filter((p) => p.here), called = r.people.filter((p) => !p.here && p.wanted && !p.joined_at), gone = r.people.filter((p) => !p.here && p.joined_at), mine = there.some((p) => p.user_id === data.me);
    return (
        <main className="panel rooming">
            <header className="room-head"><div><h1>{s ? `The pause after ${s.name}` : r.reason}</h1><p className="note">{r.ended_at ? `Ended ${dayName(Date.parse(r.ended_at))}` : `Open since ${clock(r.opened_at)}`}, {on?.name}{r.opened_by && !s ? `. ${r.opened_by.name} opened it.` : ''}</p></div>
                {s && !r.ended_at && <button onClick={() => go(`/next/${on?.key}/sprint`)}>The sprint it’s about</button>}{!r.ended_at && mine && <button className="quiet" onClick={() => tell('POST', `/rooms/${r.id}/leave`)}>Leave</button>}</header>
            <div className="room-body"><div className="room-talk">
                {r.ended_at && line && <div className="settled"><blockquote>{line}</blockquote>{meant.length > 0 && <><h2>What we said we’d mend first</h2>{meant.map((m) => <Promise_ key={m.issue.id} m={m} />)}</>}</div>}
                <Talk room={r} asked={s && !r.ended_at ? [...(live.limbo.get(r.project_id)?.completed_rituals ?? []), ...(live.limbo.get(r.project_id)?.pending_rituals ?? [])] : []} /></div>
                <aside className="room-side">{!r.ended_at && <><h2>Here now</h2>{there.map((p) => <p key={p.user_id}><Face id={p.user_id} size={22} />{p.user_id === data.me ? 'You' : p.user.name}</p>)}</>}{called.length > 0 && <><h2>Called, not here yet</h2>{called.map((p) => <p key={p.user_id} className="absent"><Face id={p.user_id} size={22} />{p.user_id === data.me ? 'You' : p.user.name}</p>)}</>}{gone.length > 0 && <><h2>{r.ended_at ? 'Who came' : 'Came and went'}</h2>{gone.map((p) => <p key={p.user_id}><Face id={p.user_id} size={22} />{p.user_id === data.me ? 'You' : p.user.name}</p>)}</>}</aside>
            </div>
        </main>
    );
}

/** Open rooms, under the project they're in, for as long as they're open. */
export function OpenRooms({ project: p }: { project: string }) {
    useLive();
    const w = where();
    return <>{[...live.rooms.values()].filter((r) => r.project_id === p && !r.ended_at).map((r) => { const news = live.read.get(r.id), n = news ? 0 : r.said, on = w.view === 'room' && w.key === r.id;
        return <a key={r.id} className="open-room" href={`/next/room/${r.id}`} aria-current={on || undefined} title={r.reason} onClick={(e) => { e.preventDefault(); go(`/next/room/${r.id}`); }}><i className="alive" /><span>{r.sprint_id ? 'The pause' : r.reason}</span>{r.last_said_at && (!news || r.last_said_at > news) && !on ? <em>{n || 'new'}</em> : null}</a>; })}</>;
}

/** What these screens add to the table of keys. */
const here = (v: string) => () => where().view === v, stopped = () => { const p = project(); return !!p && !!look(p.id)?.stopped; };
const yes = () => { const p = project(); return p && look(p.id)?.asked.find((q) => q.attestation && q.approval_mode === 'review' && !q.attestation.approved_at); };
export const KEYS: Command[] = [
    { id: 'say', title: 'Say something in the room', keys: ['r'], section: 'Room', icon: <Icon is="reply" />, when: () => where().view === 'room' || (where().view === 'sprint' && stopped()), run: () => talkBox.focus() },
    { id: 'look', title: 'Stop and look at the sprint', keys: ['e'], section: 'Sprint', icon: <Icon is="sprint" />, when: () => where().view === 'sprint' && !stopped() && !!look(project()!.id)?.pieces.length, run: () => { void stop(look(project()!.id)!); } },
    { id: 'sayyes', title: 'Say yes to the answer', keys: ['y'], section: 'Sprint', icon: <Icon is="check" />, when: () => here('sprint')() && !!yes(), run: () => { void tell('POST', `/rituals/${yes()!.id}/approve`, {}); } },
];
