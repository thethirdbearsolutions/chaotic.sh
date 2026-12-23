/**
 * What needs you, what is in your hands, what is worth a look, and what you
 * can skip. All the judging is here, in functions of the data alone.
 */
import type { Approval, Comment, Entry, Issue, Person, Project, Sprint } from './types.ts';
import { count, lasting, plain, points, priorityRank, when } from './words.ts';

export interface World {
    me: string; projects: Project[]; people: ReadonlyMap<string, Person>; issues: ReadonlyMap<string, Issue>; sprints: Sprint[];
    comments: ReadonlyMap<string, Comment[]>; approvals: ReadonlyMap<string, Approval[]>; inbox: Entry[];
    /** When you were last here, before now. */ since: string;
    /** What you've put away that isn't a notice: which line, and what it was about then. */ away: ReadonlySet<string>;
}
export type Part = 'needs' | 'yours' | 'look' | 'rest';
export const PARTS: [Part, string][] = [['needs', 'Needs you'], ['yours', 'In your hands'], ['look', 'Worth a look'], ['rest', 'While you were away']];
export interface Section { name: string; issues: Issue[]; note?: (i: Issue) => string }
export interface Line {
    /** A ticket's own id where it's about one, so there's never more than one line for it. */
    id: string; part: Part; title: string; line: string; at: string;
    kind: 'stopped' | 'approve' | 'back' | 'question' | 'yours' | 'quiet' | 'nobody' | 'drift' | 'project' | 'new' | 'skip' | 'notice';
    who: string | null; issue?: Issue; entries: Entry[]; fresh: boolean;
    /** Said to you: shown first, in full. */ words?: { by: string | null; text: string; at: string };
    /** Putting it away lasts until this is something else. None: it can't be put away. */ stamp?: string;
    project?: Project; sprint?: Sprint; report?: Report; sections?: Section[];
}

