/**
 * Half-remembered tickets. The page finds what has your words as you type;
 * the server also knows their endings and which tickets share the most of
 * them. It's asked once you pause, and what it adds goes underneath, so
 * nothing you're looking at moves.
 */
export interface Hit { id: string; excerpt?: string | null }
export interface Answer { hits: Hit[]; failed?: boolean }

const PAUSE = 200, FEWEST = 3;
export const plainly = (q: string) => q.trim().toLowerCase().replace(/\s+/g, ' ');

export function recaller(ask: (q: string) => Promise<Hit[]>, heard: () => void) {
    const answers = new Map<string, Answer>();
    let wanted = '', timer = 0, round = 0;
    return {
        /** What the server said, or null while it hasn't. */
        of(typed: string): Answer | null {
            const q = plainly(typed);
            if (q.length < FEWEST) { clearTimeout(timer); wanted = ''; return { hits: [] }; }
            const had = answers.get(q);
            if (had || wanted === q) return had ?? null;
            clearTimeout(timer);
            wanted = q;
            const mine = round;
            timer = setTimeout(async () => {
                const answer = await ask(q).then((hits) => ({ hits }), () => ({ hits: [], failed: true }));
                if (mine !== round) return;
                answers.set(q, answer);
                if (wanted === q) wanted = '';
                heard();
            }, PAUSE) as unknown as number;
            return null;
        },
        /** Another search: tickets may have changed since. */
        forget() { clearTimeout(timer); answers.clear(); wanted = ''; round++; },
    };
}
