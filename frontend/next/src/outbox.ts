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
const read = (key: string): Kept | null => { try { const kept = JSON.parse(localStorage.getItem(key)!); return Array.isArray(kept.log) ? kept : null; } catch { return null; } };
/** Run this while no page has that list open. Not at all, if one has. */
async function ifGone(key: string, run: () => void) {
    const at = read(key)?.at ?? 0;
    // A page that said goodbye may still be holding its lock for a moment.
    const gone = (free: boolean) => { if (free || read(key)?.closed) run(); };
    const locks = globalThis.navigator?.locks;
    if (locks) await locks.request(key, { ifAvailable: true }, (lock) => gone(!!lock)); else gone(Date.now() - at > GONE);
}

export function createOutbox(user: string, o: { full(): void }) {
    const locks: LockManager | undefined = globalThis.navigator?.locks;
    let mine = '';
    function start() {
        mine = `${HEAD}:${user}:${uid()}`;
        // Held for as long as this page lives; the browser lets go of it for us.
        void locks?.request(mine, () => new Promise(() => {}));
    }
    start();

    let was: { closed: boolean; log: Change[] } | null = null;
    const owns = () => !was || localStorage.getItem(mine) !== null;
    /**
     * A page that slept, or came back with the Back button, may have been taken
     * for gone. What it had is another's now, and must not be written again:
     * here are the ids of that, once. From then on it has a new list.
     */
    function taken(): string[] | null {
        if (owns()) return null;
        const ids = was!.log.map((c) => c.id);
        was = null;
        start();
        return ids;
    }
    function save(log: Change[], closed = false): boolean {
        if (!owns()) return false;
        if (!log.length) { if (was) localStorage.removeItem(mine); was = null; return true; }
        try { localStorage.setItem(mine, JSON.stringify({ shape: SHAPE, at: Date.now(), closed, log } satisfies Kept)); was = { closed, log: [...log] }; return true; } catch { o.full(); return false; }
    }
    if (!locks) setInterval(() => { if (was && !was.closed) save(was.log); }, BEAT);

    /** Hand over the changes of pages that have gone. `adopt` puts them in this page's list, and answers with any it can't use. */
    async function take(adopt: (log: Change[]) => Change[] | void) {
        const claim = (key: string) => {
            const kept = read(key);
            if (kept?.shape !== SHAPE) return;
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
        for (const key of keysOf(user).filter((k) => k !== mine)) await ifGone(key, () => claim(key));
    }
    /**
     * Somebody signs out, and wants nothing of theirs left in this browser. A
     * page of theirs that's still open keeps its own: it shows those words, and
     * is where to be asked about them.
     */
    async function clear() {
        localStorage.removeItem(mine); was = null;
        for (const key of keysOf(user)) await ifGone(key, () => localStorage.removeItem(key));
    }
    return { save, take, taken, clear };
}
