/**
 * What needs you, what is in your hands, what is worth a look, and what you
 * can skip. All the judging is here, in functions of the data alone.
 */
import type { Activity, Approval, Comment, Entry, Issue, Person, Principal, Project, Sprint } from './types.ts';
import { count, lasting, plain, points, priorityRank, statusName, when } from './words.ts';

export interface World {
    me: string; projects: Project[]; people: ReadonlyMap<string, Person>; /** Those no longer on the roster too. */ known: ReadonlyMap<string, { name: string; is_agent: boolean }>; issues: ReadonlyMap<string, Issue>; sprints: Sprint[];
    comments: ReadonlyMap<string, Comment[]>; inbox: Entry[];
    /** What waits for you to approve, and what waits for anybody. */ approvals: ReadonlyMap<string, Approval[]>; waiting: ReadonlyMap<string, Approval[]>;
    /** Every comment in the team since then is here. Of older ones, some are. */ heard: string;
    /** When you were last here, before now. */ since: string;
    /** What you've put away that isn't a notice, what it was about then, and when. */ away: ReadonlyMap<string, string>;
    /** What was done to a ticket and by whom, for those we've asked about. */ activity: ReadonlyMap<string, Activity[]>;
}
export type Part = 'needs' | 'yours' | 'look' | 'rest';
export const PARTS: [Part, string][] = [['needs', 'Needs you'], ['yours', 'In your hands'], ['look', 'Worth a look'], ['rest', 'While you were away']];
export interface Section { name: string; issues: Issue[]; note?: (i: Issue) => string }
export interface Line {
    /** A ticket's own id where it's about one, so there's never more than one line for it. */
    id: string; part: Part; title: string; line: string; at: string;
    kind: 'stopped' | 'limbo' | 'approve' | 'back' | 'question' | 'yours' | 'told' | 'quiet' | 'nobody' | 'drift' | 'project' | 'new' | 'skip' | 'notice';
    who: string | null; issue?: Issue; entries: Entry[]; fresh: boolean;
    /** Said to you: shown first, in full. */ words?: Words; said?: (Words & { issue: Issue })[];
    /** Remembered when it's put away, for it stays away until it would be about something else. */ asides?: string[]; /** When it was last about something new. */ news?: string;
    /** The document it's about. */ paper?: string; project?: Project; sprint?: Sprint; report?: Report; sections?: Section[];
}
export interface Words { by: string | null; text: string; at: string; asks: boolean }

const HOUR = 3600e3;
const age = (at: string) => Date.now() - Date.parse(at);
const open = (i: Issue) => i.status !== 'done' && i.status !== 'canceled';
/** People leave the roster, and so do agents nobody has used for a week. What they did still says which they were. */
const agent = (w: World, id: string | null, as?: Principal | null) => !!id && (w.known.get(id)?.is_agent ?? !!as?.is_agent);
const nameOf = (w: World, id: string | null, name?: string | null) => (id && w.known.get(id)?.name) || name || 'Someone';
/** Whose name it is, where that's all there is to go by. `likely` settles it between two of one name. */
export function byName(w: Pick<World, 'people' | 'known'>, name: string, likely?: string | null): string | null {
    if (likely && w.known.get(likely)?.name === name) return likely;
    const called = (all: ReadonlyMap<string, { name: string }>) => [...all].filter(([, p]) => p.name === name), here = called(w.people), all = here.length ? here : called(w.known);
    return all.length === 1 ? all[0][0] : null;
}
/** Who waits for your approval. An older server gives no id; a notice that asks for a review is from whoever attested. */
export const asker = (w: Pick<World, 'people' | 'known'>, a: Approval, issue: Issue, notice?: Entry) => a.requested_by ?? (notice?.kind === 'review_requested' ? notice.source_user_id : null) ?? byName(w, a.requested_by_name, issue.assignee_id);
/**
 * Does it want something from you? A guess, so it errs towards yes, and what it
 * says no to is still shown as having been said to you, never as skippable.
 */
