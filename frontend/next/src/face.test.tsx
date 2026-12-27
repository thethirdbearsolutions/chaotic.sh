// @vitest-environment jsdom
import { act, memo } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
vi.stubGlobal('indexedDB', { open: () => ({}) });
vi.stubGlobal('fetch', () => new Promise(() => {}));
const { changes, data } = await import('./data.ts');
const { useData } = await import('./redraw.ts');
const { Face } = await import('./ui.tsx');

const finch = { id: 'finch', name: 'Finch', is_agent: true, owner_name: 'Ada', kind: 'assistant' };
const issue = (x = {}) => ({ id: 'a', project_id: 'p', identifier: 'ENG-1', number: 1, title: 'One', description: null, status: 'todo', priority: 'high', issue_type: 'task', estimate: null, assignee_id: 'finch', assignee: finch, creator_id: null, creator_name: null, sprint_id: null, parent_id: null, labels: [], created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z', completed_at: null, ...x });
const put = (x = {}) => act(async () => changes.take('issue', issue(x) as never));
let box: HTMLElement;
async function draw(what: () => React.ReactNode) {
    const Watching = () => (useData(), what());
    await act(async () => createRoot(box).render(<Watching />));
}
const face = () => { const f = box.querySelector<HTMLElement>('.face'); return f && [f.textContent, f.dataset.agent, f.title]; };

beforeEach(() => { document.body.innerHTML = ''; box = document.body.appendChild(document.createElement('div')); data.team = { id: `t${Math.random()}`, name: 'T' }; });

it('draws an agent who isn’t on the roster as one, by name', async () => {
    await put();
    await draw(() => <Face id="finch" />);
    expect(face()).toEqual(['F', 'true', 'Finch (agent of Ada)']);
});
it('still does after the ticket was taken off them and given back', async () => {
    await put();
    await draw(() => <Face id={data.issues.get('a')!.assignee_id} />);
    await put({ assignee_id: null, assignee: null, updated_at: '2026-01-02T00:00:00Z' });
    expect(face()).toBeNull();
    // An undo puts back the id alone.
    await put({ assignee: null, updated_at: '2026-01-03T00:00:00Z' });
    expect(face()).toEqual(['F', 'true', 'Finch (agent of Ada)']);
});
it('forgets them in another team', async () => {
    await put({ updated_at: '2026-01-03T12:00:00Z' });
    expect(data.known.has('finch')).toBe(true);
    await put({ assignee_id: null, assignee: null, updated_at: '2026-01-03T13:00:00Z' });
    expect(data.known.has('finch')).toBe(true);
    data.team = { id: 'another', name: 'Another' };
    await put({ assignee_id: null, assignee: null, title: 'Two', updated_at: '2026-01-03T14:00:00Z' });
    expect(data.known.has('finch')).toBe(false);
});
it('draws them again in a row that stays as it was', async () => {
    const Still = memo(() => <Face id="kestrel" />);
    await put({ assignee_id: 'kestrel', assignee: null, updated_at: '2026-01-03T15:00:00Z' });
    await draw(() => <Still />);
    expect(face()).toEqual(['?', undefined, 'Someone']);
    await put({ assignee_id: 'kestrel', assignee: { ...finch, id: 'kestrel', name: 'Kestrel' }, updated_at: '2026-01-03T16:00:00Z' });
    expect(face()).toEqual(['K', 'true', 'Kestrel (agent of Ada)']);
});
it('draws them again once it’s known who they are', async () => {
    await put({ assignee_id: 'robin', assignee: null, updated_at: '2026-01-04T00:00:00Z' });
    await draw(() => <Face id="robin" />);
    expect(face()).toEqual(['?', undefined, 'Someone']);
    await put({ assignee_id: 'robin', assignee: { ...finch, id: 'robin', name: 'Robin' }, updated_at: '2026-01-05T00:00:00Z' });
    expect(face()).toEqual(['R', 'true', 'Robin (agent of Ada)']);
});

it('draws whoever asks for your approval, though nothing else mentions them', async () => {
    const asks = { id: 'a/r', issue_id: 'a', ritual_id: 'r', ritual_name: 'review', ritual_prompt: '', trigger: 'ticket_close', approval_mode: 'review', requested_by: 'heron', requested_by_name: 'Heron', requester: { ...finch, id: 'heron', name: 'Heron' }, requested_at: '2026-01-01T00:00:00Z', attestation_note: null, rejected_at: null, verdict: null, note: null };
    await draw(() => <Face id="heron" />);
    await act(async () => changes.takeAll('decision', [asks] as never, changes.ask(), () => true));
    expect(face()).toEqual(['H', 'true', 'Heron (agent of Ada)']);
});
