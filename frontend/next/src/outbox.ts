/**
 * Where changes wait that the server hasn't answered, so a page that closes
 * or crashes doesn't lose them.
 *
 * Each open page keeps its own list. A page that starts takes over the lists
 * of pages that have gone, and only those.
 *
 * It's `localStorage` because that is written before the next line runs. A
 * page that's closing can't wait for anything slower.
 */
import { uid, type Change } from './changes.ts';

const HEAD = 'chaotic_next_unsent';
/** The shape of what's kept. A page leaves alone what another version wrote. */
const SHAPE = 1;
/** Without locks (over plain http) an open page says it's there this often, and is taken for gone after this long. */
const BEAT = 60_000, GONE = 5 * BEAT;
interface Kept { shape: number; at: number; closed: boolean; log: Change[] }

const keysOf = (user: string) => Object.keys(localStorage).filter((k) => k.startsWith(`${HEAD}:${user}:`));
/** Somebody signs out, and wants nothing of theirs left in this browser. */
export const clearOutbox = (user: string) => keysOf(user).forEach((k) => localStorage.removeItem(k));

export function createOutbox(user: string, o: { full(): void }) {
    const mine = `${HEAD}:${user}:${uid()}`;
    const locks: LockManager | undefined = globalThis.navigator?.locks;
    // Held for as long as this page lives; the browser lets go of it for us.
    void locks?.request(mine, () => new Promise(() => {}));

    let was: { closed: boolean; log: Change[] } | null = null;
    /** A page that slept may have been taken for gone. What it had is another's now, and must not be written again. */
    const owns = () => !was || localStorage.getItem(mine) !== null;
    function save(log: Change[], closed = false): boolean {
        if (!owns()) return false;
        if (!log.length) { if (was) localStorage.removeItem(mine); was = null; return true; }
        try { localStorage.setItem(mine, JSON.stringify({ shape: SHAPE, at: Date.now(), closed, log } satisfies Kept)); was = { closed, log }; return true; } catch { o.full(); return false; }
    }
    if (!locks) setInterval(() => { if (was && !was.closed) save(was.log); }, BEAT);

    /** Hand over the changes of pages that have gone. `adopt` puts them in this page's list, and answers with any it can't use. */
    async function take(adopt: (log: Change[]) => Change[] | void) {
        const claim = (key: string, free: (at: number) => boolean) => {
            const text = localStorage.getItem(key);
            let kept: Kept;
            try { kept = JSON.parse(text!); if (!Array.isArray(kept.log)) return; } catch { return; }
            // A page that said goodbye may still be holding its lock for a moment.
            if (kept.shape !== SHAPE || !(kept.closed || free(kept.at))) return;
            // Out of the old list before it goes into ours: there may not be room for both.
            // Nothing else can run in between.
            localStorage.removeItem(key);
            let left: Change[] | void = kept.log;
            try { left = adopt(kept.log); } finally {
                // Ours didn't fit after all, or there's something we don't know: it stays where it was.
                const here = localStorage.getItem(mine) ?? '', still = kept.log.filter((c) => (left ?? []).includes(c) || !here.includes(c.id));
                if (still.length) try { localStorage.setItem(key, JSON.stringify({ ...kept, closed: true, log: still })); } catch { o.full(); }
            }
        };
        for (const key of keysOf(user).filter((k) => k !== mine)) {
            if (locks) await locks.request(key, { ifAvailable: true }, (lock) => claim(key, () => !!lock));
            else claim(key, (at) => Date.now() - at > GONE);
        }
    }
    return { save, take, owns };
}
