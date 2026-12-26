/**
 * What each kind of thing is, for `changes.ts`: where it lives on the server, how it's sent, asked for and
 * undone. It's handed the data (`World`), for the data is made of these.
 */
import { read, recall, patch as send } from './batch.ts';
import { Refusal, type Change, type Changes, type Fields, type Kind, type Moved } from './changes.ts';
import type { Known } from './known.ts';
import { api, orNull } from './server.ts';
import { toast } from './toasts.ts';
import type { Activity, Approval, Aside, Comment, Decision, Entry, Issue, Label, Relation, Sprint, Tie } from './types.ts';

/** What these need of the data they make up. */
interface World {
    data: { me: string; team: { id: string }; labels: Label[]; known: Map<string, Known>; issues: ReadonlyMap<string, Issue> };
    changes: Pick<Changes, 'ask' | 'take' | 'takeAll' | 'lose' | 'of'>;
    nameOf(id: string): string;
    /** The server has done this, so more may be different: whoever loads asks again. */
    landed(kind: 'decision' | 'answer' | 'sprint' | 'tie', on: string): void;
}

let w: World;
export type How = Tie['type'] | 'blocked_by' | 'duplicated_by';
/** What the server can't take back waits this long, so that you can. */
const HOLD = 10_000;
export const now = () => new Date().toISOString();
const wrote = (what: { user_id?: string | null; user_name?: string | null; author_id?: string | null; author_name?: string | null }) => {
    const id = what.user_id ?? what.author_id;
    return id === w.data.me ? 'you, somewhere else' : w.data.known.get(id ?? '')?.name ?? what.user_name ?? what.author_name ?? 'somebody';
};
/** Every one of them: the route gives the first hundred unless asked for more, and the oldest first. */
export const commentsOf = (ref: string) => `/issues/${ref}/comments?limit=1000000`;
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
        if (label_ids) now.labels = (label_ids as string[]).map((id) => i.labels.find((l) => l.id === id) ?? w.data.labels.find((l) => l.id === id)!).filter(Boolean);
        if (rest.status && rest.status !== i.status && i.last_decision?.verdict === 'approved') now.last_decision = null;
        if (rest.status === 'done' && i.status !== 'done') now.completed_at = new Date().toISOString();
        return now;
    },
    draft: (ref, { label_ids, ...fields }) => issue.put!({
        id: ref, identifier: 'New', number: Infinity, title: '', description: null, status: 'backlog', priority: 'no_priority', issue_type: 'task', estimate: null, assignee_id: null,
        creator_id: w.data.me, creator_name: null, sprint_id: null, parent_id: null, labels: [], created_at: now(), updated_at: now(), completed_at: null, project_id: '',
    }, { ...fields, label_ids: label_ids ?? [] }),
    twin: (i, body) => i.creator_id === w.data.me && i.project_id === body.project_id && i.title === body.title,
    read: (ref) => read(ref, w.data.issues.get(ref)?.identifier, w.data.team.id),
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
            const acts = await history(c.ref), since = acts.slice(0, acts.findIndex((a) => a.field_name === 'assignee_id' && a.user_id === w.data.me) + 1);
            if (!since.length || since.some((a) => a.user_id !== w.data.me)) throw e;
            await patch({ assignee_id: null }, `${c.key}-down`);
            return patch(body, `${c.key}-up`);
        });
    },
    async touched(ref) {
        const [acts, said] = await Promise.all([history(ref), api<Comment[]>('GET', commentsOf(ref))]).catch((e) => (orNull(e), [[], []] as [Activity[], Comment[]]));
        const other = acts.find((a) => a.user_id !== w.data.me) ?? said.find((c) => c.author_id !== w.data.me);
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
    draft: (ref, body) => ({ id: ref, issue_id: '', content: '', ...body, author_id: w.data.me, author_name: null, created_at: now(), unsent: true }),
    twin: (c, body) => c.author_id === w.data.me && (body.document_id ? c.document_id === body.document_id : c.issue_id === body.issue_id) && c.content.trim() === (body.content as string).trim(),
    async send(c, { issue_id, document_id, content }) {
        const at = document_id ? `/documents/${document_id}/comments` : `/issues/${issue_id}/comments`;
        if (c.does === 'drop') return api('DELETE', `${at}/${c.ref}`);
        const sent = await api<Comment & { warnings?: string[] }>('POST', at, { content }, { key: c.key });
        if (sent.warnings?.length) toast('Your comment is posted, but not everybody was told', { detail: sent.warnings.join(' ') });
        return sent;
    },
};

/** What somebody asks approval for, down to the words. */
export const asksFor = (a?: Approval) => a && JSON.stringify([a.ritual_id, a.requested_at, a.attestation_note]);
export const sameAsk = (a?: Approval, b?: Approval) => asksFor(a) === asksFor(b);

