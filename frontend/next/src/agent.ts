/**
 * One agent, from what's written down: what it has under way, what it was
 * given, what it finished, what it did for others, and what you said to each
 * other. Never what it's doing now: nobody here knows that. All the judging is
 * here, in functions of the data alone.
 */
import { asks } from './desk.ts';
import type { Activity, Comment, Did, Issue, Logbook } from './types.ts';
import { plain, priorityRank } from './words.ts';

export interface Seen {
    me: string; issues: ReadonlyMap<string, Issue>; comments: ReadonlyMap<string, Comment[]>;
    /** A ticket's own history, for those we've asked about. */ activity: ReadonlyMap<string, Activity[]>;
    logs: ReadonlyMap<string, Logbook>;
}
const HOUR = 3600e3;
const open = (i: Issue) => i.status !== 'done' && i.status !== 'canceled';
const newest = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at);
const rows = (w: Seen, id: string) => w.logs.get(id)?.rows ?? [];
/** A close that waited for approval is written down under whoever approved it, with whose it was beside it. */
const whose = (a: Did) => a.asked_by_id ?? a.user_id;

/** Monday, 0:00 where you are. */
export function weekStart(now = new Date()) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toISOString();
}

// ---- its tickets ---------------------------------------------------------------------
/** When a ticket under way was started, as its history has it. */
export function startedAt(w: Seen, id: string, i: Issue) {
    const starts = (all: readonly Activity[]) => all.filter((a) => a.activity_type === 'status_changed' && a.new_value === 'in_progress').sort(newest)[0]?.created_at;
    return starts(w.activity.get(i.id) ?? []) ?? starts(rows(w, id).filter((a) => a.issue_id === i.id));
}
const given = (w: Seen, id: string, fits: (i: Issue) => boolean) => [...w.issues.values()].filter((i) => i.assignee_id === id && i.issue_type !== 'epic' && fits(i));
export const underWay = (w: Seen, id: string) => given(w, id, (i) => i.status === 'in_progress').sort((a, b) => (startedAt(w, id, b) ?? '').localeCompare(startedAt(w, id, a) ?? '') || a.id.localeCompare(b.id));
export const inReview = (w: Seen, id: string) => given(w, id, (i) => i.status === 'in_review').sort((a, b) => b.updated_at.localeCompare(a.updated_at));
/** Given to it and not started. Most urgent first, which isn't to say that's what it will take up first. */
export const onItsPlate = (w: Seen, id: string) => given(w, id, (i) => i.status === 'todo' || i.status === 'backlog')
    .sort((a, b) => Number(a.status === 'backlog') - Number(b.status === 'backlog') || priorityRank[a.priority] - priorityRank[b.priority] || a.created_at.localeCompare(b.created_at));
/** Moved to done by it, and still done. Whoever has the ticket now, and whoever had it then, doesn't matter. */
export function finished(w: Seen, id: string): { issue: Issue; at: string }[] {
    const seen = new Set<string>(), out: { issue: Issue; at: string }[] = [];
    for (const a of [...rows(w, id)].sort(newest)) {
        const issue = a.issue_id ? w.issues.get(a.issue_id) : undefined;
        if (a.activity_type !== 'status_changed' || a.new_value !== 'done' || whose(a) !== id || !issue || issue.issue_type === 'epic' || seen.has(issue.id)) continue;
        seen.add(issue.id);
        // Reopened, and finished again by somebody else: that's theirs.
        const again = issue.completed_at && Date.parse(issue.completed_at) - Date.parse(a.created_at) > 60_000;
        if (issue.status === 'done' && !again) out.push({ issue, at: a.created_at });
    }
    return out;
}
/** `more`: there's history from this week that we haven't read. */
export function thisWeek(w: Seen, id: string, from = weekStart()) {
    return { n: finished(w, id).filter((f) => Date.parse(f.at) >= Date.parse(from)).length, more: Date.parse(w.logs.get(id)?.from || from) > Date.parse(from) };
}
/** The last thing it said on a ticket. */
export const lastWords = (w: Seen, id: string, issue: string) => [...(w.comments.get(issue) ?? [])].filter((c) => c.author_id === id).sort(newest)[0];

