/**
 * Asking again soon, once for however often it's said. While it goes on being
 * said, it's asked now and then all the same.
 */
/** However much is being said, nothing waits longer than this, or than it asked to. */
const MOST = 3000;
interface Waiting { timer: number; since: number }
const waiting = new Map<string, Waiting>();

/** `again`: whether to ask once more after this error. Asked until it's answered, for nothing else would say that what's shown is old. */
export function later(key: string, run: () => Promise<unknown>, ms: number, done: () => void, again: (e: unknown) => boolean) {
    const was = waiting.get(key);
    clearTimeout(was?.timer);
    const since = Math.min(was?.since ?? Infinity, Date.now());
    wait(key, since, Math.max(0, Math.min(ms, since + Math.max(ms, MOST) - Date.now())), async function ask(pause: number) {
        try { await run(); } catch (e) {
            // Said again meanwhile: that asks as well.
            if (again(e) && !waiting.has(key)) wait(key, Date.now() + pause, pause, () => ask(Math.min(30_000, pause * 2)));
            return;
        }
        done();
    });
}
function wait(key: string, since: number, ms: number, ask: (pause: number) => Promise<void>) {
    waiting.set(key, { since, timer: setTimeout(() => { waiting.delete(key); void ask(1000); }, ms) as unknown as number });
}
/** Each of these is heard, whatever becomes of the ones before it. */
export function each<T>(all: T[], hear: (x: T) => void) {
    for (const x of all) try { hear(x); } catch (e) { console.error(e); }
}