export function asks(text: string | null) {
    // The server cuts a long comment short in its notice, and the question may be in the rest.
    if (!text) return false;
    if (text.length > 3700 && /…\s*$/.test(text)) return true;
    const t = text.replace(/```[\s\S]*?```|`[^`]*`|https?:\/\/\S+|\b(no|nothing|not)\b( \w+)? needed\b/gi, ' ');
    return /[?？]/.test(t) || /\b(blocked|stuck|waiting (for|on)|need(s|ed)?|decide|decision|approv(e|al)|prefer|tell me|can(no|’|')?t (continue|go on|proceed)|confirm|your call|up to you|let me know|please|can you|could you|would you)\b/i.test(t);
}
/** Does it speak to somebody, and not to you? */
const elsewhere = (w: World, text: string) => { const to = [...text.matchAll(/(?<![\w.])@([\w.:-]*\w)/g)].map((m) => m[1].toLowerCase()), me = w.people.get(w.me)?.mention_handle?.toLowerCase(); return to.length > 0 && !(me && to.includes(me)); };
export const unplaced = (i: Issue) => i.status === 'backlog' && i.priority === 'no_priority' && !i.assignee_id && i.issue_type !== 'epic';
/** What a row in triage says of a ticket: nothing while it's new. Thrown away or finished isn't placed. */
export const markOf = (i: Issue) => (unplaced(i) ? null : i.status === 'backlog' ? 'Placed' : statusName[i.status]);
/** How many are left to place, of those shown and of them all. */
export function leftToPlace(shown: Issue[], all: number, filtered: boolean) {
    const n = shown.filter(unplaced).length;
    return filtered ? `${n} of ${all} to place` : all ? `${all} to place` : shown.length ? 'None left to place' : '';
}

// ---- did the work go where you asked? ----------------------------------------------
export interface Report { asked: Issue[]; unasked: Issue[]; doing: Issue[]; goals: { epic: Issue; done: number; doing: number }[]; drifting: boolean }
/** Asked for: a person filed it, or a person made the epic it serves. The rest is work agents found for themselves. */
export function askedFor(w: World, i: Issue) {
    const epic = i.parent_id ? w.issues.get(i.parent_id) : undefined;
    return !agent(w, i.creator_id, i.creator) || (!!epic && !agent(w, epic.creator_id, epic.creator));
}
export function reportOn(w: World, project: string): Report {
    const all = [...w.issues.values()].filter((i) => i.project_id === project && i.issue_type !== 'epic');
    const over = all.filter((i) => i.status === 'done' && (i.completed_at ?? i.updated_at) >= w.since).sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
    const asked = over.filter((i) => askedFor(w, i)), unasked = over.filter((i) => !asked.includes(i)), doing = all.filter((i) => i.status === 'in_progress');
    const goals = new Map<string, { epic: Issue; done: number; doing: number }>();
    for (const [list, what] of [[over, 'done'], [doing, 'doing']] as const) for (const i of list) {
        const epic = i.parent_id ? w.issues.get(i.parent_id) : undefined;
        if (!epic || agent(w, epic.creator_id, epic.creator)) continue;
        const g = goals.get(epic.id) ?? { epic, done: 0, doing: 0 };
        g[what]++; goals.set(epic.id, g);
    }
    return { asked, unasked, doing, goals: [...goals.values()].filter((g) => g.done).sort((a, b) => b.done - a.done), drifting: over.length >= 4 && unasked.length > asked.length };
}

/**
 * When each of them last gave a sign of life: something they said, filed or
 * did, or a ticket handed to them, which starts the clock. A ticket's own time
 * doesn't say who changed it. Where that matters and we haven't asked, it
 * counts as theirs for now, and it's in `ask`.
 */
export function life(w: World) {
    const signs = new Map<string, string>(), ask: string[] = [], working = new Set<string>();
    const sign = (id: string | null, at: string) => { if (id && at > (signs.get(id) ?? '')) signs.set(id, at); };
    for (const list of w.comments.values()) for (const c of list) sign(c.author_id, c.created_at);
    for (const list of w.activity.values()) for (const a of list) {
        sign(a.user_id, a.created_at);
        if (a.activity_type === 'assigned') sign(a.new_value, a.created_at);
    }
    for (const i of w.issues.values()) {
        sign(i.creator_id, i.created_at);
        if (i.status === 'in_progress' && agent(w, i.assignee_id, i.assignee)) working.add(i.assignee_id!);
    }
    const recent = (at?: string) => !!at && age(at) < 4 * HOUR, own = new Map(signs);
    for (const i of w.issues.values()) {
        const id = i.assignee_id, known = w.activity.get(i.id), moved = known?.findLast((a) => a.activity_type === 'status_changed');
        if (!id) continue;
        if (moved) sign(id, moved.created_at);
        // Theirs from the start, which its history doesn't say.
        if (known && !known.some((a) => a.activity_type === 'assigned')) sign(id, i.created_at);
        // Changed again since we asked, or never asked.
        if (known && !(i.updated_at > (known.at(-1)?.created_at ?? '') && Date.parse(i.updated_at) - Date.parse(known.at(-1)?.created_at ?? i.created_at) > 60_000)) continue;
        sign(id, i.updated_at);
        if (!known && working.has(id) && !recent(own.get(id)) && recent(i.updated_at)) ask.push(i.id);
    }
    return { signs, ask };
}
/** Is what this line was about in another one now? Several of a kind become one line, and one again. */
export function movedTo(was: Line, lines: Line[]): Line | undefined {
    const tickets = (l: Line) => [l.issue, ...(l.sections ?? []).flatMap((s) => s.issues), ...(l.said ?? []).map((x) => x.issue)].flatMap((i) => (i ? [i.id] : [])), mine = new Set(tickets(was));
    return lines.find((l) => l.id !== was.id && ((was.report && l.report && was.project?.id === l.project?.id) || (l.kind === was.kind && ['told', 'nobody', 'quiet', 'new'].includes(l.kind) && tickets(l).some((id) => mine.has(id)))));
}

// ---- the desk ------------------------------------------------------------------------
/** Notices that tell you something and want nothing. Any kind not listed here is shown on its own. */
const SKIP = ['assignment', 'mention', 'review_approved', 'review_requested', 'gate_pending', 'gate_rejected', 'part_changed'];
export function desk(w: World): Line[] {
    const lines: Line[] = [], had = new Set<string>(), skip: Entry[] = [], told: Line[] = [];
    const add = (l: Omit<Line, 'entries' | 'fresh'> & { entries?: Entry[] }, to = lines) => {
        const entries = l.entries ?? [];
        if (l.issue) had.add(l.issue.id);
        if (entries.length || !l.asides?.length || !l.asides.every((a) => w.away.has(a) && w.away.get(a)! >= (l.news ?? ''))) to.push({ ...l, entries, fresh: entries.some((e) => !e.read_at) });
    };
    // Who is working on something.
    const busy = new Set<string | null>(), { signs } = life(w), on = new Map<string, Issue[]>(), waits = new Set<string | null>();
    for (const i of w.issues.values()) {
        if (w.waiting.get(i.id)?.length && !i.claim_pending_review) { waits.add(i.assignee_id); continue; }
        if (i.status !== 'in_progress' || !i.assignee_id || i.issue_type === 'epic') continue;
        busy.add(i.assignee_id);
        if (agent(w, i.assignee_id, i.assignee)) (on.get(i.assignee_id) ?? on.set(i.assignee_id, []).get(i.assignee_id)!).push(i);
    }
    const idle = (id: string | null) => agent(w, id) && !busy.has(id);
    /** The last thing said there, if it was said by somebody else. */
    const lastOf = (id: string) => { const c = w.comments.get(id)?.reduce((a, x) => (x.created_at > a.created_at ? x : a)); return c && c.author_id && c.author_id !== w.me ? c : undefined; };
    const theirs = (id: string) => w.comments.get(id)?.reduce((at, c) => (c.author_id !== w.me && c.created_at > at ? c.created_at : at), '');
    const heardOut = (id: string) => { const c = lastOf(id); return c ? [`said ${c.id}`] : []; };

    for (const p of w.projects) {
        const s = w.sprints.find((x) => x.project_id === p.id && x.status === 'active'), limbo = w.sprints.find((x) => x.project_id === p.id && x.limbo);
        if (limbo) { if (!w.inbox.some((e) => e.kind === 'sprint_ritual' && (e.project_id ?? p.id) === p.id)) add({ id: `limbo:${limbo.id}`, part: 'look', kind: 'limbo', who: null, project: p, sprint: limbo, at: '', asides: [`limbo ${limbo.id}`], title: `${p.name} is between sprints`, line: `${limbo.name} has rituals to finish before anything can move` }); } else if (s && !s.closing && s.budget !== null && s.points_spent > s.budget)
            add({ id: `sprint:${s.id}`, part: 'needs', kind: 'stopped', who: null, project: p, sprint: s, at: s.activated_at ?? '', title: `${p.name} has stopped`, line: `${s.name} has spent ${s.points_spent} of its ${points(s.budget)}. Nothing can start or finish until it's closed.` });
    }
    // Every notice about one ticket is one line.
    const by = new Map<string, Entry[]>();
    for (const e of w.inbox) { const k = (e.issue_id && w.issues.has(e.issue_id) ? e.issue_id : e.document_id && e.document_title ? e.document_id : e.id); (by.get(k) ?? by.set(k, []).get(k)!).push(e); }
    for (const all of by.values()) all.sort((a, b) => b.created_at.localeCompare(a.created_at));
    // What waits for your approval, whether or not you were ever told.
    for (const [id, [a]] of w.approvals) {
        const issue = w.issues.get(id), entries = by.get(id) ?? [], e = entries.find((x) => x.ritual_id === a?.ritual_id && x.source_user_id);
        if (!issue || !a) continue;
        const who = asker(w, a, issue, e);
        add({ id, part: 'needs', kind: 'approve', issue, entries, who, at: a.requested_at ?? e?.created_at ?? issue.updated_at, title: issue.title, line: idle(who) ? `${a.requested_by_name} asks for your approval, with nothing else on` : `${a.requested_by_name} asks for your approval` });
    }
    for (const [id, entries] of by) {
        if (had.has(id)) continue;
        const issue = w.issues.get(id), mine = !!issue && issue.assignee_id === w.me && open(issue);
        const said = (e: Entry): Words => ({ by: e.source_user_id, text: e.body ?? '', at: e.created_at, asks: asks(e.body) }), who = (e: Entry) => nameOf(w, e.source_user_id, e.source_user_name);
        const line = (e: Entry, more: Pick<Line, 'part' | 'kind' | 'line'> & Partial<Line>, to = lines) => add({ id, issue, entries, who: e.source_user_id, at: e.created_at, title: issue?.title ?? e.document_title ?? e.title, paper: !issue && e.document_title ? e.document_id! : undefined, ...more }, to);
        const speaks = (e: Entry) => ({ kind: 'question', line: `${who(e)}: ${plain(e.body ?? '')}`, words: said(e), asides: mine ? heardOut(id) : [] }) as const;
        const mentions = entries.filter((e) => e.kind === 'mention' && !answered(w, id, e.created_at)), mention = mentions.find((e) => mine || asks(e.body) || !agent(w, e.source_user_id, e.source_user));
        let e: Entry | undefined;
        if ((e = entries.find((x) => x.kind === 'sprint_ritual'))) line(e, { part: 'needs', kind: 'notice', line: plain(e.body ?? '') || e.title });
        else if ((e = entries.find((x) => x.kind === 'gate_rejected' && x.state !== 'resolved'))) line(e, { part: 'needs', kind: 'back', line: `${who(e)} sent it back: ${plain(e.body ?? '')}`, words: said(e) });
        else if (mention) line(mention, { part: 'needs', ...speaks(mention) });
        else if ((e = entries.find((x) => x.kind === 'part_review'))) line(e, { part: 'needs', kind: 'notice', line: plain(e.body ?? '') || e.title });
        else if ((e = entries.find((x) => !SKIP.includes(x.kind)))) line(e, { part: 'look', kind: 'notice', line: plain(e.body ?? '') || e.title });
        else if (mentions.length) line(mentions[0], { part: 'look', ...speaks(mentions[0]), kind: 'told' }, told);
        // What's in your hands comes below, with its notices.
        else if (!mine) skip.push(...entries);
    }
    // Agents who spoke to you and seem to want nothing. That's a guess, so their words are one key away.
    const many = told.filter((l) => l.issue);
    lines.push(...(many.length < 2 ? told : told.filter((l) => !l.issue)));
    if (many.length > 1) lines.push({ id: 'told', part: 'look', kind: 'told', who: null, entries: many.flatMap((l) => l.entries), fresh: many.some((l) => l.fresh), at: many.reduce((at, l) => (l.at > at ? l.at : at), ''), title: `Agents mentioned you on ${many.length} tickets`, line: 'No question that we can see',
        said: many.map((l) => ({ ...l.words!, issue: l.issue! })).sort((a, b) => b.at.localeCompare(a.at)) });

    const running = new Set(w.sprints.filter((s) => s.status === 'active').map((s) => s.id));
    for (const i of w.issues.values()) {
        if (i.assignee_id !== w.me || !open(i) || i.issue_type === 'epic' || had.has(i.id)) continue;
        const entries = by.get(i.id) ?? [], given = entries.find((e) => e.kind === 'assignment'), last = lastOf(i.id), from = given && nameOf(w, given.source_user_id, given.source_user_name);
        // The last word is somebody else's: what they wrote as they handed it over, or a question that isn't for another.
        const yours = last && ((given && last.author_id === given.source_user_id && Date.parse(last.created_at) > Date.parse(given.created_at) - HOUR) || (asks(last.content) && !elsewhere(w, last.content)));
        if (yours && !w.away.has(`said ${last.id}`)) add({ id: i.id, part: 'needs', kind: 'question', issue: i, entries, who: last.author_id, at: last.created_at, title: i.title, asides: [`said ${last.id}`],
            line: `${nameOf(w, last.author_id, last.author_name)}: ${plain(last.content)}`, words: { by: last.author_id, text: last.content, at: last.created_at, asks: asks(last.content) } });
        else if (['in_progress', 'in_review'].includes(i.status) || given || (i.status === 'todo' && i.sprint_id && running.has(i.sprint_id)))
            add({ id: i.id, part: 'yours', kind: 'yours', issue: i, entries, who: given?.source_user_id ?? null, at: given?.created_at ?? i.updated_at, title: i.title, asides: [`yours ${i.id} ${i.status}`], news: theirs(i.id),
                line: i.status === 'in_progress' ? 'You are on this' : i.status === 'in_review' ? 'In review' : from ? `${from} assigned it to you` : 'In this sprint, not started' });
    }
    // Agents who have said and done nothing for hours, on anything. Only where we'd have heard, and not where they wait for somebody.
    const waiting = new Set(lines.filter((l) => l.part === 'needs').map((l) => l.who)), quiet = 4 * HOUR;
    if (!w.heard || age(w.heard) >= quiet) for (const [id, list] of on) {
        const at = signs.get(id) ?? '', [i, ...others] = list.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
        if (waiting.has(id) || waits.has(id) || had.has(i.id) || (at && age(at) < quiet)) continue;
        const from = at || i.created_at, long = from < w.heard ? `over ${lasting(w.heard)}` : lasting(from);
        add({ id: i.id, part: 'look', kind: 'quiet', issue: i, who: id, at: from, title: i.title, asides: [`quiet ${id} ${at}`], line: `Nothing from ${nameOf(w, id, i.assignee?.name)} for ${long}${others.length ? `, with ${others.length} more under way` : ''}` });
    }
    for (const p of w.projects) {
        const here = [...w.issues.values()].filter((i) => i.project_id === p.id), aside = (what: string, i: Issue) => `${what} ${i.id}`, still = (what: string) => (i: Issue) => !w.away.has(aside(what, i));
        const nobody = here.filter((i) => i.priority === 'urgent' && i.status === 'todo' && !i.assignee_id && !agent(w, i.creator_id, i.creator) && !had.has(i.id) && age(i.created_at) > 24 * HOUR && !w.away.has(`nobody ${i.id} ${i.updated_at}`)).sort((a, b) => a.created_at.localeCompare(b.created_at));
        const asides = nobody.map((i) => `nobody ${i.id} ${i.updated_at}`), oldest = nobody.length && lasting(nobody[0].created_at);
        if (nobody.length === 1) add({ id: nobody[0].id, part: 'look', kind: 'nobody', issue: nobody[0], who: null, at: nobody[0].created_at, title: nobody[0].title, asides, line: `Urgent, and nobody has it. Filed ${oldest} ago` });
        else if (nobody.length) add({ id: `nobody:${p.id}`, part: 'look', kind: 'nobody', project: p, who: null, at: nobody[0].created_at, title: `${nobody.length} urgent tickets have nobody`, asides, line: `${p.name}, the oldest filed ${oldest} ago`, sections: [{ name: '', issues: nobody, note: (i) => `filed ${lasting(i.created_at)} ago` }] });

        const r = reportOn(w, p.id), n = r.asked.length + r.unasked.length, id = `${r.drifting ? 'drift' : 'project'}:${p.id}`, did = (i: Issue) => (i.assignee_id ? nameOf(w, i.assignee_id, i.assignee?.name) : '');
        if (n) add({ id, part: r.drifting ? 'look' : 'rest', kind: r.drifting ? 'drift' : 'project', project: p, who: null, at: (r.asked[0] ?? r.unasked[0]).completed_at ?? w.since, title: r.drifting ? `${p.name} has drifted` : p.name, asides: [`${id} ${w.since}`], report: r,
            line: r.drifting ? `${r.unasked.length} of ${count(n, 'finished ticket')} were not asked for` : `${count(n, 'ticket')} finished, ${r.doing.length} under way`,
            sections: [{ name: 'What you asked for', issues: r.goals.map((g) => g.epic), note: (i: Issue) => { const g = r.goals.find((x) => x.epic.id === i.id)!; return `${g.done} finished${g.doing ? `, ${g.doing} under way` : ''}`; } },
                { name: 'Found by agents themselves', issues: r.unasked, note: did }, { name: 'Finished, as asked', issues: r.asked, note: did }].filter((s) => s.issues.length) });

        const fresh = here.filter((i) => unplaced(i) && i.creator_id !== w.me && i.created_at >= w.since && still('place')(i)).sort((a, b) => b.created_at.localeCompare(a.created_at));
        if (fresh.length) add({ id: `sort:${p.id}`, part: 'rest', kind: 'new', project: p, who: null, at: fresh[0].created_at, title: `${count(fresh.length, 'new ticket')} to place`, asides: fresh.map((i) => aside('place', i)), line: `${p.name}, since ${when(w.since)}`, sections: [{ name: '', issues: fresh, note: (i) => nameOf(w, i.creator_id, i.creator_name) }] });
    }
    if (skip.length) {
        const ids = [...new Set(skip.map((e) => e.issue_id))], first = (i: Issue) => skip.find((e) => e.issue_id === i.id)!;
        lines.push({ id: 'skip', part: 'rest', kind: 'skip', who: null, entries: skip, fresh: skip.some((e) => !e.read_at), at: skip.reduce((at, e) => (e.created_at > at ? e.created_at : at), ''), title: `${count(skip.length, 'notice')} you can skip`, line: 'Handed over, answered or settled since',
            sections: [{ name: '', issues: ids.map((id) => w.issues.get(id ?? '')).filter((i): i is Issue => !!i), note: (i) => about(w, first(i), i) }] });
    }
    // What stops everyone, then who has nothing else to do, then the longest wait.
    const weight = (l: Line) => (l.kind === 'stopped' ? 0 : idle(l.who) ? 1 : 2), rank = (l: Line) => PARTS.findIndex(([p]) => p === l.part);
    const near = (l: Line) => (l.issue!.status === 'in_progress' ? 0 : l.issue!.status === 'in_review' ? 3 : l.entries.length ? 1 : 2);
    return lines.sort((a, b) => rank(a) - rank(b) || (a.part === 'needs' ? weight(a) - weight(b) || a.at.localeCompare(b.at)
        : a.part === 'yours' ? near(a) - near(b) || priorityRank[a.issue!.priority] - priorityRank[b.issue!.priority] || b.at.localeCompare(a.at)
        : a.part === 'look' ? Number(b.kind === 'drift') - Number(a.kind === 'drift') || b.at.localeCompare(a.at) : Number(a.kind === 'skip') - Number(b.kind === 'skip')) || a.id.localeCompare(b.id));
}
/** Why you were told. */
const about = (w: World, e: Entry, i: Issue) => {
    const who = nameOf(w, e.source_user_id, e.source_user_name), body = plain(e.body ?? '');
    return e.kind === 'assignment' ? `${who} assigned it to you` : body && body !== i.title ? (e.kind === 'mention' ? `${who}: ${body}` : body) : e.title;
};
/** Have you said anything there since? */
const answered = (w: World, id: string, at: string) => !!w.comments.get(id)?.some((c) => c.author_id === w.me && c.created_at > at);