// ---- what it asked you -----------------------------------------------------------------
const yours = (w: Seen) => [...w.issues.values()].filter((i) => i.assignee_id === w.me && open(i) && i.issue_type !== 'epic');
/** Tickets it handed to you that you still have, as its logbook has it, or the ticket's own history. */
const handed = (w: Seen, id: string) => {
    const at = new Map<string, string>(), look = (on: string | null, all: readonly Activity[]) => { for (const a of all) if (a.user_id === id && a.activity_type === 'assigned' && a.new_value === w.me && on && a.created_at > (at.get(on) ?? '')) at.set(on, a.created_at); };
    for (const a of rows(w, id)) look(a.issue_id, [a]);
    return yours(w).flatMap((issue) => { look(issue.id, w.activity.get(issue.id) ?? []); return at.has(issue.id) ? [{ issue, at: at.get(issue.id)! }] : []; });
};
/** Said to somebody else, by name. */
const elsewhere = (c: { recipients?: { id: string }[] }, to: string) => !!c.recipients?.length && !c.recipients.some((r) => r.id === to);
export interface Question { issue: Issue; /** All it said since, oldest first. */ words: Comment[]; /** A guess from the words. */ asks: boolean }
/**
 * What it said to you as it gave you a ticket, and since, that you've said
 * nothing to. That's the one case where it's certain that the words were for
 * you and what they're about is yours to settle. Longest unanswered first.
 */
export function unanswered(w: Seen, id: string): Question[] {
    return handed(w, id).flatMap(({ issue, at }): Question[] => {
        const said = w.comments.get(issue.id) ?? [], mine = said.filter((c) => c.author_id === w.me);
        // Until its thread is here, you may have answered already. What isn't sent yet has this computer's time, which may be behind.
        if (!w.activity.has(issue.id) || mine.some((c) => c.unsent)) return [];
        const last = mine.reduce((t, c) => (c.created_at > t ? c.created_at : t), ''), from = Date.parse(at) - HOUR;
        const words = said.filter((c) => c.author_id === id && Date.parse(c.created_at) >= from && c.created_at > last && !elsewhere(c, w.me)).sort((a, b) => a.created_at.localeCompare(b.created_at));
        return words.length ? [{ issue, words, asks: words.some((c) => asks(c.content)) }] : [];
    }).sort((a, b) => a.words[0].created_at.localeCompare(b.words[0].created_at));
}
/** Tickets whose threads this page wants, the most needed first: what may be a question, what's under way, what you talked on. */
export function wanted(w: Seen, id: string) {
    // Its logbook doesn't go back all the way, so a question may be on any ticket of yours.
    const more = w.logs.get(id)?.from ? yours(w).sort((a, b) => b.updated_at.localeCompare(a.updated_at)) : [];
    return [...new Set([...handed(w, id).map((h) => h.issue.id), ...underWay(w, id).map((i) => i.id), ...between(w, id).map((t) => t.issue.id), ...more.map((i) => i.id)])];
}

// ---- others' tickets ---------------------------------------------------------------------
const WORK = ['in_progress', 'in_review', 'done'];
export interface Helped { issue: Issue; did: 'approved' | 'sent_back' | 'commented'; at: string; /** It sent this back before it approved it. */ back?: string }
/** One line for a ticket: what it decided there last, or else that it said something. */
export function helped(w: Seen, id: string): Helped[] {
    const by = new Map<string, Did[]>(), own = new Set<string>();
    for (const a of rows(w, id)) {
        if (!a.issue_id) continue;
        // It worked on this one itself, had it, or gave it away.
        if ((a.activity_type === 'status_changed' && whose(a) === id && WORK.includes(a.new_value!)) || (['assigned', 'unassigned'].includes(a.activity_type) && [a.old_value, a.new_value].includes(id))) own.add(a.issue_id);
        if (a.user_id !== id) continue;
        if (['ritual_approved', 'ritual_rejected'].includes(a.activity_type) || (a.activity_type === 'commented' && a.new_value)) (by.get(a.issue_id) ?? by.set(a.issue_id, []).get(a.issue_id)!).push(a);
    }
    // What it handed over was its own, even where nothing says it was given it.
    for (const h of handed(w, id)) own.add(h.issue.id);
    return [...by].flatMap(([on, all]): Helped[] => {
        const issue = w.issues.get(on);
        if (!issue || issue.issue_type === 'epic' || own.has(on) || issue.assignee_id === id || (!issue.assignee_id && issue.creator_id === id)) return [];
        const list = all.sort(newest), said = list.find((a) => a.activity_type !== 'commented');
        if (!said) return [{ issue, did: 'commented', at: list[0].created_at }];
        const yes = said.activity_type === 'ritual_approved', back = yes ? list.find((a) => a.activity_type === 'ritual_rejected')?.created_at : undefined;
        return [{ issue, did: yes ? 'approved' : 'sent_back', at: said.created_at, back }];
    }).sort((a, b) => b.at.localeCompare(a.at));
}

