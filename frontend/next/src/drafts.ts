/**
 * Words you are still writing: a reply, a new ticket, a reason, an answer.
 *
 * They aren't a change yet, so `changes.ts` doesn't know of them. Each letter
 * is written down here as it's typed, so closing the thing you were writing
 * in, or the page, never loses it.
 *
 * What you write for has a name, its slot (`reply:<ticket>`). Every open page
 * writes under its own name within the slot, and leaves alone what another
 * open page is writing. Once that page has gone, the next one goes on with
 * its words.
 */
import { uid } from './changes.ts';

const HEAD = 'chaotic_next_words';
/** What the words are about, for when the thing itself has gone. */
export interface About { team: string; name: string }
export interface Draft { slot: string; at: number; value: unknown; about?: About }

const empty = (v: unknown) => v === null || v === undefined || (typeof v === 'string' && !v.trim());

/** Without locks (over plain http) an open page says it's there this often, and is taken for gone after this long. */
const BEAT = 60_000, GONE = 5 * BEAT;

export function createDrafts(user: string, o: { full(): void }) {
    const page = uid(), head = `${HEAD}:${user}:`, locks: LockManager | undefined = globalThis.navigator?.locks, LOCK = `${HEAD}-page:`;
    const named = new Map<string, string>(), real = (slot: string): string => (named.has(slot) ? real(named.get(slot)!) : slot);
    const mine = (slot: string) => `${head}${slot}|${page}`;
    /** What the browser had no room for. It lives as long as this page. */
    const loose = new Map<string, Draft>();
    type Written = Draft & { /** Without locks: when its page last said it's there. */ seen?: number; /** Its page said goodbye. */ closed?: boolean };
    const read = (key: string): Written | null => { try { const d = JSON.parse(localStorage.getItem(key)!); return typeof d?.at === 'number' ? { ...d, slot: key.slice(head.length, key.lastIndexOf('|')) } : null; } catch { return null; } };
    const keys = (slot = '') => Object.keys(localStorage).filter((k) => k.startsWith(slot ? `${head}${slot}|` : head));
    const pageOf = (key: string) => key.slice(key.lastIndexOf('|') + 1).replace(/\++$/, '');

    // Which pages are open. Each holds a lock for as long as it lives; the browser lets go of it for us.
    let open = new Set<string>();
    void locks?.request(LOCK + page, () => new Promise(() => {}));
    /** Look again which pages are open. Do it when this page is about to be used. */
    const look = async () => { if (locks) open = new Set((await locks.query()).held?.flatMap((l) => (l.name?.startsWith(LOCK) ? [l.name.slice(LOCK.length)] : []))); };
    const busy = (key: string, d: Written) => pageOf(key) !== page && !d.closed && (locks ? open.has(pageOf(key)) : Date.now() - (d.seen ?? d.at) < GONE);
    const again = (more: { closed?: boolean; seen?: number }) => {
        for (const k of keys()) if (pageOf(k) === page) { const d = read(k); if (d) try { localStorage.setItem(k, JSON.stringify({ at: d.at, value: d.value, about: d.about, ...more })); } catch { /* What was there stays. */ } }
    };
    /** This page is going, or was brought back by the Back button. */
    const closing = (closed: boolean) => again(closed ? { closed } : { seen: Date.now() });
    if (!locks) setInterval(() => again({ seen: Date.now() }), BEAT);

    /** What's written in a slot. Words of a page that has gone are this page's from now on, so no other page starts from them too. */
    function get(name: string): unknown {
        const slot = real(name), own = loose.get(slot) ?? read(mine(slot));
        if (own) return own.value;
        const [key, d] = keys(slot).map((k) => [k, read(k)] as const).filter(([k, x]) => x && !busy(k, x)).sort((a, b) => b[1]!.at - a[1]!.at)[0] ?? [];
        if (!key) return null;
        // Out of the old place first: there may not be room for both. Nothing else can run in between.
        const raw = localStorage.getItem(key)!;
        localStorage.removeItem(key);
        try { localStorage.setItem(mine(slot), JSON.stringify({ at: d!.at, value: d!.value, about: d!.about })); } catch { localStorage.setItem(key, raw); }
        return d!.value;
    }
    /** Answers whether it's written down where closing the page doesn't lose it. */
    function set(name: string, value: unknown, about?: About): boolean {
        const slot = real(name);
        if (empty(value)) localStorage.removeItem(mine(slot));
        else try { localStorage.setItem(mine(slot), JSON.stringify({ at: Date.now(), value, about })); } catch {
            // No room. What was written down before stays, and this page remembers the rest.
            loose.set(slot, { slot, at: Date.now(), value, about });
            o.full();
            return false;
        }
        loose.delete(slot);
        return true;
    }
    /** Every slot with words in it, the newest first. */
    function all(): Draft[] {
        const by = new Map<string, Draft>(loose);
        for (const k of keys()) { const d = read(k); if (d && d.at > (by.get(d.slot)?.at ?? -1)) by.set(d.slot, d); }
        return [...by.values()].sort((a, b) => b.at - a.at);
    }
    /** The thing has another name now. Its words go along, and never over others. */
    function move(slot: string, to: string) {
        if (slot === to) return;
        // Whoever still has it open under the old name means this one.
        named.set(slot, to);
        const l = loose.get(slot);
        if (l) { loose.delete(slot); loose.set(to, { ...l, slot: to }); }
        for (const k of keys(slot)) {
            const raw = localStorage.getItem(k)!, page = k.slice(k.lastIndexOf('|'));
            let at = `${head}${to}${page}`;
            while (localStorage.getItem(at) !== null) at += '+';
            localStorage.removeItem(k);
            try { localStorage.setItem(at, raw); } catch { localStorage.setItem(k, raw); }
        }
    }
    /** Throw away what is in a slot, whoever wrote it. */
    const drop = (slot: string) => { loose.delete(slot); keys(slot).forEach((k) => localStorage.removeItem(k)); };
    const clear = () => { loose.clear(); keys().forEach((k) => localStorage.removeItem(k)); };
    return { get, set, all, move, drop, clear, look, closing };
}
export type Drafts = ReturnType<typeof createDrafts>;
