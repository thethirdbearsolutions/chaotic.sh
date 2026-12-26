/** The sprint, drawn one of three ways, and a room. */
import { useEffect, useRef } from 'react';
import { changed, data, useData } from '../data.ts';
import { current } from '../commands.tsx';
import { go, project, where } from '../screen.ts';
import { Bar } from '../list.tsx';
import { Face, Icon } from '../ui.tsx';
import { at, clock, dayName, leftBy, live, useLive, tell } from './live.ts';
import { Days, inDays } from './days.tsx';
import { Ground } from './ground.tsx';
import { Table } from './table.tsx';
import { Tape } from './tape.tsx';
import { Promise_, look, roomPath, walk } from './parts.tsx';
import { Talk } from './talk.tsx';
import './sprint.css';

export const sketch = { idea: (new URLSearchParams(window.location.search).get('idea') ?? 'ground') as 'ground' | 'tape' | 'table' | 'days' };
const IDEAS = { ground: Ground, tape: Tape, table: Table, days: Days };

export function SprintPage() {
    useData();
    const p = project(), s = live.sprints.get(p?.id ?? '') ?? [];
    useLive(...s.filter((x) => x.status !== 'planned').map((x) => `paid:${x.id}`));
    const l = p ? look(p.id) : null, Idea = IDEAS[sketch.idea], steps = l && sketch.idea === 'days' ? inDays(l).flatMap((d) => d.pieces.map((x) => x.id)) : l ? [...l.past.flatMap((x) => (sketch.idea === 'tape' ? x.pieces : [])), ...l.pieces].map((x) => x.id) : [];
    walk.ids = steps; walk.title = l?.s.name ?? 'Sprint'; current.ids = steps; current.fit = []; current.title = l?.s.name ?? 'Sprint';
    current.move = (d) => { const n = steps.indexOf(at().focus ?? ''); at().focus = steps[n < 0 ? (d > 0 ? 0 : steps.length - 1) : Math.max(0, Math.min(steps.length - 1, n + d))] ?? null; changed(); };
    // By part: from one sprint to the next along the tape, else from one stretch of work to the next.
    current.stride = (d) => {
        if (l && sketch.idea === 'days') { // From one day to the next.
            const days = inDays(l), n = days.findIndex((x) => x.pieces.some((y) => y.id === at().focus)), to = days[n < 0 ? 0 : n + d];
            if (to) { at().focus = to.pieces[0].id; changed(); } return;
        }
        const all = l ? [...(sketch.idea === 'tape' ? l.past.flatMap((x) => x.pieces.map((y) => ({ y, s: x.s.id }))) : []), ...l.pieces.map((y) => ({ y, s: l.s.id }))] : [];
        const heads = all.flatMap(({ y, s }, n) => (!n || all[n - 1].s !== s || (sketch.idea !== 'tape' && y.at - all[n - 1].y.at > 36e6) ? [n] : [])), n = all.findIndex(({ y }) => y.id === at().focus);
        const to = d > 0 ? heads.find((h) => h > n) : heads.filter((h) => h < (n < 0 ? all.length : n)).at(-1);
        if (to !== undefined) { at().focus = all[to].y.id; changed(); }
    };
    // Another sprint, or its pause, starts you nowhere. Coming back to the same one doesn't.
    const now = l && `${l.s.id} ${l.stopped}`, seen = useRef(now);
    useEffect(() => { if (seen.current && now && seen.current !== now) { at().focus = null; changed(); } seen.current = now ?? seen.current; }, [now]);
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
                {r.ended_at && line && <div className="settled"><blockquote>{line}</blockquote>{meant.length > 0 && <><h2>What we said we’d fix first</h2>{meant.map((m) => <Promise_ key={m.issue.id} m={m} now />)}</>}</div>}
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
    return <>{[...live.rooms.values()].filter((r) => r.project_id === p && !r.ended_at).map((r) => { const news = live.read.get(r.id), n = news ? 0 : r.said, path = roomPath(r), on = w.view === 'room' ? w.key === r.id : w.view === 'sprint' && !!r.sprint_id && project()?.id === p;
        return <a key={r.id} className="open-room" href={path} aria-current={on || undefined} title={r.reason} onClick={(e) => { e.preventDefault(); go(path); }}><Icon is="reply" /><span>{r.sprint_id ? 'The pause' : r.reason}</span>{r.last_said_at && (!news || r.last_said_at > news) && !on ? <em>{n || 'new'}</em> : <i className="alive" />}</a>; })}</>;
}

