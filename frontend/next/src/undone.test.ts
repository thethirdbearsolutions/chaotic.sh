// @vitest-environment jsdom
/** What you said is in its box again when you undo it (CHT-2785). */
import { beforeEach, expect, it, vi } from 'vitest';

vi.stubGlobal('fetch', () => new Promise(() => {}));
const { answerOn, redo, undo } = await import('./acts.ts');
const { changes } = await import('./data.ts');
const { openDrafts, reply } = await import('./writing.ts');
await import('./news.ts');

beforeEach(() => {
    localStorage.clear(); openDrafts('ada', { full() {} });
    changes.take('issue', { id: 'i1', identifier: 'ENG-1', project_id: 'p', title: 'One', status: 'todo', assignee_id: 'ada', updated_at: '2026-01-01T00:00:00Z' } as never);
});
it('an answer comes back with the question, and goes when it’s given after all', () => {
    answerOn('i1', 'Seven.', null, []);
    undo(); expect(reply.get('i1')).toBe('Seven.');
    redo(); expect(reply.get('i1')).toBe('');
});
it('ahead of what you’ve begun since, which stays', () => {
    answerOn('i1', 'Seven.', null, []); reply.set('i1', 'And another');
    undo(); expect(reply.get('i1')).toBe('Seven.\n\nAnd another');
    redo(); expect(reply.get('i1')).toBe('And another');
});