const HOUR = 3600e3;
const age = (at: string) => Date.now() - Date.parse(at);
const open = (i: Issue) => i.status !== 'done' && i.status !== 'canceled';
const agent = (w: World, id: string | null) => !!id && !!w.people.get(id)?.is_agent;
const nameOf = (w: World, id: string | null, name?: string | null) => (id && w.people.get(id)?.name) || name || 'Someone';
const asks = (text: string | null) => !!text && /\?(\s|$|[)"'*_])/.test(text);
/** When it was last changed or talked about. */
export function touched(w: World, i: Issue) {
    const said = w.comments.get(i.id)?.reduce((at, c) => (c.created_at > at ? c.created_at : at), '') ?? '';
    return said > i.updated_at ? said : i.updated_at;
}
export const unplaced = (i: Issue) => i.status === 'backlog' && i.priority === 'no_priority' && !i.assignee_id && i.issue_type !== 'epic';

// ---- did the work go where you asked? ----------------------------------------------
export interface Report { asked: Issue[]; unasked: Issue[]; doing: Issue[]; goals: { epic: Issue; done: number; doing: number }[]; drifting: boolean }
/** Asked for: a person filed it, or a person made the epic it serves. The rest is work agents found for themselves. */
export function askedFor(w: World, i: Issue) {
    const epic = i.parent_id ? w.issues.get(i.parent_id) : undefined;
    return !agent(w, i.creator_id) || (!!epic && !agent(w, epic.creator_id));
}
export function reportOn(w: World, project: string): Report {
    const all = [...w.issues.values()].filter((i) => i.project_id === project && i.issue_type !== 'epic');
    const over = all.filter((i) => i.status === 'done' && (i.completed_at ?? i.updated_at) >= w.since).sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
    const asked = over.filter((i) => askedFor(w, i)), unasked = over.filter((i) => !asked.includes(i)), doing = all.filter((i) => i.status === 'in_progress');
    const goals = new Map<string, { epic: Issue; done: number; doing: number }>();
    for (const [list, what] of [[over, 'done'], [doing, 'doing']] as const) for (const i of list) {
        const epic = i.parent_id ? w.issues.get(i.parent_id) : undefined;
        if (!epic || agent(w, epic.creator_id)) continue;
        const g = goals.get(epic.id) ?? { epic, done: 0, doing: 0 };
        g[what]++; goals.set(epic.id, g);
    }
    return { asked, unasked, doing, goals: [...goals.values()].filter((g) => g.done).sort((a, b) => b.done - a.done), drifting: over.length >= 4 && unasked.length > asked.length };
}

// ---- the desk ------------------------------------------------------------------------
export function desk(w: World): Line[] {
    const lines: Line[] = [], had = new Set<string>(), skip: Entry[] = [];
    const add = (l: Omit<Line, 'entries' | 'fresh'> & { entries?: Entry[] }) => {
        const entries = l.entries ?? [];
        if (l.issue) had.add(l.issue.id);
        if (!l.stamp || !w.away.has(`${l.id} ${l.stamp}`) || entries.length) lines.push({ ...l, entries, fresh: entries.some((e) => !e.read_at) });
    };
    const busy = new Set([...w.issues.values()].filter((i) => i.status === 'in_progress').map((i) => i.assignee_id));
    const idle = (id: string | null) => agent(w, id) && !busy.has(id);

    for (const p of w.projects) {
        const s = w.sprints.find((x) => x.project_id === p.id && x.status === 'active');
        if (s && !s.limbo && !s.closing && s.budget !== null && s.points_spent > s.budget)
            add({ id: `sprint:${s.id}`, part: 'needs', kind: 'stopped', who: null, project: p, sprint: s, at: s.activated_at ?? '', title: `${p.name} has stopped`, line: `${s.name} has spent ${s.points_spent} of its ${points(s.budget)}. Nothing can start or finish until it's closed.` });
    }
    // Every notice about one ticket is one line.
    const by = new Map<string, Entry[]>();
    for (const e of w.inbox) { const k = (e.issue_id && w.issues.has(e.issue_id) ? e.issue_id : e.id); (by.get(k) ?? by.set(k, []).get(k)!).push(e); }
    for (const [id, all] of by) {
        const entries = all.sort((a, b) => b.created_at.localeCompare(a.created_at)), issue = w.issues.get(id), is = (...kinds: string[]) => entries.find((e) => kinds.includes(e.kind));
        const said = (e: Entry) => ({ by: e.source_user_id, text: e.body ?? '', at: e.created_at }), who = (e: Entry) => nameOf(w, e.source_user_id, e.source_user_name);
        const line = (e: Entry, more: Pick<Line, 'part' | 'kind' | 'line'> & Partial<Line>) => add({ id, issue, entries, who: e.source_user_id, at: e.created_at, title: issue?.title ?? e.title, ...more });
        const wants = w.approvals.get(id)?.length ? is('review_requested', 'gate_pending') : undefined;
        const mention = entries.find((e) => e.kind === 'mention' && (asks(e.body) || !agent(w, e.source_user_id)));
        let e: Entry | undefined;
        if (wants) line(wants, { part: 'needs', kind: 'approve', line: idle(wants.source_user_id) ? `${who(wants)} is stopped until you decide` : `${who(wants)} asks for your approval` });
        else if ((e = is('sprint_ritual'))) line(e, { part: 'needs', kind: 'notice', line: plain(e.body ?? '') || e.title });
        else if ((e = is('gate_rejected'))) line(e, { part: 'needs', kind: 'back', line: `${who(e)} sent it back: ${plain(e.body ?? '')}`, words: said(e) });
        else if (mention && !answered(w, id, mention.created_at)) line(mention, { part: 'needs', kind: 'question', line: `${who(mention)}: ${plain(mention.body ?? '')}`, words: said(mention) });
        else if ((e = is('part_review'))) line(e, { part: 'needs', kind: 'notice', line: plain(e.body ?? '') || e.title });
        else if ((e = is('children_closed', 'push_device_added'))) line(e, { part: 'look', kind: 'notice', line: plain(e.body ?? '') || e.title });
        // What's in your hands comes below, with its notices.
        else if (!(issue && issue.assignee_id === w.me && open(issue))) skip.push(...entries);
    }
    const running = new Set(w.sprints.filter((s) => s.status === 'active').map((s) => s.id));
    for (const i of w.issues.values()) {
        if (i.assignee_id !== w.me || !open(i) || i.issue_type === 'epic' || had.has(i.id)) continue;
        const entries = by.get(i.id) ?? [], given = entries.find((e) => e.kind === 'assignment'), last = w.comments.get(i.id)?.reduce((a, c) => (c.created_at > a.created_at ? c : a));
        const doing = i.status === 'in_progress';
        // The last word is somebody else's, and it's your turn.
        if (last && last.author_id && last.author_id !== w.me && (given || asks(last.content))) {
            add({ id: i.id, part: 'needs', kind: 'question', issue: i, entries, who: last.author_id, at: last.created_at, title: i.title, stamp: last.id,
                line: `${nameOf(w, last.author_id, last.author_name)}: ${plain(last.content)}`, words: { by: last.author_id, text: last.content, at: last.created_at } });
        } else if (doing || given || (i.status === 'todo' && i.sprint_id && running.has(i.sprint_id)))
            add({ id: i.id, part: 'yours', kind: 'yours', issue: i, entries, who: given?.source_user_id ?? null, at: given?.created_at ?? i.updated_at, title: i.title, stamp: i.status,
                line: doing ? 'You are on this' : given ? `${nameOf(w, given.source_user_id, given.source_user_name)} assigned it to you` : 'In this sprint, not started' });
    }
    // Agents who have said and done nothing for hours, on anything they have. One who waits for you has a reason.
    const waiting = new Set(lines.filter((l) => l.part === 'needs').map((l) => l.who)), on = new Map<string, Issue[]>();
    for (const i of w.issues.values()) if (i.status === 'in_progress' && agent(w, i.assignee_id) && i.issue_type !== 'epic') (on.get(i.assignee_id!) ?? on.set(i.assignee_id!, []).get(i.assignee_id!)!).push(i);
    for (const [id, list] of on) {
        const [i, ...others] = list.map((x) => ({ x, at: touched(w, x) })).sort((a, b) => b.at.localeCompare(a.at));
        if (waiting.has(id) || had.has(i.x.id) || age(i.at) < 4 * HOUR) continue;
        add({ id: i.x.id, part: 'look', kind: 'quiet', issue: i.x, who: id, at: i.at, title: i.x.title, stamp: i.at, line: `${nameOf(w, id)} has gone quiet: ${lasting(i.at)} since the last word${others.length ? `, and ${others.length} more under way` : ''}` });
    }
    for (const p of w.projects) {
        const nobody = [...w.issues.values()].filter((i) => i.project_id === p.id && i.priority === 'urgent' && i.status === 'todo' && !i.assignee_id && !agent(w, i.creator_id) && !had.has(i.id) && age(i.created_at) > 24 * HOUR).sort((a, b) => a.created_at.localeCompare(b.created_at));
        if (nobody.length === 1) add({ id: nobody[0].id, part: 'look', kind: 'nobody', issue: nobody[0], who: null, at: nobody[0].created_at, title: nobody[0].title, stamp: 'nobody', line: `Urgent for ${lasting(nobody[0].created_at)}, and nobody has it` });
        else if (nobody.length) add({ id: `nobody:${p.id}`, part: 'look', kind: 'nobody', project: p, who: null, at: nobody[0].created_at, title: `${nobody.length} urgent tickets have nobody`, stamp: nobody.map((i) => i.id).sort().at(-1) + String(nobody.length), line: `${p.name}, the oldest for ${lasting(nobody[0].created_at)}`, sections: [{ name: '', issues: nobody, note: (i) => lasting(i.created_at) }] });

        const r = reportOn(w, p.id), n = r.asked.length + r.unasked.length;
        if (n) add({ id: `project:${p.id}`, part: r.drifting ? 'look' : 'rest', kind: r.drifting ? 'drift' : 'project', project: p, who: null, at: (r.asked[0] ?? r.unasked[0]).completed_at ?? w.since, title: r.drifting ? `${p.name} has drifted` : p.name, stamp: w.since, report: r,
            line: r.drifting ? `${r.unasked.length} of ${count(n, 'finished ticket')} were not asked for` : `${count(n, 'ticket')} finished, ${r.doing.length} under way`,
            sections: [{ name: 'What you asked for', issues: r.goals.map((g) => g.epic), note: (i: Issue) => { const g = r.goals.find((x) => x.epic.id === i.id)!; return `${g.done} finished${g.doing ? `, ${g.doing} under way` : ''}`; } },
                { name: 'Found by agents themselves', issues: r.unasked, note: (i: Issue) => nameOf(w, i.assignee_id, '') }, { name: 'Finished, as asked', issues: r.asked, note: (i: Issue) => nameOf(w, i.assignee_id, '') }].filter((s) => s.issues.length) });

        const fresh = [...w.issues.values()].filter((i) => i.project_id === p.id && unplaced(i) && i.creator_id !== w.me && i.created_at >= w.since).sort((a, b) => b.created_at.localeCompare(a.created_at));
        if (fresh.length) add({ id: `sort:${p.id}`, part: 'rest', kind: 'new', project: p, who: null, at: fresh[0].created_at, title: `${count(fresh.length, 'new ticket')} to place`, stamp: fresh[0].id, line: `${p.name}, since ${when(w.since)}`, sections: [{ name: '', issues: fresh, note: (i) => nameOf(w, i.creator_id, i.creator_name) }] });
    }
    if (skip.length) {
        const ids = new Set(skip.map((e) => e.issue_id));
        lines.push({ id: 'skip', part: 'rest', kind: 'skip', who: null, entries: skip, fresh: skip.some((e) => !e.read_at), at: skip.reduce((at, e) => (e.created_at > at ? e.created_at : at), ''), title: `${count(skip.length, 'notice')} you can skip`, line: 'You were told, and nothing waits on you',
            sections: [{ name: '', issues: [...ids].map((id) => w.issues.get(id ?? '')).filter((i): i is Issue => !!i), note: (i) => told(w, skip.find((e) => e.issue_id === i.id)!, i) }] });
    }
    // What stops everyone, then who has nothing else to do, then the longest wait.
    const weight = (l: Line) => (l.kind === 'stopped' ? 0 : idle(l.who) ? 1 : 2), rank = (l: Line) => PARTS.findIndex(([p]) => p === l.part);
    const mine = (l: Line) => (l.issue!.status === 'in_progress' ? 0 : l.entries.length ? 1 : 2);
    return lines.sort((a, b) => rank(a) - rank(b) || (a.part === 'needs' ? weight(a) - weight(b) || a.at.localeCompare(b.at)
        : a.part === 'yours' ? mine(a) - mine(b) || priorityRank[a.issue!.priority] - priorityRank[b.issue!.priority] || b.at.localeCompare(a.at)
        : a.part === 'look' ? Number(b.kind === 'drift') - Number(a.kind === 'drift') || b.at.localeCompare(a.at) : Number(a.kind === 'skip') - Number(b.kind === 'skip')) || a.id.localeCompare(b.id));
}
/** Why you were told. */
const told = (w: World, e: Entry, i: Issue) => {
    const who = nameOf(w, e.source_user_id, e.source_user_name), body = plain(e.body ?? '');
    return e.kind === 'assignment' ? `${who} assigned it to you` : body && body !== i.title ? (e.kind === 'mention' ? `${who}: ${body}` : body) : e.title;
};
/** Have you said anything there since? */
const answered = (w: World, id: string, at: string) => !!w.comments.get(id)?.some((c) => c.author_id === w.me && c.created_at > at);
