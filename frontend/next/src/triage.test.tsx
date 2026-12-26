// @vitest-environment jsdom
/** Triage: whatever takes a ticket off the list, the next click is about the one you were reading. */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { current, decisionOn, first, real, targets } from './commands.tsx';
import { change, undo } from './acts.ts';
import { changes, data } from './data.ts';
import { List } from './list.tsx';
import { arrive, go, leaveIssue, listKey, openIssue, place, screen, step, where } from './screen.ts';
import type { Issue } from './types.ts';

// The panel without the thread and the editors: what it says, its choices, and its properties.
vi.mock('./issue.tsx', async (real) => {
    const all = await real<typeof import('./issue.tsx')>();
    return { ...all, IssueView: ({ issue }: { issue: Issue }) => <div className="front"><h2>{issue.title}</h2><all.Properties issue={issue} /><all.Place issue={issue} /></div> };
});
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, box: HTMLElement, version = 0, clock = Date.now(), server: Map<string, Issue>, tick = 0, slow: Promise<void> | undefined;
const stamp = () => new Date(Date.UTC(2026, 0, 1) + ++tick * 1000).toISOString();
const ticket = (id: string, more: Partial<Issue> = {}) => ({ id, identifier: `ENG-${id}`, number: Number(id), title: `Ticket ${id}`, status: 'backlog', priority: 'no_priority', issue_type: 'task', assignee_id: null, creator_id: 'bob', project_id: 'p', created_at: `2026-01-01T00:00:0${9 - Number(id)}Z`, updated_at: stamp(), labels: [], label_ids: [], estimate: null, sprint_id: null, parent_id: null, completed_at: null, ...more }) as unknown as Issue;
const draw = () => act(async () => { root.render(<List version={++version} />); });
const settle = () => act(async () => { for (let n = 0; n < 8; n++) await new Promise((r) => setTimeout(r)); });
const front = () => box.querySelector('.front h2')?.textContent ?? null, says = () => box.querySelector('.decide .note')?.textContent ?? '';
const rows = () => [...box.querySelectorAll<HTMLElement>('.row.slim')].map((r) => r.dataset.id), at = () => place(listKey(where()));
const open = async (id: string) => { act(() => box.querySelector<HTMLElement>(`[data-id="${id}"]`)!.click()); await draw(); };
/** By mouse, in the panel. */
const pick = async (prop: string, id: string) => { act(() => box.querySelector<HTMLElement>(`.front [data-prop=${prop}]`)!.click()); act(() => { screen.menu!.items('').find((i) => i.id === id)!.run(); screen.menu = null; }); await draw(); };
const theirs = async (id: string, more: Partial<Issue>) => { server.set(id, { ...server.get(id)!, ...more, updated_at: stamp() }); changes.take('issue', server.get(id)!, changes.ask()); await draw(); };
const deleted = async (id: string) => { changes.lose('issue', id); await draw(); };
/** What the button does, once nothing is new under the hand. */
const accept = async () => { vi.setSystemTime(clock += 5000); act(() => box.querySelector<HTMLElement>('.decide .main')!.click()); await draw(); };
const status = (id: string) => data.issues.get(id)?.status;
const filter = async (...f: { field: string; id: string }[]) => { at().filters = f.map(({ field, id }) => ({ field, label: field, not: false, values: [{ id, label: id }] })); await draw(); };

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: clock += 60_000 }); vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
    server = new Map(['1', '2', '3', '4', '5'].map((id) => [id, ticket(id)]));
    vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
        const id = /\/issues\/([^/?]+)$/.exec(path)?.[1], i = id && server.get(id);
        if (path.includes('/batch')) return new Response('', { status: 404 });
        if (i && init.method === 'PATCH') server.set(id, { ...i, ...JSON.parse(init.body as string), updated_at: stamp() });
        if (init.method === 'POST' && /\/issues(\?|$)/.test(path)) { await slow; server.set('8', ticket('8', { ...JSON.parse(init.body as string), created_at: '2026-01-03T00:00:00Z' })); return new Response(JSON.stringify(server.get('8'))); }
        return new Response(JSON.stringify(i ? server.get(id) : []));
    });
    data.me = 'ada'; data.team = { id: 't', name: 'T' }; data.projects = [{ id: 'p', key: 'ENG', name: 'Engine', color: '' }, { id: 'q', key: 'OPS', name: 'Operations', color: '' }] as typeof data.projects; data.caught = 1;
    changes.takeAll('issue', [...server.values()], changes.ask(), () => true); changes.begin();
    screen.list = null; go('/next/ENG/triage'); Object.assign(at(), { focus: null, filters: [], under: undefined, was: undefined, hold: null, acts: undefined }); at().picked.clear(); at().stay.clear(); at().mine.clear();
    box = document.body.appendChild(document.createElement('div')); box.className = 'issue'; root = createRoot(box); await draw(); await open('2');
});
afterEach(async () => { act(() => root.unmount()); box.remove(); await settle(); go('/next'); vi.useRealTimers(); });

