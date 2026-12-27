import { expect, it } from 'vitest';
import { thereAndBack, type Happened } from './past.ts';
import type { Activity } from './types.ts';

const moved = (minute: number, from: string, to: string, by = 'ada', type = 'status_changed'): Happened => {
    const at = new Date(Date.UTC(2026, 0, 1, 9, minute)).toISOString();
    // As on the page, each has its own words before any are folded.
    return { at, text: `${from} > ${to}`, a: { id: `${minute}`, user_id: by, activity_type: type, old_value: from, new_value: to, created_at: at } as Activity };
};
const told = (...all: Happened[]) => thereAndBack(all).map((b) => b.text);

it('there and back is one line', () => expect(told(moved(0, 'todo', 'canceled'), moved(1, 'canceled', 'todo'))).toEqual(['moved it to Canceled and back to Todo']));
it('a third move is told by itself, and a fourth folds with it', () => {
    const three = [moved(0, 'todo', 'canceled'), moved(1, 'canceled', 'todo'), moved(2, 'todo', 'canceled')];
    expect(told(...three)).toEqual(['moved it to Canceled and back to Todo', 'todo > canceled']);
    expect(told(...three, moved(3, 'canceled', 'todo'))).toEqual(Array(2).fill('moved it to Canceled and back to Todo'));
});
it('not when somebody else took it back, or much later, or it went elsewhere, or it isn’t a status', () => {
    expect(told(moved(0, 'todo', 'done'), moved(1, 'done', 'todo', 'bob'))).toHaveLength(2);
    expect(told(moved(0, 'todo', 'done'), moved(10, 'done', 'todo'))).toHaveLength(2);
    expect(told(moved(0, 'todo', 'done'), moved(1, 'done', 'backlog'))).toHaveLength(2);
    expect(told(moved(0, 'low', 'high', 'ada', 'priority_changed'), moved(1, 'high', 'low', 'ada', 'priority_changed'))).toHaveLength(2);
});
it('nor with words said between', () => expect(thereAndBack([moved(0, 'todo', 'done'), { at: new Date(Date.UTC(2026, 0, 1, 9, 0, 30)).toISOString() }, moved(1, 'done', 'todo')])).toHaveLength(3));
