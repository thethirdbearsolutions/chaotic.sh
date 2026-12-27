// @vitest-environment jsdom
/** When the server has done something, more may be different: what's asked again then, though nobody pushes it. */
import { beforeEach, expect, it, vi } from 'vitest';
import { closeSprint, decide, relate, undo } from './acts.ts';
import { changes, data } from './data.ts';
import './visit.ts';
import type { Issue, Sprint } from './types.ts';

let asked: string[] = [];
const wait = (ms = 400) => new Promise((r) => setTimeout(r, ms));
const ticket = (id: string) => ({ id, identifier: id.toUpperCase(), title: id, status: 'todo', project_id: 'p', updated_at: '2026-01-01T00:00:00Z', labels: [] }) as unknown as Issue;
const gets = () => asked.filter((a) => a.startsWith('GET')).map((a) => a.replace(/\?.*/, '').replace('GET /api', ''));
beforeEach(async () => {
    vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
        const method = init.method ?? 'GET'; asked.push(`${method} ${path}`);
        if (method === 'DELETE') return new Response(null, { status: 204 });
        if (method === 'POST' && path.includes('/relations')) return new Response(JSON.stringify({ id: 'r2', issue_id: 'a', related_issue_id: 'b', relation_type: JSON.parse(init.body as string).relation_type, direction: 'outgoing' }));
        if (path.endsWith('/relations')) return new Response(JSON.stringify([{ id: 'r1', issue_id: 'a', related_issue_id: 'b', relation_type: 'relates_to', direction: 'outgoing' }]));
        return new Response(JSON.stringify(/\/issues\/a(\?|$)/.test(path) ? ticket('a') : method === 'POST' ? { id: 's', name: 'S', project_id: 'p', status: 'completed' } : []));
    });
    data.team = { id: 't', name: 'T' }; data.projects = [{ id: 'p', key: 'ENG', name: 'P' }] as typeof data.projects;
    for (const id of ['a', 'b']) changes.take('issue', ticket(id), changes.ask());
    changes.begin(); await wait(20); asked = [];
});

it('asks for the sprints and tickets after closing a sprint', async () => {
    changes.take('sprint', { id: 's', name: 'S', project_id: 'p', status: 'active' } as Sprint, changes.ask());
    closeSprint(data.sprints[0]); changes.hurry(); await wait();
    expect(gets()).toEqual(expect.arrayContaining(['/projects/p/sprints', '/issues']));
});
it('asks for the ticket, its thread and what waits after a decision', async () => {
    changes.take('decision', { id: 'a/r', issue_id: 'a', ritual_id: 'r', verdict: null }, changes.ask());
    decide('a', data.waiting.get('a')![0], true, ''); changes.hurry(); await wait();
    expect(gets()).toEqual(expect.arrayContaining(['/issues/a', '/issues/a/comments', '/inbox', '/rituals/pending-approvals']));
});
it('asks what waits after an answer to a ritual', async () => {
    changes.act('answer', [{ kind: 'answer', make: { issue_id: 'a', ritual_id: 'r', mode: 'gate', note: 'Done' } }]); changes.hurry(); await wait();
    expect(gets()).toContain('/inbox');
});
it('asks for a ticket’s links after undoing one that was made of a plain one', async () => {
    relate(['a'], 'blocks', 'b'); await wait(50); undo(); await wait(50); asked = []; await wait();
    expect(gets()).toEqual(['/issues/a/relations']);
});
