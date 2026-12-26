/**
 * The one place that holds data, and every way a screen may change it.
 *
 * Everything a screen shows is read from memory here, so nothing waits for
 * the network. Changes go through `changes.ts`, which shows them at once and
 * sees to it that none is lost: what follows only says what each kind of
 * thing is, where it lives on the server, and how to put what happened.
 */
import { useSyncExternalStore } from 'react';
import { Refusal, createChanges, type Change, type Fields, type Kind, type Left, type Moved, type Part, type Step } from './changes.ts';
import { desk, life } from './desk.ts';
import { everybody, type Known } from './known.ts';
import { patch as send, read, recall } from './batch.ts';
import { each, later as soon } from './later.ts';
import { createDrafts, type Drafts } from './drafts.ts';
import { createOutbox } from './outbox.ts';
import { api, orNull, stillMe, token } from './server.ts';
import { count, statusName, turned } from './words.ts';
import type { Activity, Approval, Aside, Comment, Decision, Entry, Issue, Label, Patch, Person, Project, Relation, Tie, Sprint, Status, Said, FileOn, Paper } from './types.ts';

export { Refusal, api, token };

// ---- telling React ----------------------------------------------------------
let version = 0;
const listeners = new Set<() => void>();
/** Something on the screen is different. */
export function changed() { version++; listeners.forEach((l) => l()); }
export const useData = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => version);
/** The data itself is different, so what was worked out from it no longer holds. */
function learned() { derived.clear(); changed(); }

const derived = new Map<string, unknown>();
/** Something worked out from the data, kept until the data changes. */
export function derive<T>(key: string, make: () => T): T {
    if (!derived.has(key)) derived.set(key, make());
    return derived.get(key) as T;
}
function groupBy<T>(all: Iterable<T>, key: (x: T) => string | null) {
    const by = new Map<string, T[]>();
    for (const x of all) { const k = key(x); if (k) (by.get(k) ?? by.set(k, []).get(k)!).push(x); }
    return by;
}

// ---- what each kind of thing is ------------------------------------------------
/** What the server can't take back waits this long, so that you can. */
const HOLD = 10_000;
const wrote = (what: { user_id?: string | null; user_name?: string | null; author_id?: string | null; author_name?: string | null }) => {
    const id = what.user_id ?? what.author_id;
    return id === data.me ? 'you, somewhere else' : data.known.get(id ?? '')?.name ?? what.user_name ?? what.author_name ?? 'somebody';
};
/** Every one of them: the route gives the first hundred unless asked for more, and the oldest first. */
const commentsOf = (ref: string) => `/issues/${ref}/comments?limit=1000000`;
const newest = <T extends { created_at: string }>(all: T[]) => all.sort((a, b) => b.created_at.localeCompare(a.created_at));
const history = async (ref: string) => newest(await api<Activity[]>('GET', `/issues/${ref}/activities?limit=200`));

