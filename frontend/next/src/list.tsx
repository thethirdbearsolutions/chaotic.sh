/** Every list of issues: active, backlog, everything, mine, a sprint, an epic, triage. */
import { type CSSProperties, useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { nameOf, activeSprint, data, isOpen, openBlockers, decided } from './data.ts';
import { changed, derive } from './redraw.ts';
import { leftToPlace, markOf, unplaced as isNew } from './desk.ts';
import { COMMANDS, current, find, first, listedFurther, listedLooking, pickAssignee, pickPriority, pickStatus, second } from './commands.tsx';
import { IssueView } from './issue.tsx';
import { isMine, go, listKey, openIssue, place, project, screen, show, where, type Filter, type Grouping, type Where } from './screen.ts';
import type { Issue } from './types.ts';
import { Dot, Face, Icon, Keys, PriorityIcon, Row, StatusIcon, Verdict, once, useWindow } from './ui.tsx';
import { PRIORITY, needed, points, priorityRank, statusName, statusRank } from './words.ts';

export const TALL = 32;
/** In triage a title has two lines: reading them is what that page is for. */
const TALLER = 52;
const TITLES = { triage: 'Triage', active: 'Active', backlog: 'Backlog', all: 'All issues', mine: 'My issues', sprint: 'Sprint', search: 'Search', epic: 'Epic', desk: 'Desk', issue: '', document: '' };

/** How many are left to place. One you've just placed stays in the list until you leave it, and doesn't count. */
export const newIn = (p: { id: string }) => derive('new', () => { const n = new Map<string, number>(); for (const i of data.issues.values()) if (isNew(i)) n.set(i.project_id, (n.get(i.project_id) ?? 0) + 1); return n; }).get(p.id) ?? 0;
/** What you've selected stays where you can see it, whatever becomes of it, until you let it go. */
function belongs(w: Where, stay: Set<string>) {
    const p = data.projects.find((x) => x.key === w.project)?.id, sprint = p && activeSprint(p)?.id;
    return (i: Issue) => {
        if (w.view === 'mine') return i.assignee_id === data.me && isOpen(i);
        if (w.view === 'search') return stay.has(i.id);
        if (i.project_id !== p) return false;
        switch (w.view) {
            case 'active': return ['todo', 'in_progress', 'in_review'].includes(i.status);
            case 'backlog': return i.status === 'backlog';
            case 'triage': return isNew(i) || (stay.has(i.id) && i.status === 'backlog');
            case 'sprint': return i.sprint_id === sprint;
            default: return true;
        }
    };
}
const passes = (filters: Filter[]) => (i: Issue) => filters.every((f) => f.values.some((v) => (f.field === 'title' ? v.id.toLowerCase().split(' ').every((x) => i.title.toLowerCase().includes(x)) : f.field === 'label' ? i.labels.some((l) => l.id === v.id) : ((i as any)[f.field] ?? '') === v.id)));

type Head = { head: string; name: string; icon: React.ReactNode; count: number; shut: boolean };
type Line = Head | { issue: Issue };
export function useLines(w: Where, version: number) {
    const p = place(listKey(w));
    const found = w.view === 'search', group: Grouping = w.view === 'triage' ? 'none' : p.group ?? (found ? 'none' : 'status'), order = w.view === 'triage' ? 'created' : p.order ?? (found ? 'match' : 'priority');
    return useMemo(() => {
        // What it found stays in its place while you work on it; what fits only now goes last.
        if (found) { const hits = find(w.key!, Infinity).map((i) => i.id), had = new Set(p.ids); p.ids = [...p.ids, ...hits.filter((id) => !had.has(id))]; const more = p.asked ? null : listedFurther(w.key!); if (more) { p.asked = true; p.unheard = !!listedLooking(w.key!); p.ids.push(...more.map((x) => x.issue.id).filter((id) => !p.ids.includes(id))); } p.stay = new Set(p.ids); }
        const at = found ? new Map(p.ids.map((id, n) => [id, n])) : null;
        const fits = belongs(w, p.stay), pass = passes(p.filters);
        const list = [...data.issues.values()].filter((i) => p.picked.has(i.id) || (fits(i) && pass(i)));
        list.sort((a, b) => (order === 'match' ? at!.get(a.id)! - at!.get(b.id)! : order === 'priority' ? priorityRank[a.priority] - priorityRank[b.priority] : order === 'updated' ? b.updated_at.localeCompare(a.updated_at) : 0) || b.created_at.localeCompare(a.created_at) || b.number - a.number);
        // An open epic usually only follows what's under it: it isn't work to pick up, so it comes after the work.
        const lines: Line[] = [], headOf = (i: Issue) => (group === 'status' ? (i.issue_type === 'epic' && isOpen(i) ? 'epic' : i.status) : group === 'priority' ? i.priority : group === 'assignee' ? i.assignee_id ?? '' : i.parent_id ?? '');
        if (group === 'none') lines.push(...list.map((issue) => ({ issue })));
        else {
            const by = new Map<string, Issue[]>();
            for (const i of list) { const k = headOf(i); (by.get(k) ?? by.set(k, []).get(k)!).push(i); }
            const face = (k: string): [string, React.ReactNode, number] => k === 'epic' ? ['Epics', <Icon is="parent" />, statusRank.backlog + 0.5]
                : group === 'status' ? [statusName[k as Issue['status']], <StatusIcon is={k as Issue['status']} />, statusRank[k as Issue['status']]]
                : group === 'priority' ? [PRIORITY.find((x) => x[0] === k)![1], <PriorityIcon is={k as Issue['priority']} />, priorityRank[k as Issue['priority']]]
                : group === 'assignee' ? [k ? data.known.get(k)?.name ?? 'Someone' : 'No assignee', <Face id={k || null} />, k === data.me ? -1 : k ? 0 : 9]
                : [data.issues.get(k)?.title ?? 'No epic', <Icon is="parent" />, k ? 0 : 9];
            const ends = (k: string) => (w.view === 'all' || group !== 'status') && p.shut.has(k);
            for (const [k, name, icon] of [...by.keys()].map((k) => [k, ...face(k)] as const).sort((a, b) => a[3] - b[3] || a[1].localeCompare(b[1]))) {
                if (group === 'status' && (k === 'done' || k === 'canceled') && by.get(k)!.length > 1) by.get(k)!.sort((a, b) => (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at));
                lines.push({ head: k, name, icon, count: by.get(k)!.length, shut: ends(k) });
                lines.push(...by.get(k)!.filter((i) => !ends(k) || p.picked.has(i.id)).map((issue) => ({ issue })));
            }
        }
        const ids = lines.flatMap((l) => ('issue' in l ? [l.issue.id] : []));
        // Here only because they're selected: they don't fit any more, or their group is closed.
        const out = new Set(p.picked.size ? list.filter((i) => !(fits(i) && pass(i)) && !(w.view === 'triage' && i.status === 'backlog' && isMine(p, i))).map((i) => i.id) : []);
        return { lines, ids, odd: out.size, fit: p.picked.size ? ids.filter((id) => { const i = data.issues.get(id)!; return !out.has(id) && !(group !== 'none' && p.shut.has(headOf(i)) && (w.view === 'all' || group !== 'status')); }) : ids, total: list.length };
    }, [version, screen.path, w.view === 'triage' ? 0 : [...p.shut].join(), p.filters, p.picked, group, order]);
}

export function List({ version }: { version: number }) {
    const w = where(), key = listKey(w), p = place(key), split = w.view === 'triage', tall = split ? TALLER : TALL;
    // Another filter, another selection: what it hides isn't selected.
    const other = p.under !== p.filters;
    if (other) {
        const pass = passes(p.filters), left = p.whole?.[1] === p.picked, wider = left && p.filters.length === p.under?.length;
        // Two values in one filter come one after the other, and the second may let back in what the first hid.
        const from = wider ? p.whole![0] : p.picked;
        if (from.size) { p.picked = new Set([...from].filter((id) => { const i = data.issues.get(id); return i && pass(i); })); p.whole = [from, p.picked]; }
        p.under = p.filters;
    }
    const { lines, ids, fit, odd, total } = useLines(w, version);
    const { ref, from, to, onScroll } = useWindow(lines.length, tall, p.scroll);
    const [byKey, setByKey] = useState(true);
    // It left the list. Its place is that of the first one under it that's still here.
    const now = p.focus ? data.issues.get(p.focus) : undefined, left = !!p.focus && !ids.includes(p.focus), yours = p.acts !== data.acts;
    // You may have gone through others on their own pages since.
    const same = p.was?.id === p.focus;
    if (left && p.was) { const here = new Set(ids), next = p.was.ids.slice((same ? p.was.at : p.was.ids.indexOf(p.focus!)) + 1).find((id) => here.has(id)); p.at = next ? ids.indexOf(next) : ids.length; }
    // In triage what's in front of you changes only when you go on, deal with it, or look for something else:
    // whatever else took it away, and even if that was you, the next click is about this one.
    const dealt = !!now && now.status !== 'backlog' && ((yours && now.status !== p.was?.status) || (same && !!p.was?.dealt));
    const held = left && (split ? !other && p.acts !== undefined && !dealt && (yours || data.caught > 0 || p.hold === p.focus)
        : screen.peek && p.hold === p.focus && !!now);
    if (held) p.hold = p.focus;
    else if (left) p.focus = ids[Math.min(p.at, ids.length - 1)] ?? null;
    if (split && !p.focus) p.focus = ids[0] ?? null;
    if (p.focus && !held) p.at = ids.indexOf(p.focus);
    const front = data.issues.get(p.focus ?? '');
    p.was = { ...(held && p.was ? { ids: p.was.ids, at: same ? p.was.at : p.was.ids.indexOf(p.focus!) } : { ids, at: p.at }), id: p.focus, status: front?.status, dealt: !left && dealt, name: front ? nameOf(front.id) : same ? p.was?.name : undefined };
    p.acts = data.acts;
    if (p.picked.size) {
        // Deleted. If none are left, the next key must not be about whichever ticket is nearest.
        const there = [...p.picked].filter((id) => data.issues.has(id));
        if (there.length < p.picked.size) { p.picked = new Set(there); if (!there.length && !split) p.focus = null; }
    }
    const title = w.view === 'sprint' ? activeSprint(project()?.id ?? '')?.name ?? 'Sprint' : w.view === 'search' ? `“${w.key}”` : TITLES[w.view];
    current.ids = ids; current.fit = fit; current.title = title;
    current.move = (d, grow) => {
        if (!ids.length) { if (held) { p.focus = null; changed(); } return; }
        const was = p.focus ? ids.indexOf(p.focus) : -1;
        const next = ids[Math.max(0, Math.min(ids.length - 1, held ? p.at + Math.min(d, 0) : was < 0 ? (d > 0 ? 0 : ids.length - 1) : was + d))];
        if (grow) { p.picked = new Set(p.picked); if (p.picked.has(next) && p.focus) p.picked.delete(p.focus); else { if (p.focus) p.picked.add(p.focus); p.picked.add(next); } }
        p.focus = next; setByKey(true); changed();
    };
    useLayoutEffect(() => {
        if (!byKey || !p.focus) return;
        const n = lines.findIndex((l) => 'issue' in l && l.issue.id === p.focus), el = ref.current!;
        const top = n * tall, head = split ? 0 : tall;
        if (top - head * 2 < el.scrollTop) el.scrollTop = Math.max(0, top - head * 2);
        else if (top + tall * 3 > el.scrollTop + el.clientHeight) el.scrollTop = top + tall * 3 - el.clientHeight;
    }, [p.focus, lines, byKey]);
    const on = useCallback((what: string, id: string, el: Element) => {
        const q = place(key);
        if (what === 'open' && !q.picked.size) { q.focus = id; if (where().view === 'triage') changed(); else openIssue(id, { ids: current.ids, title: current.title }); return; }
        if (what === 'hover' && where().view === 'triage') return;
        if (what === 'range' && q.focus) { const a = current.ids.indexOf(q.from ?? q.focus), b = current.ids.indexOf(id); q.picked = new Set([...q.picked, ...current.ids.slice(Math.min(a, b), Math.max(a, b) + 1)]); }
        else if (what === 'pick' || what === 'open') { q.picked = new Set(q.picked); if (!q.picked.delete(id)) q.picked.add(id); q.from = id; }
        q.focus = id; setByKey(false); changed();
        if (what === 'status' || what === 'priority' || what === 'assignee') show({ ...({ status: pickStatus, priority: pickPriority, assignee: pickAssignee }[what])(), at: el.getBoundingClientRect() });
    }, [key]);
    const focus = p.focus ? data.issues.get(p.focus) : null;
    let stuck: Line | undefined;
    for (let n = Math.floor((ref.current?.scrollTop ?? p.scroll) / tall); n >= 0 && !stuck; n--) if (lines[n] && 'head' in lines[n]) stuck = lines[n];
    const head = (l: Head) => <button key={`h${l.head}`} className="group" onClick={() => { p.shut = new Set(p.shut); if (!p.shut.delete(l.head)) p.shut.add(l.head); changed(); }}><Icon is={l.shut ? 'right' : 'down'} />{l.icon}<b>{l.name}</b><span className="note">{l.count}</span></button>;
    // Titles line up whatever the numbers: the column fits the longest one.
    const longest = useMemo(() => ids.reduce((was, id) => { const k = data.issues.get(id)?.identifier ?? ''; return k.length > was.length ? k : was; }, ''), [ids]);
    const rows = (
        <div className="rows" ref={ref} role="grid" aria-label={title} data-split={split || undefined} style={{ '--longest': JSON.stringify(longest), '--tall': `${tall}px` } as CSSProperties} onScroll={() => { p.scroll = ref.current!.scrollTop; onScroll(); }}>
            {stuck && <div className="stuck">{head(stuck as Head)}</div>}
            <div style={{ height: lines.length * tall + (split ? 0 : 48), position: 'relative' }}>
                <div style={{ transform: `translateY(${from * tall}px)` }}>
                    {lines.slice(from, to).map((l) => 'issue' in l
                        ? split ? <button key={l.issue.id} className="row slim" data-placed={!isNew(l.issue) || undefined} data-id={l.issue.id} data-picked={p.picked.has(l.issue.id) || undefined} aria-pressed={p.picked.size ? p.picked.has(l.issue.id) : undefined} data-focus={l.issue.id === p.focus || undefined} onClick={(e) => on('open', l.issue.id, e.currentTarget)}>{p.picked.size > 0 && <span className="box">{p.picked.has(l.issue.id) && <Icon is="check" />}</span>}<PriorityIcon is={l.issue.priority} /><span className="title" title={l.issue.title}>{l.issue.title}</span><span className="gap" /><span className="end"><span className="key">{l.issue.identifier}</span>{(!isNew(l.issue) || decided(l.issue)) && <span className="of">{decided(l.issue) && !data.approvals.get(l.issue.id)?.length ? <Verdict is={decided(l.issue)!.verdict} /> : l.issue.status === 'backlog' ? !isNew(l.issue) && <><Icon is="check" />{markOf(l.issue)}</> : <><StatusIcon is={l.issue.status} />{markOf(l.issue)}</>}{l.issue.assignee_id && <Face id={l.issue.assignee_id} size={16} />}</span>}</span></button>
                            : <Row key={l.issue.id} issue={l.issue} focused={l.issue.id === p.focus} picked={p.picked.has(l.issue.id)} on={on} blocked={isOpen(l.issue) && openBlockers(l.issue.id).length > 0} asks={!!data.approvals.get(l.issue.id)?.length} said={decided(l.issue)?.verdict}
                                parent={(p.group ?? 'status') !== 'epic' && w.view !== 'epic' && l.issue.parent_id ? data.issues.get(l.issue.parent_id)?.title : undefined} />
                        : head(l))}
                </div>
            </div>
            {!ids.length && !lines.length && <div className="empty">{w.view === 'triage' && !p.filters.length ? <><b>Nothing new</b><p>Tickets with no priority and no owner wait here until someone places them.</p></> : w.view === 'search' && !p.filters.length ? <><b>{p.asked && !p.unheard ? `Nothing matches “${w.key}”` : listedLooking(w.key!) ?? `Nothing matches “${w.key}”`}</b><p>Search again with <Keys k="/" /></p></> : p.filters.length ? <><b>Nothing matches these filters</b><p>Clear them with <Keys k="shift+f" /></p></> : <><b>Nothing here yet</b><p>Write the first one with <Keys k="c" /></p></>}</div>}
        </div>
    );
    return (
        <main className="panel">
            <Bar title={title}>
                {['active', 'backlog', 'all'].includes(w.view) && <nav className="tabs">{(['active', 'backlog', 'all'] as const).map((v) => <button key={v} aria-current={v === w.view || undefined} onClick={() => go(`/next/${w.project}/${v}`)}>{TITLES[v]}</button>)}</nav>}
                <span className="note">{split && project() ? leftToPlace(ids.map((id) => data.issues.get(id)!), newIn(project()!), p.filters.length > 0) : total}</span>
                {p.filters.map((f) => <span className="chip" key={f.field}>{f.label} {f.field === 'title' ? 'has' : 'is'} <b>{f.values.map((v) => v.label).join(' or ')}</b><button aria-label={`Remove ${f.label} filter`} onClick={() => { p.filters = p.filters.filter((x) => x !== f); changed(); }}><Icon is="x" /></button></span>)}
                <span className="gap" />
                {!split && <><Tool id="filter" icon="filter" name="Filter" k="f" /><Tool id="display" icon="sliders" name="Group and order" k="shift+v" /></>}
                {w.view === 'sprint' && <Tool id="details" icon="side" name="Details" k="mod+i" />}
            </Bar>
            <div className="body">{rows}{split && (focus ? <IssueView issue={focus} /> : <div className="issue">{p.focus && <div className="empty"><b>{p.was?.name ?? 'This one'} isn’t there any more</b><p>{ids.length ? 'J goes on to the next one.' : 'Nothing else is waiting here.'}</p></div>}</div>)}{w.view === 'sprint' && screen.details && <SprintSide />}</div>
            {p.picked.size > 0 && !screen.peek && <div className="picked float"><b>{p.picked.size} selected</b>{odd > 0 && <span className="note">{odd} no longer {odd === 1 ? 'fits' : 'fit'} this list</span>}{fit.some((id) => !p.picked.has(id)) ? <button onClick={() => { p.picked = new Set(fit); changed(); }}>Select all {fit.length} <Keys k="mod+a" /></button> : ids.length < total && <span className="note">{total - ids.length} more in closed groups</span>}{split && <><button onClick={once(() => first())}>Accept <Keys k="1" /></button><button onClick={once(() => second())}>Cancel <Keys k="2" /></button></>}<button onClick={() => show(pickStatus())}>Status <Keys k="s" /></button><button onClick={() => show(pickPriority())}>Priority <Keys k="p" /></button><button onClick={() => show(pickAssignee())}>Assignee <Keys k="a" /></button><span className="note">More <Keys k="mod+k" /></span><button className="quiet" aria-label="Clear the selection" onClick={() => { p.picked = new Set(); changed(); }}><Icon is="x" /></button></div>}
            {screen.peek && focus && <div className="peek float"><IssueView issue={focus} /></div>}
        </main>
    );
}

export const Tool = ({ id, icon, name, k }: { id: string; icon: Parameters<typeof Icon>[0]['is']; name: string; k: string }) => (
    <button className="quiet tool" data-part={id} aria-label={name} title={name} onClick={() => { const n = COMMANDS.find((c) => c.id === id)!.run(); if (n) show(n); }}><Icon is={icon} /><Keys k={k} /></button>
);
export const Bar = ({ title, children }: { title: string; children?: React.ReactNode }) => (
    <header className="bar">{!screen.side && <Tool id="side" icon="side" name="Sidebar" k="[" />}<h1>{title}</h1>{children}</header>
);

/** What a sprint in limbo waits for, and who may answer each. */
export function Owes({ project: id }: { project: string }) {
    const all = data.owed.get(id) ?? [];
    return all.length > 0 && <ul className="owed">{all.map((r) => <li key={r.id}><b>{r.name}</b>: {needed(r)}</li>)}</ul>;
}

/** Is this sprint going well, and what is in the way? */
function SprintSide() {
    const s = activeSprint(project()?.id ?? '');
    if (!s) return <aside className="details"><p className="note">No sprint is running.</p></aside>;
    const mine = [...data.issues.values()].filter((i) => i.sprint_id === s.id), open = mine.filter(isOpen);
    const sum = (l: Issue[]) => l.reduce((n, i) => n + (i.estimate ?? 1), 0);
    const moving = sum(open.filter((i) => i.status !== 'todo' && i.status !== 'backlog')), left = s.budget === null ? null : s.budget - s.points_spent;
    const asks = open.filter((i) => data.approvals.get(i.id)?.length), stuck = open.filter((i) => openBlockers(i.id).length);
    const all = s.points_spent + sum(open), whole = Math.max(1, s.budget ?? 0, all), over = left !== null && sum(open) > left;
    const word = s.limbo ? 'Closed, waiting on its rituals' : left === null ? 'Running, with no budget' : left <= 0 ? 'The budget is spent' : over ? 'More open than fits' : 'On course';
    const why = s.limbo ? 'The next sprint starts when they are answered.' : left === null ? `${points(sum(open))} still open.` : left < 0 ? `${points(-left)} over. Close the sprint before anything else can finish.` : `${points(left)} left of ${s.budget}, and ${points(sum(open))} still open.${over ? ' Move some to the next sprint.' : ''}`;
    const part = (n: number) => `${(n / whole) * 100}%`;
    const block = (name: string, list: Issue[], note: (i: Issue) => string[]) => list.length > 0 && <div className="related"><h3>{name}</h3>{list.map((i) => <button key={i.id} className="prop tall" onClick={() => openIssue(i.id, { ids: list.map((x) => x.id), title: name })}><StatusIcon is={i.status} /><span>{i.title}{note(i).map((x) => <small key={x}>{x}</small>)}</span></button>)}</div>;
    const people = [...new Set(open.map((i) => i.assignee_id))].map((id) => ({ id, n: sum(open.filter((i) => i.assignee_id === id)) })).sort((a, b) => b.n - a.n);
    return (
        <aside className="details sprint">
            <h2>{word}</h2><p className="why">{why}</p>{s.limbo && <Owes project={s.project_id} />}
            <div className="budget" role="img" aria-label={`${s.points_spent} of ${s.budget ?? 'no'} points spent`}><i style={{ width: part(s.points_spent) }} /><i style={{ width: part(moving) }} />{s.budget !== null && whole > s.budget && <b title={`Budget: ${s.budget}`} style={{ left: part(s.budget) }} />}</div>
            {s.budget !== null && whole > s.budget && <p className="budget-is" style={{ '--at': part(s.budget) } as CSSProperties}>Budget: {s.budget}</p>}
            <dl><dt><Dot c="var(--done)" />Finished</dt><dd>{points(s.points_spent)}{s.budget !== null && <span className="note"> of {s.budget}</span>}</dd><dt><Dot c="var(--in-progress)" />Under way</dt><dd>{points(moving)}</dd><dt><Dot c="var(--faint)" />Not started</dt><dd>{points(sum(open) - moving)}</dd></dl>
            {!asks.length && !stuck.length && <p className="note">Nothing is in the way.</p>}
            {block('Waiting on you', asks, (i) => [`${data.approvals.get(i.id)![0].requested_by_name} asks for approval`])}
            {block('Blocked', stuck, (i) => openBlockers(i.id).map((b) => { const x = data.issues.get(b)!; return `by ${x.identifier}  ${x.title} (${x.assignee_id === data.me ? 'yours' : x.assignee_id ? data.known.get(x.assignee_id)?.name ?? 'somebody else’s' : 'nobody has it'})`; }))}
            <div className="related"><h3>Still open</h3>{people.map((x) => <div className="prop" key={x.id ?? ''}><Face id={x.id} /><span>{x.id ? data.known.get(x.id)?.name ?? 'Someone' : 'No assignee'}</span><span className="gap" /><span className="note">{x.n}</span></div>)}</div>
        </aside>
    );
}
