/** Asking the server for things, and knowing whether it answered. */
import { Refusal } from './changes.ts';

const KEY = 'chaotic_token';
/**
 * Whose page this is. Every tab shares one token, today's app included, so
 * somebody else may sign in beside a page that still has your words waiting.
 * This page then sends nothing until `accept()`: whoever calls that has asked
 * the server that it's still you.
 */
let ours: string | undefined;
export const token = {
    get: () => localStorage.getItem(KEY) ?? '',
    set: (t: string) => { localStorage.setItem(KEY, t); ours = t; },
    accept: () => { ours = token.get(); },
    changed: () => ours !== undefined && ours !== token.get(),
};

/** A server that says nothing for this long is as good as gone. */
const PATIENCE = 30_000;
/** A browser lets a closing page finish requests of up to 64 KB, all together. */
const SMALL = 8_000;

interface More {
    /** Sent as Idempotency-Key: however often this is sent, the server does it once. */
    key?: string;
    /** Ask as whoever is signed in now, to find out who that is. */
    whoever?: boolean;
}

export async function api<T>(method: string, path: string, body?: unknown, more: More = {}): Promise<T> {
    ours ??= token.get();
    if (token.changed() && !more.whoever) throw new Refusal('Somebody else has signed in.', 401, 'someone_else');
    const text = body === undefined ? undefined : JSON.stringify(body);
    let res: Response;
    try {
        res = await fetch(`/api${path}`, {
            method, body: text, signal: AbortSignal.timeout(PATIENCE),
            // A change goes on being sent when the page that made it has closed.
            keepalive: method !== 'GET' && (text?.length ?? 0) < SMALL,
            headers: {
                Authorization: `Bearer ${token.get()}`,
                ...(text === undefined ? {} : { 'Content-Type': 'application/json' }),
                ...(more.key ? { 'Idempotency-Key': more.key } : {}),
            },
        });
        // Read here, so an answer cut off half way counts as no answer.
        if (res.ok) return res.status === 204 ? (null as T) : ((await res.json()) as T);
    } catch { throw new Refusal('The server can’t be reached.'); }
    const detail = (await res.json().catch(() => null))?.detail;
    const said = typeof detail === 'string' ? detail
        : Array.isArray(detail) ? detail.map((d) => d.msg).join('; ')
        : detail?.message ?? `The server said ${res.status}.`;
    throw new Refusal(said, res.status, detail?.error_code ?? '', detail, Number(res.headers.get('Retry-After')) || undefined);
}