// ---- the two of you ------------------------------------------------------------------------
export interface Spoken { id: string; by: string; text: string; at: string }
/** Who had a ticket then, as its history has it, if we have that. */
function holder(w: Seen, i: Issue, at: string) {
    const moves = (w.activity.get(i.id) ?? []).filter((a) => ['assigned', 'unassigned'].includes(a.activity_type)), next = moves.filter((a) => a.created_at > at).sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
    return next ? next.old_value : i.assignee_id;
}
/** When one of you first gave it to the other. What's said on it from just before then is between the two of you. */
function handover(w: Seen, id: string, i: Issue) {
    const all = [...rows(w, id), ...rows(w, w.me)].filter((a) => a.issue_id === i.id).concat((w.activity.get(i.id) ?? []) as Did[]);
    const at = all.filter((a) => a.activity_type === 'assigned' && ((a.user_id === id && a.new_value === w.me) || (a.user_id === w.me && a.new_value === id))).map((a) => Date.parse(a.created_at));
    return at.length ? Math.min(...at) - HOUR : Infinity;
}
/**
 * The tickets on which one of you last wrote to the other, the newest at the
 * end. Written to somebody: it mentions them, or it mentions nobody and the
 * ticket was theirs.
 */
export function between(w: Seen, id: string, tickets = 2, lines = 3): { issue: Issue; said: Spoken[] }[] {
    type Line = Spoken & { recipients?: { id: string }[]; unsent?: boolean };
    const by = new Map<string, Map<string, Line>>(), put = (on: string, s: Line) => (by.get(on) ?? by.set(on, new Map()).get(on)!).set(s.id, s);
    for (const x of [id, w.me]) for (const a of rows(w, x)) if (a.activity_type === 'commented' && a.user_id === x && a.issue_id && a.new_value && !w.activity.has(a.issue_id)) put(a.issue_id, { id: a.comment_id ?? a.id, by: x, text: a.new_value, at: a.created_at, recipients: a.recipients });
    // Where we have the ticket's own thread, that's what is there now, with what you've just written. Elsewhere we may not know whom it was for.
    for (const [on, all] of w.comments) for (const c of all) if ((c.author_id === id || c.author_id === w.me) && (c.unsent || c.recipients)) put(on, { id: c.id, by: c.author_id, text: c.content, at: c.created_at, recipients: c.recipients, unsent: c.unsent });
    const order = (a: Line, b: Line) => Number(!!a.unsent) - Number(!!b.unsent) || a.at.localeCompare(b.at);
    return [...by].flatMap(([on, all]) => {
        const issue = w.issues.get(on), other = (s: Line) => (s.by === id ? w.me : id);
        if (!issue) return [];
        const said = [...all.values()].filter((s) => !elsewhere(s, other(s))).sort(order);
        const gave = handover(w, id, issue);
        return said.some((s) => !!s.recipients?.length || Date.parse(s.at) >= gave || holder(w, issue, s.at) === other(s)) ? [{ issue, said: said.slice(-lines) }] : [];
    }).sort((a, b) => order(a.said.at(-1)!, b.said.at(-1)!)).slice(-tickets)
        .map((t) => ({ issue: t.issue, said: t.said.map(({ id: x, by: b, text, at }) => ({ id: x, by: b, text: plain(text), at })) }));
}