it('one you place by mouse stays, in the list too, and Accept is about it', async () => {
    expect([front(), rows()]).toEqual(['Ticket 2', ['1', '2', '3', '4', '5']]);
    await pick('priority', 'low'); expect([front(), rows().length]).toEqual(['Ticket 2', 5]);
    await accept(); expect([status('2'), status('3'), front()]).toEqual(['todo', 'backlog', 'Ticket 3']);
});
it('also when it doesn’t fit the filter any more', async () => {
    await filter({ field: 'priority', id: 'no_priority' }); await pick('priority', 'low'); expect(front()).toBe('Ticket 2'); expect(says()).toContain('has been placed');
    await draw(); await accept(); expect([status('2'), status('3'), front()]).toEqual(['todo', 'backlog', 'Ticket 3']);
});
it('one somebody else changes stays until you go on, and says why', async () => {
    await theirs('2', { priority: 'low' }); expect([front(), rows()]).toEqual(['Ticket 2', ['1', '3', '4', '5']]); expect(says()).toMatch(/^It has been placed, and stays here until you go on/);
    await theirs('2', { status: 'in_progress' }); expect([front(), says(), decisionOn(data.issues.get('2')!)]).toEqual(['Ticket 2', 'It’s In Progress now, and stays here until you go on.', null]);
    act(() => current.move(1)); await draw(); expect(front()).toBe('Ticket 3');
});
it('a renamed one that the filter lets go of stays too', async () => {
    await theirs('3', { title: 'Something else' }); await filter({ field: 'title', id: 'ticket' }); expect(rows()).toEqual(['1', '2', '4', '5']);
    await theirs('2', { title: 'Another thing' }); expect(front()).toBe('Another thing'); expect(says()).toContain('doesn’t fit this list');
    await accept(); expect([status('2'), status('4')]).toEqual(['todo', 'backlog']);
});
it('a deleted one says so, and no key is about the next', async () => {
    await deleted('2'); expect([front(), targets()]).toEqual([null, []]); expect(box.textContent).toContain('isn’t there any more');
    vi.setSystemTime(clock += 5000); act(() => first()); await draw(); expect(['1', '3', '4', '5'].map(status)).toEqual(Array(4).fill('backlog'));
    act(() => current.move(1)); await draw(); expect(front()).toBe('Ticket 3');
});
it('one you deal with from the panel goes, though somebody placed it before', async () => {
    await theirs('2', { priority: 'low' }); await pick('status', 'todo'); expect(front()).toBe('Ticket 3');
});
it('isn’t still held once it has been back', async () => {
    await theirs('2', { priority: 'low' }); await theirs('2', { priority: 'no_priority' }); await open('4'); await open('2'); await pick('status', 'todo'); expect(front()).toBe('Ticket 3');
});
it('another filter looks for something else', async () => {
    await theirs('2', { priority: 'low' }); await filter({ field: 'title', id: '4' }); expect(front()).toBe('Ticket 4');
});
it('goes on to the one under it, whatever joined above', async () => {
    await theirs('2', { priority: 'low' }); server.set('9', ticket('9', { created_at: '2026-01-02T00:00:00Z' })); changes.take('issue', server.get('9')!, changes.ask()); await draw();
    expect([front(), rows()[0]]).toEqual(['Ticket 2', '9']); act(() => current.move(1)); await draw(); expect(front()).toBe('Ticket 3');
    await open('4'); await theirs('4', { priority: 'low' }); act(() => current.move(-1)); await draw(); expect(front()).toBe('Ticket 3');
});
it('stays though you did something else at that moment, or do now', async () => {
    act(() => { change(['4'], { priority: 'low' }, 'set to Low'); }); await deleted('2'); expect(box.textContent).toContain('isn’t there any more');
    await open('3'); await theirs('3', { status: 'in_progress' }); await pick('priority', 'low'); expect(front()).toBe('Ticket 3');
});
it('lets yesterday’s copy make room for today’s, but keeps what you’re at', async () => {
    data.caught = 0; await theirs('2', { priority: 'low' }); expect(front()).toBe('Ticket 3');
    await filter({ field: 'priority', id: 'no_priority' }); await pick('priority', 'low'); await draw(); expect(front()).toBe('Ticket 3');
});
it('a look at its own page isn’t leaving, whoever places it there', async () => {
    const look = () => openIssue(at().focus!, { ids: current.ids, title: current.title });
    look(); await settle(); await theirs('2', { priority: 'low' }); leaveIssue(); await draw(); expect([front(), rows()]).toEqual(['Ticket 2', ['1', '3', '4', '5']]);
    await accept(); expect([status('2'), status('3'), front()]).toEqual(['todo', 'backlog', 'Ticket 3']);
    look(); step(1); expect(where().key).toBe('ENG-4'); change(['4'], { priority: 'low' }, 'set to Low'); leaveIssue(); await draw(); expect(front()).toBe('Ticket 4');
    act(() => current.move(1)); await draw(); expect(front()).toBe('Ticket 5');
    look(); change(['5'], { status: 'todo' }, 'accepted'); leaveIssue(); await draw(); expect([front(), rows()]).toEqual(['Ticket 3', ['1', '3']]);
});
it('goes on from the one you came back from, not the one you opened', async () => {
    await open('1'); openIssue('1', { ids: current.ids, title: current.title }); step(1); step(1); await theirs('3', { priority: 'low' }); leaveIssue(); await draw(); expect(front()).toBe('Ticket 3');
    act(() => current.move(1)); await draw(); expect(front()).toBe('Ticket 4');
});
it('putting it back in the backlog isn’t dealing with it', async () => {
    await filter({ field: 'priority', id: 'no_priority' }); await theirs('2', { status: 'in_progress', priority: 'low' }); await pick('status', 'backlog'); expect(front()).toBe('Ticket 2');
});
it('nor with the browser’s Back', async () => {
    openIssue('2', { ids: current.ids, title: current.title }); await theirs('2', { priority: 'low' }); history.back(); await settle(); arrive(true); await draw(); expect([where().view, front()]).toEqual(['triage', 'Ticket 2']);
});
it('goes on after those you dealt with together', async () => {
    at().picked = new Set(['1', '2']); await draw(); act(() => { real(['1', '2']).apply({ status: 'todo' }, 'moved to Todo'); }); await draw(); expect(front()).toBe('Ticket 2');
    at().picked = new Set(); await draw(); expect(front()).toBe('Ticket 3');
});
it('lets go of the last one when you go on', async () => {
    await filter({ field: 'title', id: '2' }); await theirs('2', { priority: 'low' }); expect([front(), rows()]).toEqual(['Ticket 2', []]); act(() => current.move(1)); await draw(); expect(front()).toBeNull();
});
it('names what went, though nobody said it was deleted', async () => { await deleted('2'); expect(box.textContent).toContain('ENG-2 isn’t there any more'); });
it('keeps the row of one just written when it gets its number', async () => {
    let id = '', answer = () => {}; slow = new Promise((r) => { answer = r; }); act(() => { id = changes.act('“New one” created', [{ kind: 'issue', make: { title: 'New one', project_id: 'p' } }])!.changes[0].ref; }); await draw(); await open(id); expect(front()).toBe('New one'); changes.hurry(); await settle(); await pick('priority', 'low'); expect(at().focus).toBe(id);
    answer(); slow = undefined; await settle(); await draw(); changes.hurry(); await settle(); await draw(); expect([at().focus, data.issues.get('8')?.priority, [...at().stay]]).toEqual(['8', 'low', ['8']]); expect([front(), rows().includes('8')]).toEqual(['New one', true]);
});
it('starts afresh when you come back, from another project’s too', async () => {
    await pick('priority', 'low'); go('/next/OPS/triage'); await draw(); go('/next/ENG/triage'); await draw(); expect([front(), rows()]).toEqual(['Ticket 3', ['1', '3', '4', '5']]);
});
it('keeps it when you take your change back', async () => {
    await pick('priority', 'low'); act(() => undo()); await draw(); expect(front()).toBe('Ticket 2'); await theirs('2', { assignee_id: 'bob' }); expect(front()).toBe('Ticket 2');
});
it('goes on by itself only after what you did', async () => {
    act(() => { change(['2'], { status: 'canceled' }, 'canceled'); }); await draw(); expect(front()).toBe('Ticket 3'); await theirs('3', { status: 'todo' }); expect(front()).toBe('Ticket 3');
});
