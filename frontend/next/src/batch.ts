/**
 * Ticket changes asked for at the same moment go to the server as one request.
 *
 * Whoever asks notices nothing: each change has a key and an answer of its
 * own, saved or refused, as if it had been sent alone. One by itself is.
 */
import { Refusal, type Fields } from './changes.ts';
import { api, refusal } from './server.ts';
import type { Issue } from './types.ts';

interface One { id: string; update: Fields; key: string; done(i: Issue | null): void; fail(e: unknown): void }
interface Result { saved: boolean; issue: Issue | null; status: number; detail: unknown }

/** As many as the server takes in one call, and as much as a closing page may send. */
const MOST = 50, BIG = 7000;
/** A browser asks a server six things at once, and loading needs some of that. What waits here goes together when its turn comes. */
const AT_ONCE = 4;
/** The call as a whole didn't get through. Its changes are fine, and are asked again as they are. */
const LATER = [0, 401, 408, 425, 429, 502, 503, 504];

let waiting: One[] = [], out = 0, soon = false;

export function patch(id: string, update: Fields, key: string): Promise<Issue | null> {
    return new Promise((done, fail) => {
        waiting.push({ id, update, key, done, fail });
        if (soon) return;
        soon = true;
        queueMicrotask(() => { soon = false; send(); });
    });
}
/** Send what waits. `now`: all of it, because the page is going. */
export function send(now = false) {
    while (waiting.length && (now || out < AT_ONCE)) {
        const these: One[] = [];
        for (let size = 0; waiting.length && these.length < MOST; these.push(waiting.shift()!)) {
            // In bytes: a letter can take four.
            size += new Blob([JSON.stringify(waiting[0])]).size + 30;
            if (these.length && size > BIG) break;
        }
        out++;
        void go(these).finally(() => { out--; send(); });
    }
}
const alone = (c: One) => api<Issue>('PATCH', `/issues/${c.id}`, c.update, { key: c.key }).then(c.done, c.fail);
async function go(these: One[]) {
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
