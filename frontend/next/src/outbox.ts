/**
 * Where changes wait that the server hasn't answered, so a page that closes
 * or crashes doesn't lose them.
 *
 * Each open page keeps its own list. A page that starts takes over the lists
 * of pages that have gone, and only those: two pages sending the same thing
 * would be harmless (the keys see to that), but showing it twice wouldn't.
 *
 * It's `localStorage` because that is written before the next line runs. A
 * page that's closing can't wait for anything slower.
 */
import { uid, type Change } from './changes.ts';

const HEAD = 'chaotic_next_unsent';
/** Without locks (over plain http) a crashed page can't be told from an open one, except by its age. */
const DAY = 24 * 3600_000;
interface Kept { at: number; closed: boolean; log: Change[] }

export function createOutbox(user: string, o: { full(): void }) {
    const mine = `${HEAD}:${user}:${uid()}`;
    const locks: LockManager | undefined = globalThis.navigator?.locks;
    // Held for as long as this page lives; the browser lets go of it for us.
    void locks?.request(mine, () => new Promise(() => {}));

    let was = false;
    function save(log: Change[], closed = false) {
        if (!log.length) { if (was) localStorage.removeItem(mine); was = false; return; }
        try { localStorage.setItem(mine, JSON.stringify({ at: Date.now(), closed, log } satisfies Kept)); was = true; } catch { o.full(); }
    }
    /** Hand over the changes of pages that have gone. `adopt` writes them down as this page's before theirs are crossed out. */
    async function take(adopt: (log: Change[]) => void) {
        const claim = (key: string, free: boolean) => {
            const text = localStorage.getItem(key);
            if (!text) return;
            let kept: Kept;
            try { kept = JSON.parse(text); } catch { return localStorage.removeItem(key); }
            // A page that said goodbye may still be holding its lock for a moment.
            if (!kept.closed && !free) return;
            adopt(kept.log);
            localStorage.removeItem(key);
        };
        for (const key of Object.keys(localStorage).filter((k) => k.startsWith(`${HEAD}:${user}:`) && k !== mine)) {
            if (locks) await locks.request(key, { ifAvailable: true }, (lock) => claim(key, !!lock));
            else claim(key, Date.now() - (JSON.parse(localStorage.getItem(key) ?? '{}').at ?? 0) > DAY);
        }
    }
    return { save, take };
}
