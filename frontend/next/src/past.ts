/** What happened to a ticket, as its history tells it. */
import type { Activity, Status } from './types.ts';
import { statusName } from './words.ts';

export interface Happened { at: string; a?: Activity; text?: string }
/** Undone a moment later, it's one thing that happened: with the first half folded away, the second says something odd. A third move is told by itself. */
export function thereAndBack<T extends Happened>(all: T[]): T[] {
    const out: T[] = [], folded = new Set<T>(), name = (s: string | null) => statusName[s as Status] ?? s;
    for (const b of all) {
        const was = out.at(-1), x = was && !folded.has(was) ? was.a : undefined, y = b.a;
        if (x && y && x.activity_type === 'status_changed' && y.activity_type === x.activity_type && x.user_id === y.user_id && x.old_value === y.new_value && x.new_value === y.old_value && Date.parse(b.at) - Date.parse(was!.at) < 10 * 60_000) {
            const one = { ...b, text: `moved it to ${name(y.old_value)} and back to ${name(y.new_value)}` };
            out[out.length - 1] = one; folded.add(one);
        } else out.push(b);
    }
    return out;
}
