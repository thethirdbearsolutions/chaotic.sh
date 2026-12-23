/**
 * Words you are still writing: a reply, a new ticket, a reason, an answer.
 *
 * They aren't a change yet, so `changes.ts` doesn't know of them. Each letter
 * is written down here as it's typed, so closing the thing you were writing
 * in, or the page, never loses it.
 *
 * What you write for has a name, its slot (`reply:<ticket>`). Every open page
 * writes under its own name within the slot, so two pages never write over
 * each other. A page that comes later starts from the newest words there.
 */
import { uid } from './changes.ts';

const HEAD = 'chaotic_next_words';
/** What the words are about, for when the thing itself has gone. */
export interface About { team: string; name: string }
export interface Draft { slot: string; at: number; value: unknown; about?: About }

const empty = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && !v.trim());

export function createDrafts(user: string, o: { full(): void }) {
    const page = uid(), head = `${HEAD}:${user}:`;
    const mine = (slot: string) => `${head}${slot}|${page}`;
    /** The words this page started from, which another page wrote. Ours take their place, unless they've changed since. */
    const from = new Map<string, { key: string; raw: string }>();
    const read = (key: string): Draft | null => { try { const d = JSON.parse(localStorage.getItem(key)!); return typeof d?.at === 'number' ? { ...d, slot: key.slice(head.length, key.lastIndexOf('|')) } : null; } catch { return null; } };
    const keys = (slot = '') => Object.keys(localStorage).filter((k) => k.startsWith(slot ? `${head}${slot}|` : head));

    function get(slot: string): unknown {
        const own = read(mine(slot));
        if (own) return own.value;
        const [key, d] = keys(slot).map((k) => [k, read(k)] as const).filter((x) => x[1]).sort((a, b) => b[1]!.at - a[1]!.at)[0] ?? [];
        if (!key) return null;
        from.set(slot, { key, raw: localStorage.getItem(key)! });
        return d!.value;
    }
    function set(slot: string, value: unknown, about?: About) {
        const was = from.get(slot);
        if (empty(value)) localStorage.removeItem(mine(slot));
        // No room: the words are still on the screen, and what was written down before stays.
        else try { localStorage.setItem(mine(slot), JSON.stringify({ at: Date.now(), value, about })); } catch { return o.full(); }
        if (was && localStorage.getItem(was.key) === was.raw) localStorage.removeItem(was.key);
        from.delete(slot);
    }
    /** Every slot with words in it, the newest first. */
    function all(): Draft[] {
        const by = new Map<string, Draft>();
        for (const k of keys()) { const d = read(k); if (d && d.at > (by.get(d.slot)?.at ?? -1)) by.set(d.slot, d); }
        return [...by.values()].sort((a, b) => b.at - a.at);
    }
    /** The thing has another name now. Its words go along, and never over others. */
    function move(slot: string, to: string) {
        for (const k of keys(slot)) {
            const raw = localStorage.getItem(k)!, page = k.slice(k.lastIndexOf('|'));
            let at = `${head}${to}${page}`;
            while (localStorage.getItem(at) !== null) at += '+';
            localStorage.removeItem(k);
            try { localStorage.setItem(at, raw); } catch { localStorage.setItem(k, raw); }
        }
        from.delete(slot);
    }
    /** Throw away what is in a slot, whoever wrote it. */
    const drop = (slot: string) => { keys(slot).forEach((k) => localStorage.removeItem(k)); from.delete(slot); };
    const clear = () => { keys().forEach((k) => localStorage.removeItem(k)); from.clear(); };
    return { get, set, all, move, drop, clear };
}
export type Drafts = ReturnType<typeof createDrafts>;
