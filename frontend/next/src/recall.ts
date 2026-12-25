/**
 * Half-remembered tickets. The page finds what has your words as you type;
 * the server also knows their endings and which tickets share the most of
 * them. It's asked once you pause, and what it adds goes underneath, so
 * nothing you're looking at moves.
 */
export interface Hit { id: string; excerpt?: string | null }
export interface Answer { hits: Hit[]; failed?: boolean }

const PAUSE = 200;
export const plainly = (q: string) => q.trim().toLowerCase().replace(/\s+/g, ' ');

export function recaller(ask: (q: string) => Promise<Hit[]>, heard: () => void, /** Letters it takes before it's worth asking. */ fewest = 3) {
    const answers = new Map<string, Answer>();
    /** Asked, and not answered yet. */
    const out = new Set<string>();
    let wanted = '', timer = 0, round = 0;
    return {
        /** What the server said, or null while it hasn't. */
        of(typed: string): Answer | null {
            const q = plainly(typed);
            if (q.length < fewest) { clearTimeout(timer); wanted = ''; return { hits: [] }; }
            const had = answers.get(q);
            if (had || wanted === q) return had ?? null;
            clearTimeout(timer); wanted = '';
            if (out.has(q)) return null;
            wanted = q;
            const mine = round;
            timer = setTimeout(async () => {
                wanted = ''; out.add(q);
                let answer: Answer;
                try { answer = { hits: await ask(q) }; } catch { answer = { hits: [], failed: true }; }
                if (mine !== round) return;
                out.delete(q); answers.set(q, answer);
                heard();
            }, PAUSE) as unknown as number;
            return null;
        },
        /** What was typed needs no asking after all. */
        rest() { clearTimeout(timer); wanted = ''; },
        /** Another search: tickets may have changed since. */
        forget() { clearTimeout(timer); answers.clear(); out.clear(); wanted = ''; round++; },
    };
}
