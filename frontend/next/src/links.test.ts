// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { data, changes } from './data.ts';
import { follow, inside } from './links.ts';
import { cameFrom, go, home, leavePaper, openIssue, openPaper, screen } from './screen.ts';
import type { Issue } from './types.ts';

const [A, B] = ['11111111-2222-3333-4444-555555555555', '66666666-2222-3333-4444-555555555555'], doc = (id: string) => `/next/document/${id}`;
beforeEach(() => {
    changes.take('issue', { id: 'i1', identifier: 'ENG-1', project_id: 'p', title: 'One' } as Issue);
    changes.take('issue', { id: 'i2', identifier: 'ENG-2', project_id: 'p', title: 'Two' } as Issue);
    data.projects = [{ id: 'p', key: 'ENG', name: 'Engine', color: '' }];
    screen.list = null; screen.path = ''; go('/next/ENG/active');
});

it('knows its own pages, whichever app the link is from', () => {
    for (const url of [`/document/${A}`, `/document/${A}/`, `/document/${A}#part`, doc(A), `${location.origin}/document/${A}`]) expect(inside(url)?.path, url).toBe(doc(A));
    for (const url of ['/issue/ENG-1', '/next/issue/ENG-1', `${location.origin}/issue/ENG-1`]) expect(inside(url)?.path, url).toBe('/next/issue/ENG-1');
});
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
