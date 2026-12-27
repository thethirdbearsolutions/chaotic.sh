// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { data, changes } from './data.ts';
import { follow, inside } from './links.ts';
import { targets } from './commands.tsx';
import { arrive, cameFrom, go, home, leaveIssue, leavePaper, openAgent, openCrew, openIssue, openPaper, screen } from './screen.ts';
import type { Issue } from './types.ts';

const [A, B] = ['11111111-2222-3333-4444-555555555555', '66666666-2222-3333-4444-555555555555'], doc = (id: string) => `/next/document/${id}`;
beforeEach(() => {
    changes.take('issue', { id: 'i1', identifier: 'ENG-1', project_id: 'p', title: 'One' } as Issue);
    changes.take('issue', { id: 'i2', identifier: 'ENG-2', project_id: 'p', title: 'Two' } as Issue);
    data.projects = [{ id: 'p', key: 'ENG', name: 'Engine', color: '' }];
    screen.list = null; screen.path = ''; go('/next/ENG/active');
});

it('knows its own pages, whichever app the link is from', () => {
    for (const url of [`/document/${A}`, `/document/${A}/`, doc(A), `${location.origin}/document/${A}`]) expect(inside(url)?.path, url).toBe(doc(A));
    for (const url of ['/issue/ENG-1', '/next/issue/ENG-1', `${location.origin}/issue/ENG-1`]) expect(inside(url)?.path, url).toBe('/next/issue/ENG-1');
});
it('keeps the part of a document a link names', () => expect(inside(`/document/${A}#part`)?.path).toBe(`${doc(A)}#part`));
it('and nothing else', () => {
    for (const url of [null, '', '#part', `https://elsewhere.example/document/${A}`, `//elsewhere.example/document/${A}`, '/issue/ENG-404', `/api/documents/${A}`, `/document/${A}/more`, '/document/', `javascript:/document/${A}`, 'http://[']) expect(inside(url), String(url)).toBeNull();
});
it('opens it here, or in a new tab when that’s asked for', () => {
    const a = document.createElement('a'), e = (metaKey: boolean) => ({ metaKey, ctrlKey: false, preventDefault: vi.fn() }), tab = vi.spyOn(window, 'open').mockReturnValue(null);
    a.setAttribute('href', `/document/${A}`);
    const [plain, meta] = [e(false), e(true)];
    expect([follow(a, meta), tab.mock.calls[0][0], screen.path]).toEqual([true, doc(A), '/next/ENG/active']);
    expect([follow(a, plain), screen.path, tab.mock.calls.length, plain.preventDefault.mock.calls.length]).toEqual([true, doc(A), 1, 1]);
    a.setAttribute('href', 'https://elsewhere.example/'); expect(follow(a, plain)).toBe(false);
});
it('leads out the way you came in, however far in you went', () => {
    openIssue('i1', { ids: ['i1', 'i2'], title: 'Active' });
    openPaper(A); openIssue('i2'); openPaper(B);
    expect(home().view).toBe('active');
    leavePaper(); expect([screen.path, screen.list?.path]).toEqual(['/next/issue/ENG-2', doc(A)]);
    go(screen.list!.path); leavePaper();
    expect([screen.path, screen.list]).toEqual(['/next/issue/ENG-1', { path: '/next/ENG/active', ids: ['i1', 'i2'], title: 'Active' }]);
});
it('doesn’t lead round in a circle', () => {
    openPaper(A); openPaper(B); openPaper(A);
    expect(cameFrom().path).toBe('/next/ENG/active');
    openIssue('i1'); openPaper(A); leavePaper(); expect(screen.path).toBe('/next/ENG/active');
});
it('has no ticket in front of it on a document, also after you’ve been to one from there', () => {
    openIssue('i1', { ids: ['i1'], title: 'Active' }); expect(targets()).toEqual(['i1']);
    openPaper(A); expect(targets()).toEqual([]);
    openIssue('i2'); leaveIssue(); expect([screen.path, targets()]).toEqual([doc(A), []]);
});
it('knows the way out after a reload, however you came back to the document', () => {
    openIssue('i1', { ids: ['i1'], title: 'Active' }); openPaper(A); openIssue('i2'); leaveIssue();
    expect(history.state.origin).toBe('/next/issue/ENG-1');
});
it('goes back and forward through the browser with the list each ticket was opened from', async () => {
    const turn = async (n: number) => { const heard = new Promise((done) => addEventListener('popstate', done, { once: true })); history.go(n); await heard; arrive(true); };
    openIssue('i1', { ids: ['i1', 'i2'], title: 'Active' }); openPaper(A); openIssue('i2');
    await turn(-1); await turn(-1); expect([screen.path, screen.list?.title]).toEqual(['/next/issue/ENG-1', 'Active']);
    await turn(1); await turn(1); expect([screen.path, screen.list?.path]).toEqual(['/next/issue/ENG-2', doc(A)]);
});

it('an agent’s page opened by its address has a way out, however often you’ve been to a ticket and back', () => {
    const agent = '/next/agent/w1';
    screen.list = null; screen.path = ''; history.replaceState(null, '', agent); arrive();
    openIssue('i1'); openAgent('w1'); expect([screen.path, targets()]).toEqual([agent, []]);
    leavePaper(); expect(screen.path).toBe('/next');
});
it('leads out of a chain of tickets, documents and agents', () => {
    openIssue('i1', { ids: ['i1'], title: 'Active' }); openAgent('w2'); openIssue('i2'); openPaper(A); openAgent('w2');
    leavePaper(); expect(screen.path).toBe('/next/issue/ENG-1');
    leaveIssue(); expect(screen.path).toBe('/next/ENG/active');
});
it('a crew’s page leads back too, whatever you opened from it', () => {
    openIssue('i1', { ids: ['i1'], title: 'Active' }); openCrew('watch'); openAgent('w1'); openCrew('watch');
    leavePaper(); expect(screen.path).toBe('/next/issue/ENG-1');
});