/** Somebody's answer to work that waits for approval. */
const decision: Kind<Decision> = {
    once: true, read: null, touched: null, words: ['note'], hold: HOLD,
    async send(c, { verdict, note }) {
        const [on, ritual] = c.ref.split('/'), now = w.changes.of<Decision>('decision').truth.get(c.ref);
        // It waits ten seconds before it goes, and they may have asked again with other words.
        if (now && c.to.asks && asksFor(now) !== c.to.asks) throw new Refusal('You were asked again since, in other words. Look at it again.', 409, 'asked_again');
        await api('POST', `/rituals/${ritual}/${verdict}/${on}`, note ? { note } : {}, { key: c.key });
        w.landed('decision', on);
        return null;
    },
};

/** What a ritual wants to hear before a ticket may move. */
const answer: Kind = {
    once: true, read: null, touched: null, words: ['note'], hold: 0,
    async send(c, { ritual_id, issue_id, mode, note }) {
        await api('POST', `/rituals/${ritual_id}/${mode === 'gate' ? 'complete-issue' : 'attest-issue'}/${issue_id}`, { note }, { key: c.key });
        w.landed('answer', issue_id as string);
        return null;
    },
};

/** Told from whichever end was asked. */
export const tied = (r: Relation): Tie => {
    const back = r.direction === 'incoming';
    return { id: r.id, from: back ? r.related_issue_id : r.issue_id, to: back ? r.issue_id : r.related_issue_id, type: r.relation_type === 'blocked_by' ? 'blocks' : r.relation_type as Tie['type'] };
};
export const SAYS: Record<How, string> = { blocked_by: 'blocked by', blocks: 'blocking', duplicates: 'a repeat of', duplicated_by: 'repeated by', relates_to: 'related to' };
export const linksOf = async (id: string) => (await api<Relation[]>('GET', `/issues/${id}/relations`)).map(tied);
export const joins = (t: { from: string; to: string }, a: unknown, b: unknown) => (t.from === a && t.to === b) || (t.from === b && t.to === a);

const tie: Kind<Tie> = {
    // Asked twice for the same one, the server answers with the one it has.
    once: true, read: null,
    // The same link may say something else by now: somebody made more of it.
    async touched(ref, { from, type }) { const now = (await linksOf(from as string)).find((t) => t.id === ref); if (now && now.type !== type) w.changes.take('tie', now); return now && now.type !== type ? 'Somebody' : null; },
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
            if (over || had) w.landed('tie', from as string);
            return null;
        }
        const asked = w.changes.ask(), there = again ? [] : (await linksOf(from as string)).filter((t) => joins(t, from, to));
        const same = there.find((t) => t.type === type && (type === 'relates_to' || t.from === from)), other = there.find((t) => t !== same && t.type !== 'relates_to');
        if (other) {
            w.changes.takeAll('tie', there, asked, (t: Tie) => joins(t, from, to));
            throw new Refusal(`${w.nameOf(other.from)} is ${SAYS[other.type]} ${w.nameOf(other.to)} already.`, 409, 'linked');
        }
        if (!again) { delete c.to.had; delete c.to.over; }
        if (same) c.to.had = true; else if (there[0]) c.to.over = { from: there[0].from, to: there[0].to };
        const now = tied(await make({ from: from as string, to: to as string }, type, c.key).catch((e) => {
            if (e instanceof Refusal && /blocking cycle$/.test(e.message)) e.message = `They would wait for each other in a circle: ${w.nameOf(from as string)} already waits for ${w.nameOf(to as string)}.`;
            throw e;
        }));
        for (const t of there) if (t.id !== now.id) w.changes.lose('tie', t.id);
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
        localStorage.setItem(ASIDE + w.data.me, JSON.stringify(away ? [...kept, { id: c.ref, away, at: now(), news }] : kept));
        return null;
    },
};

export const ASIDE = 'chaotic_next_aside:', asides = (): Aside[] => { try { return (JSON.parse(localStorage.getItem(ASIDE + w.data.me) ?? '[]') as Aside[]).filter((a) => Date.now() - Date.parse(a.at) < 60 * 864e5); } catch { return []; } };
const over = (s: Sprint) => !!s.closing || s.limbo || s.status === 'completed';

const sprint: Kind<Sprint> = {
    once: true, touched: null, hold: HOLD,
    get: (s, f) => (f === 'closing' ? over(s) : (s as any)[f]),
    read: (ref) => api<Sprint>('GET', `/sprints/${ref}`).catch(orNull),
    async send(c) { const s = await api<Sprint>('POST', `/sprints/${c.ref}/close`, undefined, { key: c.key }); w.landed('sprint', c.ref); return s; },
};

/** Called once, by `data.ts`: there's one `w`. */
export function createKinds(world: World) { w = world; return { issue, comment, decision, answer, entry, sprint, aside, tie }; }
