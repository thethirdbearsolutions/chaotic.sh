/**
 * Tickets asked for or changed at the same moment go to the server as one request.
 *
 * Whoever asks notices nothing: each change has a key and an answer of its
 * own, saved or refused, as if it had been sent alone. One by itself is.
 */
import { Refusal, type Fields } from './changes.ts';
import { api, orNull, refusal } from './server.ts';
import type { Issue } from './types.ts';

interface One { id: string; done(i: Issue | null): void; fail(e: unknown): void }
interface Update extends One { update: Fields; key: string }
interface Look extends One { /** Its number, which is how the server finds many. */ name?: string; team: string }
interface Result { saved: boolean; issue: Issue | null; status: number; detail: unknown }

/** As many as the server takes in one call, and as much as a closing page may send. */
const MOST = 50, BIG = 7000;
/** So many the server finds by number in one question. */
const NAMES = 100;
/** A browser asks a server six things at once, and loading needs some of that. What waits here goes together when its turn comes. */
const AT_ONCE = 4;
/** The call as a whole didn't get through. Its changes are fine, and are asked again as they are. */
const LATER = [0, 401, 408, 425, 429, 502, 503, 504];

const updates: Update[] = [], looks: Look[] = [];
let out = 0, soon = false;

const put = <T extends One>(waiting: T[], what: Omit<T, 'done' | 'fail'>) => new Promise<Issue | null>((done, fail) => {
    waiting.push({ ...what, done, fail } as T);
    if (soon) return;
    soon = true;
    queueMicrotask(() => { soon = false; send(); });
});
export const patch = (id: string, update: Fields, key: string) => put(updates, { id, update, key });
/** The ticket as it is now; null if it isn't there. */
export const read = (id: string, name: string | undefined, team: string) => put(looks, { id, name, team });
/** Take back a change that hasn't left yet. Answers whether it did; nobody hears of that change again. */
export function recall(key: string) {
    const at = updates.findIndex((c) => c.key === key);
    if (at >= 0) updates.splice(at, 1);
    return at >= 0;
}
function send() {
    const start = (run: Promise<unknown>) => { out++; void run.finally(() => { out--; send(); }); };
    while (looks.length && out < AT_ONCE) {
        const team = looks[0].team, these: Look[] = [];
        while (looks.length && these.length < NAMES && looks[0].team === team) these.push(looks.shift()!);
        start(find(these));
    }
    while (updates.length && out < AT_ONCE) {
        const these: Update[] = [];
        for (let size = 0; updates.length && these.length < MOST; these.push(updates.shift()!)) {
            // In bytes: a letter can take four.
            size += new Blob([JSON.stringify(updates[0])]).size + 30;
            if (these.length && size > BIG) break;
        }
        start(save(these));
    }
}
const look = (c: Look) => api<Issue>('GET', `/issues/${c.id}`).catch(orNull).then(c.done, c.fail);
async function find(these: Look[]) {
    const names = these.map((c) => c.name).filter(Boolean);
    let left = these;
    if (names.length > 1) try {
        const { issues } = await api<{ issues: Issue[] }>('GET', `/teams/${these[0].team}/issues/query?limit=${NAMES}&where=${encodeURIComponent(`identifier=${names.join(',')}`)}`);
        const by = new Map(issues.map((i) => [i.id, i]));
        left = these.filter((c) => !by.has(c.id));
        for (const c of these) if (by.has(c.id)) c.done(by.get(c.id)!);
    } catch (e) {
        if (!(e instanceof Refusal) || LATER.includes(e.status)) return these.forEach((c) => c.fail(e));
        // One that isn't there any more spoils the question for the rest.
    }
    for (const c of left) await look(c);
}
const alone = (c: Update) => api<Issue>('PATCH', `/issues/${c.id}`, c.update, { key: c.key }).then(c.done, c.fail);
async function save(these: Update[]) {
    if (these.length === 1) return alone(these[0]);
    try {
        const { results } = await api<{ results: Result[] }>('POST', '/issues/batch', { changes: these.map(({ id, update, key }) => ({ issue_id: id, update, key })) });
        these.forEach((c, n) => { const r = results[n]; if (!r) c.fail(new Refusal('The server didn’t say what became of it.')); else if (r.saved) c.done(r.issue); else c.fail(refusal(r.status, r.detail)); });
    } catch (e) {
        if (!(e instanceof Refusal) || LATER.includes(e.status)) return these.forEach((c) => c.fail(e));
        // One that the server can't read spoils the call for the rest. With the same keys, none is done twice.
        for (const c of these) await alone(c);
    }
}