const brief = (s: string) => { let a = 7, b = 11; for (const x of s) { a = Math.imul(a ^ x.charCodeAt(0), 0x01000193); b = Math.imul(b + x.charCodeAt(0), 0x5bd1e995) ^ (b >>> 13); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
/**
 * Labels and other fields at once: all of it, or none. The whole list of labels goes along, but only
 * if they're still the ones we know of. If somebody has changed them, theirs are kept and it's asked again.
 */
async function withLabels(c: Change, fields: Fields, { add, drop }: Moved, key: string) {
    let had = c.was.label_ids as string[];
    for (let n = 1; ; n++) {
        const now = [...new Set([...had, ...(add as string[])])].filter((id) => !drop.includes(id));
        // The same key always goes with the same words, or the server refuses it.
        try { return await send(c.ref, { ...fields, label_ids: now, expect: { label_ids: had } }, n === 1 ? key : `${key}-${brief([...had].sort().join())}`); } catch (e) {
            const issue = e instanceof Refusal && e.code === 'changed_since' && (e.detail as { issue?: Issue } | null)?.issue;
            if (!issue) throw e;
            if (n === 5) throw new Refusal('Its labels keep being changed. Try again in a moment.', 409, 'changed_since');
            had = issue.labels.map((l) => l.id);
        }
    }
}
const issue: Kind<Issue> = {
    once: true,
    // Labels by themselves go one by one.
    together: (c) => c.does === 'set' && (c.only ?? Object.keys(c.to)).some((f) => f !== 'label_ids'),
    words: ['title', 'description'],
    get: (i, f) => (f === 'label_ids' ? i.labels.map((l) => l.id) : (i as any)[f]),
    put(i, { label_ids, ...rest }) {
        const now: Issue = { ...i, ...rest };
        if (label_ids) now.labels = (label_ids as string[]).map((id) => i.labels.find((l) => l.id === id) ?? data.labels.find((l) => l.id === id)!).filter(Boolean);
        if (rest.status && rest.status !== i.status && i.last_decision?.verdict === 'approved') now.last_decision = null;
        if (rest.status === 'done' && i.status !== 'done') now.completed_at = new Date().toISOString();
        return now;
    },
    draft: (ref, { label_ids, ...fields }) => issue.put!({
        id: ref, identifier: 'New', number: Infinity, title: '', description: null, status: 'backlog', priority: 'no_priority', issue_type: 'task', estimate: null, assignee_id: null,
        creator_id: data.me, creator_name: null, sprint_id: null, parent_id: null, labels: [], created_at: now(), updated_at: now(), completed_at: null, project_id: '',
    }, { ...fields, label_ids: label_ids ?? [] }),
    twin: (i, body) => i.creator_id === data.me && i.project_id === body.project_id && i.title === body.title,
    read: (ref) => read(ref, data.issues.get(ref)?.identifier, data.team.id),
    recall: (c) => recall(c.key),
    async send(c, { label_ids, ...body }) {
        const at = `/issues/${c.ref}`;
        if (c.does === 'drop') return api('DELETE', at);
        if (c.does === 'make') {
            const { project_id, ...fields } = body;
            return api('POST', `/projects/${project_id}/issues`, { ...fields, label_ids }, { key: c.key });
        }
        const { add, drop } = (label_ids ?? { add: [], drop: [] }) as Moved;
        if (!Object.keys(body).length) {
            // One label at a time: sending the whole list would wipe one that somebody else has just added.
            let answer: Issue | null = null;
            for (const id of add) answer = await api('POST', `${at}/labels`, { label_id: id });
            for (const id of drop) answer = await api('DELETE', `${at}/labels/${id}`);
            return answer;
        }
        const patch = (fields: Fields, key: string) => (add.length + drop.length && fields === body ? withLabels(c, fields, { add, drop }, key) : send(c.ref, fields, key));
        return patch(body, c.key).catch(async (e) => {
            // Taking back your own hand-over, before they have started. The server wants it put down first.
            if (!(c.undoes && e instanceof Refusal && e.code === 'already_claimed')) throw e;
            const acts = await history(c.ref), since = acts.slice(0, acts.findIndex((a) => a.field_name === 'assignee_id' && a.user_id === data.me) + 1);
            if (!since.length || since.some((a) => a.user_id !== data.me)) throw e;
            await patch({ assignee_id: null }, `${c.key}-down`);
            return patch(body, `${c.key}-up`);
        });
    },
    async touched(ref) {
        const [acts, said] = await Promise.all([history(ref), api<Comment[]>('GET', commentsOf(ref))]).catch((e) => (orNull(e), [[], []] as [Activity[], Comment[]]));
        const other = acts.find((a) => a.user_id !== data.me) ?? said.find((c) => c.author_id !== data.me);
        return other ? wrote(other) : null;
    },
    async by(ref, field) {
        const last = (await history(ref)).find((a) => a.field_name === field);
        return last ? wrote(last) : null;
    },
};
const comment: Kind<Comment> = {
    // The server has no way to ask for one comment, and nobody else can work on yours.
    once: true, read: null, touched: null, words: ['content'],
    draft: (ref, body) => ({ id: ref, issue_id: '', content: '', ...body, author_id: data.me, author_name: null, created_at: now(), unsent: true }),
    twin: (c, body) => c.author_id === data.me && (body.document_id ? c.document_id === body.document_id : c.issue_id === body.issue_id) && c.content.trim() === (body.content as string).trim(),
    async send(c, { issue_id, document_id, content }) {
        const at = document_id ? `/documents/${document_id}/comments` : `/issues/${issue_id}/comments`;
        if (c.does === 'drop') return api('DELETE', `${at}/${c.ref}`);
        const sent = await api<Comment & { warnings?: string[] }>('POST', at, { content }, { key: c.key });
        if (sent.warnings?.length) toast('Your comment is posted, but not everybody was told', { detail: sent.warnings.join(' ') });
        return sent;
    },
};
/** Somebody's answer to work that waits for approval. */
const decision: Kind<Decision> = {
    once: true, read: null, touched: null, words: ['note'], hold: HOLD,
    async send(c, { verdict, note }) {
        const [on, ritual] = c.ref.split('/'), now = changes.of<Decision>('decision').truth.get(c.ref);
        // It waits ten seconds before it goes, and they may have asked again with other words.
        if (now && c.to.asks && asksFor(now) !== c.to.asks) throw new Refusal('You were asked again since, in other words. Look at it again.', 409, 'asked_again');
        await api('POST', `/rituals/${ritual}/${verdict}/${on}`, note ? { note } : {}, { key: c.key });
        later(`decided${on}`, async () => { const asked = changes.ask(), i = await issue.read!(on); if (i) changes.take('issue', i, asked); await load.needs(); await loadThread(on); });
        return null;
    },
};
/** What a ritual wants to hear before a ticket may move. */
const answer: Kind = {
    once: true, read: null, touched: null, words: ['note'], hold: 0,
    async send(c, { ritual_id, issue_id, mode, note }) {
        await api('POST', `/rituals/${ritual_id}/${mode === 'gate' ? 'complete-issue' : 'attest-issue'}/${issue_id}`, { note }, { key: c.key });
        refresh('needs');
        return null;
    },
};
/** Told from whichever end was asked. */
const tied = (r: Relation): Tie => {
    const back = r.direction === 'incoming';
    return { id: r.id, from: back ? r.related_issue_id : r.issue_id, to: back ? r.issue_id : r.related_issue_id, type: r.relation_type === 'blocked_by' ? 'blocks' : r.relation_type as Tie['type'] };
};
const SAYS: Record<How, string> = { blocked_by: 'blocked by', blocks: 'blocking', duplicates: 'a repeat of', duplicated_by: 'repeated by', relates_to: 'related to' };
const linksOf = async (id: string) => (await api<Relation[]>('GET', `/issues/${id}/relations`)).map(tied);
const joins = (t: { from: string; to: string }, a: unknown, b: unknown) => (t.from === a && t.to === b) || (t.from === b && t.to === a);
/** All a ticket is linked to. A list knows only of blockers until somebody asks. */
export async function loadTies(id: string) {
    if (isNew(id)) return;
    const asked = changes.ask();
    changes.takeAll('tie', await linksOf(id), asked, (t: Tie) => t.from === id || t.to === id);
}
const tie: Kind<Tie> = {
    // Asked twice for the same one, the server answers with the one it has.
    once: true, read: null,
    // The same link may say something else by now: somebody made more of it.
    async touched(ref, { from, type }) { const now = (await linksOf(from as string)).find((t) => t.id === ref); if (now && now.type !== type) changes.take('tie', now); return now && now.type !== type ? 'Somebody' : null; },
    draft: (ref, body) => ({ ...body, id: ref }) as Tie,
    twin: (t, body) => t.from === body.from && t.to === body.to && t.type === body.type,
    /**
     * Two tickets have one link. We may not know of the one they have, so look: a plain one is what the server
     * makes more of, and undoing puts it back (`over`); one just like this isn't ours to undo (`had`); any other stays.
     */
    async send(c, { from, to, type }, again) {
        const at = `/issues/${from}/relations`, make = (x: { from: string; to: string }, relation_type: unknown, key: string) => api<Relation>('POST', `/issues/${x.from}/relations`, { related_issue_id: x.to, relation_type }, { key });
        if (c.does === 'drop') {
            const { over, had } = c.to as { over?: { from: string; to: string }; had?: boolean };
            if (!had) await api('DELETE', `${at}/${c.ref}`).catch((e) => { if (!over) throw e; return orNull(e); });
            if (over) await make(over, 'relates_to', `${c.key}:over`);
            if (over || had) later(`ties${from}`, () => loadTies(from as string));
            return null;
        }
        const asked = changes.ask(), there = again ? [] : (await linksOf(from as string)).filter((t) => joins(t, from, to));
        const same = there.find((t) => t.type === type && (type === 'relates_to' || t.from === from)), other = there.find((t) => t !== same && t.type !== 'relates_to');
        if (other) {
            changes.takeAll('tie', there, asked, (t: Tie) => joins(t, from, to));
            throw new Refusal(`${nameOf(other.from)} is ${SAYS[other.type]} ${nameOf(other.to)} already.`, 409, 'linked');
        }
        if (!again) { delete c.to.had; delete c.to.over; }
        if (same) c.to.had = true; else if (there[0]) c.to.over = { from: there[0].from, to: there[0].to };
        const now = tied(await make({ from: from as string, to: to as string }, type, c.key).catch((e) => {
            if (e instanceof Refusal && /blocking cycle$/.test(e.message)) e.message = `They would wait for each other in a circle: ${nameOf(from as string)} already waits for ${nameOf(to as string)}.`;
            throw e;
        }));
        for (const t of there) if (t.id !== now.id) changes.lose('tie', t.id);
        return now;
    },
};
const entry: Kind<Entry> = {
    once: true, read: null, touched: null, hold: (to) => ('archived_at' in to ? HOLD : 0),
    send: (c, body) => api('POST', `/inbox/${c.ref}/${body.archived_at ? 'archive' : 'read'}`, undefined, { key: c.key }),
};
/** What you've put away that the server knows nothing of. It's kept in this browser, and undone like anything else. */
const aside: Kind<Aside> = {
    once: true, read: null, touched: null,
    async send(c, { away, news }) {
        const kept = asides().filter((a) => a.id !== c.ref);
        localStorage.setItem(ASIDE + data.me, JSON.stringify(away ? [...kept, { id: c.ref, away, at: now(), news }] : kept));
        return null;
    },
};
const ASIDE = 'chaotic_next_aside:', asides = (): Aside[] => { try { return (JSON.parse(localStorage.getItem(ASIDE + data.me) ?? '[]') as Aside[]).filter((a) => Date.now() - Date.parse(a.at) < 60 * 864e5); } catch { return []; } };
const over = (s: Sprint) => !!s.closing || s.limbo || s.status === 'completed';
const sprint: Kind<Sprint> = {
    once: true, touched: null, hold: HOLD,
    get: (s, f) => (f === 'closing' ? over(s) : (s as any)[f]),
    read: (ref) => api<Sprint>('GET', `/sprints/${ref}`).catch(orNull),
    async send(c) { const s = await api<Sprint>('POST', `/sprints/${c.ref}/close`, undefined, { key: c.key }); refresh('sprints', 'issues'); return s; },
};
const now = () => new Date().toISOString();

let outbox: ReturnType<typeof createOutbox> | undefined;
export const changes = createChanges({
    kinds: { issue, comment, decision, answer, entry, sprint, aside, tie },
    changed: learned, news,
    save: (log, closing) => void outbox?.save(log, closing), taken: () => outbox?.taken() ?? null,
    // Every kind here that can be looked at is one the server tells us about.
    wait: true, live: () => data.live,
});
const views = {
    issue: changes.of<Issue>('issue'), comment: changes.of<Comment>('comment'), decision: changes.of<Decision>('decision'),
    entry: changes.of<Entry>('entry'), sprint: changes.of<Sprint>('sprint'), aside: changes.of<Aside>('aside'), tie: changes.of<Tie>('tie'),
};

export type How = Tie['type'] | 'blocked_by' | 'duplicated_by';
function endsOf(all: Iterable<Tie>) {
    const ends = new Map<string, { how: How; other: string }[]>(), put = (id: string, how: How, other: string) => (ends.get(id) ?? ends.set(id, []).get(id)!).push({ how, other });
    const list = [...all], more = new Set(list.filter((t) => t.type !== 'relates_to').flatMap((t) => [`${t.from} ${t.to}`, `${t.to} ${t.from}`]));
    // While the server makes more of a plain link, there are two for a moment.
    for (const t of list) if (t.type !== 'relates_to' || !more.has(`${t.from} ${t.to}`)) { put(t.from, t.type, t.to); put(t.to, t.type === 'blocks' ? 'blocked_by' : t.type === 'duplicates' ? 'duplicated_by' : t.type, t.from); }
    return ends;
}
/** Everybody met on this visit, in this team. */
const met = { team: '', who: new Map<string, Known>(), of(team: string, all: (before: Map<string, Known>) => Map<string, Known>) { return met.who = all(met.team === team ? met.who : (met.team = team, new Map())); } };

// ---- the data ---------------------------------------------------------------
export const data = {
    ready: false, live: false, signedOut: false, /** How many changes the server has turned down. */ refused: 0,
    /** Goes up each time everything has been asked for again. */
    caught: 0, /** Threads that could not be loaded. */ unread: new Set<string>(), me: '', team: { id: '', name: '' }, teams: [] as { id: string; name: string }[],
    projects: [] as Project[], people: new Map<string, Person>(), labels: [] as Label[],
    activity: new Map<string, Activity[]>(), /** Files on a ticket; null when they couldn't be asked for. */ files: new Map<string, FileOn[] | null>(),
    issues: views.issue.view,
    /** Everybody to show by name, those no longer on the roster too. */
    get known() { return derive('known', () => met.of(data.team.id, (before) => everybody(data.people, { issues: views.issue.view.values(), comments: views.comment.view.values(), activity: data.activity.values(), entries: views.entry.view.values() }, before))); },
    /** Those opened since the page loaded; null when it isn't there, or isn't yours to see. */ papers: new Map<string, Paper | null>(), /** The tickets a document is linked to. */ linked: new Map<string, string[]>(),
    /** What was said on a document, oldest first. */
    get remarks() { return derive('remarks', () => groupBy([...views.comment.view.values()].sort((a, b) => a.created_at.localeCompare(b.created_at)), (c) => c.document_id ?? null)); },
    /** What each ticket has to do with others, from its own end. */
    get ties() { return derive('ties', () => endsOf(views.tie.view.values())); },
    get byKey() { return derive('byKey', () => new Map([...views.issue.view.values()].map((i) => [i.identifier, i.id]))); },
    get sprints() { return derive('sprints', () => [...views.sprint.view.values()]); },
    get comments() { return derive('comments', () => groupBy(views.comment.view.values(), (c) => c.issue_id)); },
    /** Work waiting for your answer. One you have answered is gone from here at once. */
    get approvals() { return data.decides ? data.waiting : derive('approvals', () => new Map<string, Decision[]>()); },
    /** The same, whoever may answer. */
    get waiting() { return derive('waiting', () => groupBy([...views.decision.view.values()].filter((d) => !d.verdict && !d.rejected_at), (d) => d.issue_id)); },
    /** What you've said to the work on a ticket, until the server says it. Of two, the one that sent it back. */
    get said() {
        return derive('said', () => {
            const all = [...views.decision.view.values()].filter((d) => d.verdict).map((d): [string, Said] => [d.issue_id, { verdict: d.verdict === 'reject-issue' ? 'sent_back' : 'approved', ritual_id: d.ritual_id, ritual_name: d.ritual_name, by_id: data.me, by_name: null, at: null, note: d.note }]);
            return new Map(all.sort(([, a], [, b]) => Number(a.verdict === 'sent_back') - Number(b.verdict === 'sent_back')));
        });
    },
    /** Every comment since then is here. */ heard: new Date().toISOString(),
    /** Goes up with everything you do. */ acts: 0,
    /** The server tells every member what waits, and takes an answer only from a person who runs the team. */
    get decides() { const i = data.people.get(data.me); return !!i && !i.is_agent && (i.role === 'owner' || i.role === 'admin'); },
    /** When you were last here, before this time. */ since: new Date(Date.now() - 864e5).toISOString(),
    get away() { return derive('away', () => new Map([...views.aside.view.values()].filter((a) => a.away).map((a) => [a.id, a.news ?? a.at]))); },
    /** Tickets whose history would tell whether an agent has gone quiet. */
    get doubts() { return derive('doubts', () => life(data).ask); },
    get desk() { return derive('desk', () => desk(data)); },
    get inbox() {
        return derive('inbox', () => [...views.entry.view.values()].filter((e) => !e.archived_at
            && !(['review_requested', 'gate_pending'].includes(e.kind) && views.decision.view.get(`${e.issue_id}/${e.ritual_id}`)?.verdict)));
    },
};

export const activeSprint = (project: string) => data.sprints.find((s) => s.project_id === project && s.status === 'active');
/** By its key, or by the name it had before the server gave it one. */
export const issueOf = (key: string) => data.issues.get(data.byKey.get(key) ?? changes.real(key));
export const childrenOf = (id: string) => derive('children', () => groupBy(data.issues.values(), (i) => i.parent_id)).get(id) ?? [];
export const isOpen = (i: Issue) => i.status !== 'done' && i.status !== 'canceled';
export const openBlockers = (id: string) => [...new Set(tiesOf(id, 'blocked_by'))].filter((b) => { const i = data.issues.get(b); return i && isOpen(i); });
/** The tickets it's `how` to. */
export const tiesOf = (id: string, how: How) => (data.ties.get(id) ?? []).filter((t) => t.how === how).map((t) => t.other);
/** What was last decided about it, while that's news. Not approved yet while more of it waits. */
export function decided(i: Issue): Said | null {
    const mine = data.said.get(i.id), was = i.last_decision;
    // Your yes to one thing doesn't undo a no to another.
    const d = mine && !(mine.verdict === 'approved' && was?.verdict === 'sent_back' && was.ritual_id !== mine.ritual_id) ? mine : was;
    return d && isOpen(i) && (d.verdict === 'sent_back' || (d.verdict === 'approved' && !data.waiting.get(i.id)?.length)) ? d : null;
}
export const isNew = (id: string) => id.startsWith('new:');

// ---- asking the server ------------------------------------------------------------
export const load = {
    async issues() {
        const asked = changes.ask();
        changes.takeAll('issue', await api<Issue[]>('GET', `/issues?team_id=${data.team.id}&limit=20000`), asked, () => true);
    },
    async people() { data.people = new Map((await api<Person[]>('GET', `/teams/${data.team.id}/roster`)).map((p) => [p.user_id, p])); },
    async labels() { data.labels = (await api<Label[]>('GET', `/teams/${data.team.id}/labels?limit=1000`)).sort((a, b) => a.name.localeCompare(b.name)); },
    /** Your notices and what waits for approval, together: an entry goes when its question has been answered. */
    async needs() {
        const asked = changes.ask();
        const [entries, waiting] = await Promise.all([
            api<Entry[]>('GET', `/inbox?team_id=${data.team.id}&limit=200`),
            Promise.all(data.projects.map((p) => api<{ issue_id: string; pending_approvals: Approval[] }[]>('GET', `/rituals/pending-approvals?project_id=${p.id}`))),
        ]);
        changes.takeAll('entry', entries, asked, () => true);
        changes.takeAll('decision', waiting.flat().flatMap((w) => w.pending_approvals.map((a) => ({ ...a, id: `${w.issue_id}/${a.ritual_id}`, issue_id: w.issue_id, verdict: null, note: null }))), asked, () => true);
    },
    async sprints() {
        const asked = changes.ask();
        changes.takeAll('sprint', (await Promise.all(data.projects.map((p) => api<Sprint[]>('GET', `/projects/${p.id}/sprints`)))).flat(), asked, () => true);
    },
    async blockers() {
        const asked = changes.ask();
        const q = await api<{ issues: Issue[] }>('GET', `/teams/${data.team.id}/issues/query?limit=500&where=${encodeURIComponent('status!=done,canceled blocked_by!=')}`);
        const pairs = await Promise.all(q.issues.map(async (i) => {
            return (await api<Relation[]>('GET', `/issues/${i.id}/relations`)).filter((r) => r.relation_type === 'blocked_by').map(tied);
        }));
        // Only what this would have told us of: the rest comes with each ticket.
        const open = (id: string) => { const i = data.issues.get(id); return !!i && isOpen(i); };
        changes.takeAll('tie', pairs.flat(), asked, (t: Tie) => q.issues.length < 500 && t.type === 'blocks' && open(t.from) && open(t.to));
    },
    /** The newest words in the team, so the desk can quote them without asking. */
    async talk() {
        const asked = changes.ask(), all: Comment[] = [], size = 200;
        let heard = '';
        // Far enough back to know who has been quiet for hours, within reason.
        for (let page = 0; page < 6; page++) {
            const some = await api<Comment[]>('GET', `/issues/comments?team_id=${data.team.id}&limit=${size}&skip=${page * size}`);
            all.push(...some);
            heard = some.length < size ? '' : some.at(-1)!.created_at;
            if (!heard || Date.now() - Date.parse(heard) > 12 * 3600e3) break;
        }
        for (const c of all.reverse()) changes.take('comment', c, asked);
        data.heard = heard;
    },
};
type Loads = keyof typeof load;
/** Much is being said at once, so what it makes us ask again waits until it's over. */
let pouring = false;
const later = (key: string, run: () => Promise<unknown>, ms = pouring ? 1000 : 150) => soon(key, run, ms, learned, (e) => { unheard(e); return !(e instanceof Refusal && e.status >= 400 && e.status < 500); });
/** Did a question go unanswered because we're signed out? */
function unheard(e: unknown) { if (e instanceof Refusal && e.status === 401) { data.signedOut = true; changed(); } }
const refresh = (...parts: Loads[]) => parts.forEach((p) => later(p, load[p]));

/** One issue's thread: comments, history, relations. */
export async function loadThread(id: string) {
    if (isNew(id)) return;
    try { await threadOf(id); } catch (e) { data.unread.add(id); unheard(e); changed(); throw e; }
}
/** Which asking for a ticket's files was the last: an earlier one may answer after it. */
const listed = new Map<string, number>();
async function threadOf(id: string) {
    const asked = changes.ask();
    const [comments, activity, relations] = await Promise.all([
        api<Comment[]>('GET', commentsOf(id)), api<Activity[]>('GET', `/issues/${id}/activities?limit=200`), api<Relation[]>('GET', `/issues/${id}/relations`),
    ]);
    changes.takeAll('comment', comments, asked, (c: Comment) => c.issue_id === id);
    data.activity.set(id, activity.sort((a, b) => a.created_at.localeCompare(b.created_at)));
    changes.takeAll('tie', relations.map(tied), asked, (t: Tie) => t.from === id || t.to === id);
    data.unread.delete(id);
    learned();
    // Apart: the thread is worth reading without them.
    const n = (listed.get(id) ?? 0) + 1;
    listed.set(id, n);
    api<FileOn[]>('GET', `/issues/${id}/attachments`).catch(() => data.files.get(id) ?? null).then((f) => { if (listed.get(id) !== n) return; data.files.set(id, f); learned(); });
}

/** A document, what was said on it, and its tickets. */
const landed = new Map<string, number>();
export async function loadPaper(id: string) {
    const asked = changes.ask(), at = `/documents/${id}`, late = () => asked < (landed.get(id) ?? 0);
    try {
        const paper = await api<Paper>('GET', at).catch(orNull);
        if (paper) {
            const [said, tickets] = await Promise.all([api<Comment[]>('GET', `${at}/comments?limit=1000000`), api<Issue[]>('GET', `${at}/issues`)]);
            // One asked for after this has come in already, and knows more.
            if (late()) return;
            changes.takeAll('comment', said, asked, (c: Comment) => c.document_id === id);
            data.linked.set(id, tickets.map((i) => i.id));
        }
        if (late()) return;
        landed.set(id, asked);
        const had = data.papers.get(id);
        if (!paper && had) gone.set(id, `“${short(had.title)}”`);
        data.papers.set(id, paper);
        data.unread.delete(id);
        learned();
    } catch (e) { if (late()) return; data.unread.add(id); unheard(e); changed(); throw e; }
}

const LAST = 'chaotic_next_me';
export async function start() {
    try { data.me = (await api<{ id: string }>('GET', '/auth/me')).id; localStorage.setItem(LAST, data.me); } catch (e) {
        // No server: open on what was here last time, and send what is done when it's back.
        if (!(e instanceof Refusal && e.status === 0 && localStorage.getItem(LAST))) throw e;
        data.me = localStorage.getItem(LAST)!;
    }
    const full = () => toast('This browser has no room left', { detail: 'What you do now is lost if you close this tab before it’s saved.', bad: true, id: 'full' });
    for (const a of asides()) changes.take('aside', a);
    outbox = createOutbox(data.me, { full });
    drafts = createDrafts(data.me, { full });
    await drafts.look();
    const kept = await shelf.read(data.me);
    const chosen = localStorage.getItem('chaotic_next_team');
    if (kept && (!chosen || kept.data.team.id === chosen)) {
        Object.assign(data, kept.data);
        here(!document.hidden);
        for (const [kind, things] of Object.entries(kept.things)) for (const t of things as unknown[]) changes.take(kind, t);
        await outbox.take(changes.adopt); changes.begin();
        data.ready = true; learned();
        return void connect();
    }
    // The first visit has nothing to show yet, so it waits, and says so if it can't.
    await findTeam();
    here(!document.hidden);
    // The line first: what happens while the lists load is then heard, not missed.
    connect();
    await until(() => data.caught > 0 || data.signedOut, 4000);
    if (!data.caught) await catchUp();
    await outbox.take(changes.adopt); changes.begin();
    data.ready = true; learned();
    const was = left();
    if (was) toast(`You are no longer in ${was}`, { detail: `This is ${data.team.name}.`, bad: true });
}
const SEEN = 'chaotic_next_seen:', AWAY = 2 * 3600e3;
let told = 0;
/** You are here (`seen`), or only the page is. After two hours without a key or a click you had been away, and what happened since is news. */
export function here(seen = true) {
    if (!data.me || !data.team.id || Date.now() - told < 60_000) return;
    const key = `${SEEN}${data.me}:${data.team.id}`, past = (at: unknown) => typeof at === 'string' && Date.parse(at) <= Date.now();
    let was: { since: string; last: string } | null = null;
    try { was = JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { /* As if you'd never been here. */ }
    if (!past(was?.since) || !past(was?.last)) was = null;
    const since = !was ? data.since : Date.now() - Date.parse(was.last) > AWAY ? was.last : was.since;
    if (seen) { told = Date.now(); try { localStorage.setItem(key, JSON.stringify({ since, last: now() })); } catch { /* No room: it's news again next time. */ } }
    if (since !== data.since) { data.since = since; learned(); }
}
// After the key has done its work: the desk mustn't change between your pressing it and its being heard.
for (const what of ['keydown', 'pointerdown']) addEventListener(what, () => setTimeout(here), true);
addEventListener('visibilitychange', () => { if (!document.hidden) here(); });
// “Gone quiet for 5h” goes on being true while nothing happens.
setInterval(() => { if (data.ready && !document.hidden) learned(); }, 5 * 60_000);
/** Wait for something on this page to come true, but not for ever. */
export const until = (yes: () => boolean, ms: number) => new Promise<boolean>((ok) => {
    const over = (is: boolean) => { listeners.delete(look); clearTimeout(t); ok(is); }, look = () => { if (yes()) over(true); }, t = setTimeout(() => over(yes()), ms);
    listeners.add(look); look();
});
const askTeams = async () => { data.teams = await api<{ id: string; name: string }[]>('GET', '/teams'); };
/** Which team to show: the one you chose, or the first. */
async function findTeam() {
    await askTeams();
    const team = data.teams.find((t) => t.id === (localStorage.getItem('chaotic_next_team') ?? data.team.id)) ?? data.teams[0];
    if (!team) { const was = left(); throw new Refusal(was ? `You are no longer in ${was}, and you are not in a team besides it.` : 'You are not in a team yet. Make one in the current app first.', 404); }
    data.team = { id: team.id, name: team.name };
}
async function catchUp() {
    data.projects = await api<Project[]>('GET', `/teams/${data.team.id}/projects`);
    await Promise.all([load.issues(), load.people(), load.labels(), load.needs(), load.sprints(), load.talk()]);
    data.caught++;
    learned();
    load.blockers().then(learned, () => {});
    later('keep', () => shelf.write(data.me, {
        things: Object.fromEntries(Object.entries(views).map(([kind, v]) => [kind, [...v.truth.values()]])),
        data: { team: data.team, projects: data.projects, people: data.people, labels: data.labels },
    }), 1500);
}

/** Yesterday's copy, so the next visit opens on something true enough. */
const shelf = {
    open: () => new Promise<IDBObjectStore>((ok, no) => {
        const r = indexedDB.open('chaotic-next', 2);
        r.onupgradeneeded = () => { if (r.result.objectStoreNames.contains('kept')) r.result.deleteObjectStore('kept'); r.result.createObjectStore('kept'); };
        r.onsuccess = () => ok(r.result.transaction('kept', 'readwrite').objectStore('kept'));
        r.onerror = () => no(r.error);
    }),
    read: (key: string) => shelf.open().then((s) => new Promise<any>((ok) => { const r = s.get(key); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); })).catch(() => null),
    write: (key: string, value: unknown) => shelf.open().then((s) => { s.put(value, key); }).catch(() => {}),
};

// ---- live -------------------------------------------------------------------
let tries = 0, line: WebSocket | undefined, calling = 0;
const wait = () => Math.min(30000, 500 * 2 ** ++tries) * (0.5 + Math.random() / 2);
/**
 * Open the line, then ask for everything: in that order, nothing that happens
 * meanwhile is missed. `live` means both have worked. If the asking fails, the
 * line stays open and we ask again. If the line can't be opened, we ask all
 * the same, each time we try it: what's shown is then a little old, not
 * yesterday's.
 */
function connect() {
    clearTimeout(calling);
    const ws = line = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?team_id=${data.team.id}`, ['chaotic', `chaotic.bearer.${token.get()}`]);
    const catching = async () => {
        const mine = () => ws === line && !data.signedOut, open = ws.readyState === WebSocket.OPEN;
        try {
            // Not in that team any more: what this browser kept of it goes too.
            if (!open || !data.teams.length) await askTeams();
            if (!data.teams.some((t) => t.id === data.team.id)) return void leaveTeam();
            if (!mine()) return;
            await catchUp();
            if (!mine()) return;
            changes.resume();
            if (ws.readyState === WebSocket.OPEN) { tries = 0; data.live = true; changed(); return; }
        } catch (e) { unheard(e); }
        // If the line has closed meanwhile, its closing has already seen to the next try.
        if (mine() && open && ws.readyState === WebSocket.OPEN) calling = window.setTimeout(catching, wait());
        else if (mine() && !open) calling = window.setTimeout(connect, wait());
    };
    let opened = false;
    ws.onopen = () => { opened = true; void catching(); };
    ws.onmessage = (m) => pushed(JSON.parse(m.data));
    // Neither open nor refused: some proxies just say nothing.
    const slow = setTimeout(() => { if (ws.readyState === WebSocket.CONNECTING) ws.close(); }, 5000);
    ws.onclose = (e) => {
        clearTimeout(slow);
        if (ws !== line) return;
        clearTimeout(calling);
        data.live = false; changed();
        // It worked and broke off: open it again. Refused, or told to go: ask why, and for what's new.
        if (opened && e.code !== 4001 && e.code !== 4003) calling = window.setTimeout(connect, wait()); else void catching();
    };
}
/** The team this page was in until a moment ago, told once it has loaded again. */
const LEFT = 'chaotic_next_left', left = () => { const was = sessionStorage.getItem(LEFT); sessionStorage.removeItem(LEFT); return was; };
async function leaveTeam() {
    flush.forEach((f) => f());
    // What another tab has chosen meanwhile stays chosen.
    if (localStorage.getItem('chaotic_next_team') === data.team.id) localStorage.removeItem('chaotic_next_team');
    sessionStorage.setItem(LEFT, data.team.name);
    await shelf.write(data.me, null);
    location.reload();
}
/** The line may be back, or somebody has signed in again: don't wait for the next try. */
export function reconnect() {
    data.signedOut = false;
    changes.resume();
    if (!data.ready || (data.live && line?.readyState === WebSocket.OPEN)) return;
    const old = line;
    line = undefined; old?.close();
    connect();
}
type Word = Parameters<typeof hear>[0];
/** One by one they're heard at once. When thousands come in a row, each would draw the whole page again, so they're taken a few times a second. */
const words: Word[] = [];
let listened = 0, listening = 0;
function pushed(m: Word) {
    words.push(m);
    if (listening) return;
    const listen = () => { listening = 0; listened = Date.now(); pouring = words.length > 5; each(words.splice(0), hear); pouring = false; };
    const left = listened + 250 - Date.now();
    if (left <= 0) listen(); else listening = window.setTimeout(listen, Math.min(250, left));
}
function hear(m: { type: string; entity: string; data: any }) {
    const { type, entity, data: d } = m;
    if (entity === 'issue') {
        if (type === 'deleted') { const was = data.issues.get(d.id); if (was) gone.set(d.id, was.identifier); changes.lose('issue', d.id); }
        else if (d.identifier && d.title && 'description' in d) changes.take('issue', { ...views.issue.truth.get(d.id), ...d });
        else if (d.id) later(`issue${d.id}`, async () => { const asked = changes.ask(), i = await issue.read!(d.id); if (i) changes.take('issue', i, asked); });
        if (type === 'updated') refresh('sprints', 'needs');
    } else if (entity === 'comment' && d.issue_id) {
        later(`thread${d.issue_id}`, () => loadThread(d.issue_id));
    } else if (['document', 'comment', 'document_link'].includes(entity)) {
        // Only those you've had open: the rest are asked for when you do.
        const id = entity === 'document' ? d.id : d.document_id;
        if (data.papers.has(id)) later(`paper${id}`, () => loadPaper(id));
    } else if (entity === 'activity' && d.issue_id) {
        if (data.activity.has(d.issue_id)) later(`thread${d.issue_id}`, () => loadThread(d.issue_id));
        refresh('needs');
    } else if (entity === 'relation') {
        refresh('blockers');
        // Blockers tell of open tickets only, and this may be about others.
        if (type === 'deleted' && [...views.tie.truth.values()].some((t) => joins(t, d.source_issue_id, d.target_issue_id))) later(`ties${d.source_issue_id}`, () => loadTies(d.source_issue_id));
        for (const id of [d.source_issue_id, d.target_issue_id]) if (data.activity.has(id)) later(`thread${id}`, () => loadThread(id));
    }
    else if (entity === 'inbox') refresh('needs');
    else if (entity === 'sprint') refresh('sprints');
    else if (entity === 'label') refresh('labels');
    else if (entity === 'ritual' || entity === 'attestation') refresh('needs');
}

// ---- a page that goes ------------------------------------------------------------
/** Whoever has words that aren't a change yet puts how to save them here. */
export const flush = new Set<() => void>();
addEventListener('visibilitychange', () => { if (document.hidden) flush.forEach((f) => f()); });
addEventListener('pagehide', () => { flush.forEach((f) => f()); changes.leaving(); drafts?.closing(true); });
// About to be used: whose words may it go on with?
addEventListener('focus', () => void drafts?.look());
// Brought back whole by the Back button.
addEventListener('pageshow', (e) => { if (!e.persisted) return; drafts?.closing(false); reconnect(); });
// Somebody signed in or out in another tab, or in today's app. Is it still you?
addEventListener('storage', async (e) => {
    if (data.me && e.key === ASIDE + data.me) {
        const kept = asides(), ids = new Set(kept.map((a) => a.id));
        for (const a of [...kept, ...[...views.aside.truth.values()].filter((a) => a.away && !ids.has(a.id)).map((a) => ({ ...a, away: false }))]) changes.take('aside', a);
    }
    if (e.key !== 'chaotic_token' || !data.me || !token.changed()) return;
    if (!token.get()) { data.signedOut = true; return changed(); }
    // Unreachable: this page sends nothing until it knows, and asks to be signed in.
    const still = await stillMe(data.me).catch(() => null);
    if (still) reconnect(); else if (still === false) location.reload(); else { data.signedOut = true; changed(); }
});
/** Leave nothing of yours in this browser. */
export async function signOut() {
    flush.clear();
    drafts.clear();
    await outbox?.clear();
    for (const k of Object.keys(localStorage)) if (k === LAST || k === ASIDE + data.me || k.startsWith(SEEN + data.me)) localStorage.removeItem(k);
    await shelf.write(data.me, null);
    token.set(''); location.assign('/next');
}
/** Nobody is signed in: no copy of anybody's tickets stays here. What they were writing does, for them alone. */
export const forget = () => shelf.open().then((s) => { s.clear(); }).catch(() => {});
addEventListener('online', reconnect);

/** What is being written, letter by letter, until it's sent. */
export let drafts: Drafts;
/** The words for one ticket: a reply, or why you send it back. They know its name, should it be deleted. */
const onTicket = (id: string) => ({ team: data.team.id, name: nameOf(id) });
export const write = (slot: string, id: string, text: string) => drafts.set(slot, text, onTicket(id));
export const reply = { get: (id: string) => (drafts.get(`reply:${id}`) as string | null) ?? '', set: (id: string, text: string) => write(`reply:${id}`, id, text) };
/** The same, on a document. */
export const remark = { get: (id: string) => (drafts.get(`remark:${id}`) as string | null) ?? '', set: (id: string, text: string) => drafts.set(`remark:${id}`, text, { team: data.papers.get(id)?.team_id ?? data.team.id, name: titled(id) }) };
/** Documents we asked for only to know whether they're still there. */
const looked = new Set<string>();
/** A ticket got its number, and what was being written on it goes along. */
export function renamed(from: string, to: string) { for (const d of drafts.all()) if (d.slot.endsWith(`:${from}`)) drafts.move(d.slot, d.slot.replace(from, to)); }
/** Words that nothing else on the page would show: their ticket has gone, say. `open` is the slot being written in now. */
export function strays(open?: string) {
    if (!data.caught) return [];
    return drafts.all().flatMap((d) => {
        const at = d.slot.indexOf(':'), what = d.slot.slice(0, at), id = d.slot.slice(at + 1).split('/')[0];
        if (!['reply', 'back', 'ask', 'remark'].includes(what) || !d.about || d.slot === open) return [];
        const title = `${what === 'reply' ? 'Your reply on' : what === 'remark' ? 'Your comment on' : 'What you wrote about'} ${d.about.name}`;
        const lone = (why: string) => [{ slot: d.slot, what: title, why, text: String(d.value), at: d.at }];
        if (d.about.team !== data.team.id) return !data.teams.length || data.teams.some((t) => t.id === d.about!.team) ? [] : lone('You are not in that team any more.');
        if (what === 'remark') {
            if (data.papers.get(id) === null) return lone('The document isn’t here any more.');
            if (!data.papers.has(id) && !looked.has(id)) { looked.add(id); loadPaper(id).catch(() => setTimeout(() => { looked.delete(id); changed(); }, 30_000)); }
            return [];
        }
        const now = changes.real(id);
        if (now !== id) renamed(id, now);
        const i = data.issues.get(now), rite = d.slot.split('/')[1];
        // Still something you can go back to, or are writing in now.
        const useful = !!i && (what === 'reply' || (what === 'back' ? !!data.approvals.get(now)?.some((a) => a.ritual_id === rite) : isOpen(i)));
        // What you did a moment ago isn't settled yet.
        if (useful || changes.pending('issue', now) || (rite && changes.pending('decision', `${now}/${rite}`))) return [];
        return lone(!i ? 'The ticket isn’t here any more.' : what === 'back' ? 'It has been decided since.' : 'The ticket has been closed since.');
    });
}

// ---- saying what happened ----------------------------------------------------
export interface Toast { id: string; text: string; detail?: string; /** What it is that was undone. */ was?: string; bad?: boolean; undo?: boolean; /** Tickets it's about, to go on with. */ these?: string[] }
export const toasts: Toast[] = [];
const fading = new Map<string, number>();
export function toast(text: string, more: Partial<Omit<Toast, 'text'>> = {}) {
    const t: Toast = { id: String(Math.random()), text, ...more };
    // One piece of news at a time; a refusal stays until it has been read.
    for (const old of [...toasts]) if (old.id === t.id || !old.bad) toasts.splice(toasts.indexOf(old), 1);
    toasts.push(t); changed();
    clearTimeout(fading.get(t.id));
    fading.set(t.id, window.setTimeout(() => dismiss(t.id), t.these ? 30_000 : t.bad ? 9000 : 5000));
    return t.id;
}
export function dismiss(id: string) { fading.delete(id); const at = toasts.findIndex((t) => t.id === id); if (at >= 0) { toasts.splice(at, 1); changed(); } }

const short = (s: string) => (s.length > 60 ? `${s.slice(0, 59).trimEnd()}…` : s);
/** What a deleted ticket or document was called. */
const gone = new Map<string, string>();
export const nameOf = (id: string) => { const i = data.issues.get(changes.real(id)) ?? views.issue.truth.get(changes.real(id)); return !i ? gone.get(id) ?? 'an issue' : isNew(i.id) ? `“${short(i.title)}”` : i.identifier; };
/** A document, by its title. */
export const titled = (id: string) => { const p = data.papers.get(id); return p ? `“${short(p.title)}”` : gone.get(id) ?? 'a document'; };
export const named = (ids: string[]) => (ids.length === 1 ? nameOf(ids[0]) : `${ids.length} issues`);
/** The server names people by their ids. */
const readable = (s: string) => s.replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, (id) => data.known.get(id)?.name ?? 'someone');
const FIELD: Record<string, string> = { assignee_id: 'assignee', sprint_id: 'sprint', parent_id: 'epic', issue_type: 'type', label_ids: 'labels' };
/** What a change was about, in a few words. */
export function about(c: Change): { what: string; issue: string | null; paper?: string; text: string } {
    const of = c.kind === 'issue' ? c.ref : c.kind === 'decision' ? c.ref.split('/')[0] : (c.to.issue_id as string | undefined) ?? null;
    const on = of ? nameOf(of) : '', s = (f: string) => (typeof c.to[f] === 'string' ? c.to[f] as string : '');
    switch (c.kind) {
        case 'issue': return c.does === 'make' ? { what: `New issue “${short(s('title'))}”`, issue: null, text: s('description') }
            : { what: c.does === 'drop' ? `Deleting ${on}` : `The ${Object.keys(c.to).map((f) => FIELD[f] ?? f).join(' and ')} of ${on}`, issue: of, text: s('description') || s('title') };
        case 'comment': if (c.to.document_id) { const paper = c.to.document_id as string; return { what: `${c.does === 'drop' ? 'Taking back your' : 'Your'} comment on ${titled(paper)}`, issue: null, paper, text: s('content') }; }
            return { what: c.does === 'drop' ? `Taking back your comment on ${on}` : `Your comment on ${on}`, issue: of, text: s('content') };
        case 'decision': return { what: `Your decision on ${on}`, issue: of, text: s('note') };
        case 'answer': return { what: `Your answer on ${on} for ${s('ritual')}`, issue: of, text: s('note') };
        case 'tie': return { what: `The link between ${nameOf(s('from'))} and ${nameOf(s('to'))}`, issue: s('from'), text: '' };
        case 'entry': case 'aside': return { what: 'Putting it away', issue: null, text: '' };
        default: return { what: 'Closing the sprint', issue: null, text: '' };
    }
}
function whyNot(l: Left): string {
    const { what } = about(l.change), why = readable(l.why ?? ''), open = l.back?.find((c) => c.kind === 'issue' && c.to.status);
    if (l.reason === 'refused') return `${why}${open ? ` So ${nameOf(open.ref)} is ${statusName[open.was.status as Status]} again.` : unlinked(l)}`;
    if (l.reason === 'final') return `${what} had already gone out, and can’t be taken back.`;
    if (l.reason === 'elsewhere') return `${what} is being saved by another open page.`;
    if (l.reason === 'gone') return `${what}: it isn’t there any more.`;
    if (!l.fields?.length) return `${l.by ?? 'Somebody'} has worked on it since, so it stays.`;
    return `${what} was changed by ${l.by ?? 'somebody else'} since, so it stays as they left it.${unlinked(l)}`;
}
const unlinked = (l: Left) => (l.change.kind === 'issue' && l.after?.some((c) => c.kind === 'tie') ? ' The link wasn’t made either.' : '');
/** Why some of it didn't happen, each reason once, with the tickets it's about unless it's about every one. */
function reasons(left: Left[], all: boolean): string[] {
    const by = new Map<string, string[]>();
    for (const l of left) { const why = whyNot(l), on = about(l.change).issue, key = l.reason === 'refused' && l.change.kind === 'issue' && on ? [nameOf(on)] : []; by.set(why, [...(by.get(why) ?? []), ...key]); }
    const said = [...by].map(([why, keys]) => (left.length < 2 || !keys.length || (all && by.size === 1) ? why : `${some(keys)}: ${why}`));
    return [...said.slice(0, 3), ...(said.length > 3 ? [`And ${count(said.length - 3, 'more reason')}.`] : [])];
}
const some = (keys: string[]) => (keys.length < 6 ? keys.join(', ') : `${keys.slice(0, 4).join(', ')} and ${keys.length - 4} more`);
/** The same words, about just these. */
const ofOnly = (label: string, refs: string[]) => { const ids = [...new Set(refs)]; return ids.length ? label.replace(/^\d+ issues (?=\S)/, `${named(ids)} `) : label; };
/** Steps whose question waits until all of it is answered. */
const asksLater = new WeakSet<Step>();
/** Told by `changes` when a step was undone, or when part of one didn't happen. */
function news(step: Step) {
    if (step.turn !== 'undid') data.refused += step.left.filter((l) => l.reason === 'refused').length;
    if (step.left.length && step.left.every((l) => l.reason === 'elsewhere')) return void toast('This page was away for a while, so another open one is saving what was waiting here', { id: 'elsewhere' });
    const { left, turn, label } = step, detail = reasons(left, !step.changes.length).join('\n') || undefined;
    const held = turn !== 'undid' && left.length === 1 && left[0].code === 'ticket_rituals_pending' ? left[0] : undefined;
    // One of many: others may be held up too, and then one question isn't enough.
    if (held && step.changes.length && !asksLater.has(step)) { asksLater.add(step); void step.settled.then(() => { if (step.left.length === 1 && changes.stands(step)) news(step); }); }
    else if (held) { dismiss(step.id); if (gate.ask?.(held.change.ref, (held.detail as any)?.pending_rituals ?? [], (rite, note) => {
        const issue_id = held.change.ref, on = `issue:${issue_id}`;
        act(ofOnly(label, [issue_id]), [{ kind: 'answer', make: { issue_id, ritual_id: rite.id, ritual: rite.name, mode: rite.approval_mode, note }, line: on }, { kind: 'issue', ref: issue_id, set: held.change.to, whole: held.change.whole },
            // What was to go with it still does.
            ...(held.after ?? []).map((c) => ({ kind: c.kind, whole: c.whole, line: on, ...(c.does === 'drop' ? { ref: c.ref, drop: c.to } : { make: c.to }) }))]);
    })) return; }
    if (turn === 'undid' || turn === 'redid') {
        const none = !step.changes.length;
        const part = left.length > 0;
        // Apart, and struck out if it's undone: in one line with it, “moved to Canceled” reads as if it had just been canceled.
        const what = ofOnly(label, step.changes.filter((c) => c.kind === 'issue').map((c) => c.ref)), gone = turn === 'undid' && !none;
        toast(turned(turn === 'undid', none ? 'none' : part ? 'some' : 'all'), { id: step.id, was: gone ? what : undefined, detail: gone ? detail : [what, detail].filter(Boolean).join('\n'), bad: none || left.some((l) => l.reason === 'refused') });
        return;
    }
    // The list of what isn't saved says it already, and stays.
    if (left.every((l) => l.kept)) return dismiss(step.id);
    const kept = left.some((l) => l.kept), n = left.length, whole = n > 1 && !step.changes.length;
    const these = n > 1 && left.every((l) => l.change.kind === 'issue' && l.change.does === 'set') ? left.map((l) => l.change.ref) : undefined;
    const first = about(left[0].change).what;
    toast(n > 1 ? (whole ? `Not saved: ${label}` : `${label}, but ${n} of them were not`) : `${first} was not saved`, { id: step.id, bad: true, these, detail: `${detail ?? ''}${kept ? ' What you wrote is kept.' : ''}`.trim() });
}

// ---- changing things --------------------------------------------------------
/** Do it, as one step with one undo. `say`: put up a line about it. */
function act(label: string, parts: Part[], say = true, detail?: string) {
    data.acts++;
    const step = changes.act(label, parts);
    if (!step) return null;
    // An Undo button only ever means the last thing you did.
    for (const old of toasts.filter((t) => t.undo)) dismiss(old.id);
    if (say) toast(label, { id: step.id, undo: true, detail });
    return step;
}
/** What couldn't be done is old news once you've gone back on it. */
const calm = () => { for (const old of toasts.filter((t) => t.these)) dismiss(old.id); };
export function undo() { calm(); if (!changes.undo()) toast('Nothing to undo'); }
export function redo() { calm(); if (!changes.redo()) toast('Nothing to redo'); }

/** Set by the screen: how to ask for the words a ritual wants before a ticket may move. */
export interface Rite { id: string; name: string; prompt: string; approval_mode: string; attestation: unknown }
export const gate = {
    /** Select these in the list in front of you. Answers whether they're all in it; `ask`: only that. */
    pick: null as null | ((ids: string[], ask?: boolean) => boolean),
    ask: null as null | ((issue: string, rites: Rite[], answer: (rite: Rite, note: string) => void) => boolean) };

/** Change one issue or many. `say` puts up a toast; many always do, and so does closing one, which takes it off the list. `was`: what somebody was looking at as they wrote. */
export function change(ids: string[], make: Patch | ((i: Issue) => Patch), label: string, say = false, was?: Patch, detail?: string) {
    const parts: Part[] = [];
    for (const id of ids) {
        const i = data.issues.get(changes.real(id));
        if (i) parts.push({ kind: 'issue', ref: i.id, set: typeof make === 'function' ? make(i) : make, was });
        // Somebody deleted it while you were writing. It can't be saved, but the words are kept.
        else if (was && typeof make !== 'function') parts.push({ kind: 'issue', ref: changes.real(id), set: make, was });
    }
    const moves = parts.filter((p) => 'set' in p && data.issues.has(p.ref) && Object.entries(p.set).some(([f, v]) => JSON.stringify(v) !== JSON.stringify(issue.get!(data.issues.get(p.ref)!, f))));
    return act(`${named(moves.map((p) => (p as { ref: string }).ref))} ${label}`, was ? parts : moves, say || moves.length > 1 || moves.some((p) => 'set' in p && ['done', 'canceled'].includes(p.set.status as string)), detail);
}

/**
 * Say what tickets have to do with another, or, if all of them have it already, that they don't.
 * A repeat is canceled too, so never one the other is a repeat of: nothing open would be left for the work. (Through a third ticket the server refuses it, and knows better.) Two tickets have one thing to do with each other: the new one takes the old one's place.
 */
export function relate(ids: string[], how: 'blocks' | 'blocked_by' | 'duplicates' | 'relates_to', other: string) {
    const parts: Part[] = [], names: string[] = [], type = how === 'blocked_by' ? 'blocks' : how;
    const all = ids.map(changes.real).filter((id) => id !== other && data.issues.has(id));
    if (!data.issues.has(other) || !ids.some((id) => data.issues.has(changes.real(id)))) { toast(`${data.issues.has(other) ? named(ids) : nameOf(other)} isn’t there any more`, { bad: true }); return null; }
    const between = (id: string) => [...views.tie.view.values()].filter((t) => joins(t, id, other));
    const is = (id: string) => tiesOf(id, how).includes(other), closes = (id: string) => how === 'duplicates' && isOpen(data.issues.get(id)!);
    const over = all.every((id) => is(id) && !closes(id)), kept = how === 'duplicates' && !over ? all.filter((id) => tiesOf(other, how).includes(id)) : [];
    const rest = all.filter((id) => !kept.includes(id)), closed = rest.filter(closes).length;
    const keys = some(kept.map(nameOf)), why = kept.length ? `${nameOf(other)} is a repeat of ${keys} already, so ${keys} ${kept.length > 1 ? 'stay as they are' : 'stays as it is'}.` : '';
    if (kept.length && !rest.some((id) => !is(id) || closes(id))) { toast(why, { bad: true, detail: `If that’s the wrong way round, ${isOpen(data.issues.get(other)!) ? '' : `reopen ${nameOf(other)} and `}take that link off first.` }); return null; }
    for (const id of rest) {
        const on = { line: `issue:${id}`, whole: true }, has = is(id);
        if (!over && has && !closes(id)) continue;
        names.push(id);
        // Canceling first: that's what is refused most.
        if (closes(id)) parts.push({ kind: 'issue', ref: id, set: { status: 'canceled' }, ...on });
        if (!over && has) continue;
        // A plain link is the server's to make more of, in one go.
        for (const { id: ref, ...body } of between(id)) if (over ? body.type === type && (how === 'relates_to' || (how === 'blocked_by' ? body.to : body.from) === id) : body.type !== 'relates_to') parts.push({ kind: 'tie', ref, drop: body, ...on });
        if (!over) parts.push({ kind: 'tie', make: how === 'blocked_by' ? { from: other, to: id, type } : { from: id, to: other, type }, ...on });
    }
    const shut = names.filter((id) => data.issues.get(id)!.status === 'canceled').map(nameOf), says = `${SAYS[how]} ${nameOf(other)}`, many = names.length > 1, it = data.issues.get(other)!;
    const done = over ? `no longer ${says}` : how !== 'duplicates' ? `${many ? 'are' : 'is'} ${says}` : `${closed === names.length ? 'canceled' : 'marked'} as ${says}`;
    const notes = [closed && closed < names.length ? `${closed} of them ${closed === 1 ? 'was' : 'were'} still open, and ${closed === 1 ? 'is' : 'are'} canceled now` : '', how === 'duplicates' && !over && it.status === 'canceled' ? `${it.identifier} is canceled itself` : '', over && how === 'duplicates' && shut.length ? `${some(shut)} ${shut.length > 1 ? 'are' : 'is'} still canceled` : '', why].filter(Boolean).join('\n');
    return parts.length ? act(`${named(names)} ${done}`, parts, true, notes || undefined) : null;
}

export function create(project: string, fields: Patch & { title: string }) {
    const label = `“${short(fields.title)}” created`, step = act(label, [{ kind: 'issue', make: { ...fields, project_id: project } }])!;
    // Its number comes from the server, a moment later.
    const early = step.changes[0]?.ref;
    void step.settled.then(() => { const id = step.changes[0]?.ref; if (early && id && id !== early) renamed(early, id); const t = toasts.find((x) => x.id === step.id && x.text === label); if (t && id && !isNew(id)) { t.text = `${nameOf(id)} created`; t.detail = fields.title; changed(); } });
    return step;
}

/** Answer on an issue; hand it back to whoever gave it to you, and put away what asked. One key, one undo. */
export function answerOn(id: string, content: string, back: string | null, asked: Entry[]) {
    const line = `issue:${id}`, label = `${nameOf(id)} ${back ? `answered and handed back to ${data.known.get(back)?.name ?? 'them'}` : asked.length ? 'answered' : 'commented on'}`;
    return act(label, [
        { kind: 'comment', make: { issue_id: id, content }, line },
        ...(back ? [{ kind: 'issue', ref: id, set: { assignee_id: back } }] : []),
        ...asked.map((e) => ({ kind: 'entry', ref: e.id, set: { archived_at: now() }, line })),
    ]);
}
/** Say something on a document. What you were told about it has been dealt with then. */
export function remarkOn(id: string, content: string) {
    // Only what you've had in front of you is answered. Another may have come in since.
    const read = new Set(data.remarks.get(id)?.map((c) => c.id));
    return act(`Commented on ${titled(id)}`, [
        { kind: 'comment', make: { document_id: id, content }, line: `paper:${id}` },
        ...data.inbox.filter((e) => e.document_id === id && e.kind === 'mention' && (!e.comment_id || read.has(e.comment_id))).map((e) => ({ kind: 'entry', ref: e.id, set: { archived_at: now() }, line: `paper:${id}` })),
    ]);
}
export function decide(id: string, a: Approval, yes: boolean, note: string) {
    const verdict = !yes ? 'reject-issue' : a.approval_mode === 'gate' ? 'complete-issue' : 'approve-issue';
    act(`${nameOf(id)} ${yes ? 'approved' : 'sent back'}`, [{ kind: 'decision', ref: `${id}/${a.ritual_id}`, set: { verdict, note: note || null, asks: asksFor(a) } }]);
}
/** What somebody asks approval for, down to the words. */
export const asksFor = (a?: Approval) => a && JSON.stringify([a.ritual_id, a.requested_at, a.attestation_note]);
export const sameAsk = (a?: Approval, b?: Approval) => asksFor(a) === asksFor(b);
/** Send what was refused once more, as an answer to what is asked now. */
export function sendAgain(c: Change) {
    if (c.kind === 'decision') c.to.asks = asksFor(changes.of<Decision>('decision').truth.get(c.ref));
    changes.retry(c.id);
}
/** Take a line off the desk: its notices, and what else it's about until that changes. */
export function archive(entries: Entry[], label: string, asides: string[] = [], news?: string) {
    for (const id of asides) changes.take('aside', { id, away: false, at: now() });
    return act(label, [...entries.map((e) => ({ kind: 'entry', ref: e.id, set: { archived_at: now() } })), ...asides.map((ref) => ({ kind: 'aside', ref, set: { away: true, news } }))]);
}
export function markRead(entries: Entry[]) {
    changes.act('read', entries.filter((e) => !e.read_at).map((e) => ({ kind: 'entry', ref: e.id, set: { read_at: now() } })), { forget: true });
}
export const closeSprint = (s: Sprint) => act(`${s.name} closed`, [{ kind: 'sprint', ref: s.id, set: { closing: true } }]);
