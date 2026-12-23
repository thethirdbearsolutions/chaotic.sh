/** What is on the screen: where you are, what is open over it, and what each list remembers. */
import { changed, changes, data, isNew, issueOf } from './data.ts';
import type { Issue, Patch } from './types.ts';

export type Grouping = 'status' | 'priority' | 'assignee' | 'epic' | 'none';
export type Ordering = 'priority' | 'created' | 'updated';
export interface Filter { field: string; label: string; not: boolean; values: { id: string; label: string }[] }
/** Everything a list needs to be exactly as you left it. */
export interface Place { focus: string | null; at: number; picked: Set<string>; from: string | null; scroll: number; shut: Set<string>; filters: Filter[]; group?: Grouping; order?: Ordering; stay: Set<string>; ids: string[] }

export interface Item {
    id: string; label: string; icon?: React.ReactNode; note?: string; keys?: string; section?: string; checked?: boolean | 'some'; words?: string;
    run: () => MenuSpec | void;
}
export interface MenuSpec {
    hint: string; items: (q: string) => Item[]; about?: string; at?: DOMRect | null; many?: boolean; wide?: boolean; numbers?: number; back?: MenuSpec; ranked?: boolean;
}
export interface Subject { issues: Issue[]; apply: (patch: Patch | ((i: Issue) => Patch), label: string) => void }
export interface Prompt { title: string; hint: string; action: string; need: boolean; done: (text: string) => void }

export const screen = {
    path: '', /** Goes up when a reply is put back to be edited. */ redraw: 0, menu: null as MenuSpec | null, draft: null as (Issue & { more?: boolean }) | null, prompt: null as Prompt | null,
    peek: false, help: false, side: localStorage.getItem('chaotic_next_side') !== 'shut', details: true, project: '',
    /** The list you are stepping through when an issue is open. */
    list: null as { path: string; ids: string[]; title: string } | null,
};
const places = new Map<string, Place>();
export function place(key: string): Place {
    let p = places.get(key);
    if (!p) places.set(key, p = { focus: null, at: 0, picked: new Set(), from: null, scroll: 0, shut: new Set(['done', 'canceled']), filters: [], stay: new Set(), ids: [] });
    // What was made a moment ago has its real name by now.
    if (p.focus) p.focus = changes.real(p.focus);
    if ([...p.picked].some(isNew)) p.picked = new Set([...p.picked].map(changes.real));
    return p;
}

export interface Where { view: 'inbox' | 'mine' | 'triage' | 'active' | 'backlog' | 'all' | 'sprint' | 'epic' | 'issue'; project?: string; key?: string }
export function where(path = screen.path): Where {
    const [a, b, c] = path.replace(/^\/next\/?/, '').split('/').map(decodeURIComponent);
    if (a === 'issue' && b) return { view: 'issue', key: b };
    if (a === 'mine') return { view: 'mine' };
    if (a === 'inbox' || !a) return { view: 'inbox', key: b };
    return { view: (b as Where['view']) || 'active', project: a, key: c };
}
export function go(path: string, replace = false) {
    if (path === screen.path) return;
    history[replace ? 'replaceState' : 'pushState']({ depth: (history.state?.depth ?? 0) + (replace ? 0 : 1) }, '', path);
    arrive();
}
export function arrive() {
    const before = where(screen.path);
    screen.path = location.pathname.replace(/\/$/, '') || '/next';
    screen.menu = null; screen.peek = false; screen.help = false;
    const w = where();
    if (w.view === 'triage' && before.view !== 'triage') place(listKey(w)).stay.clear();
    if (w.project) screen.project = w.project;
    if (w.view === 'issue') { const i = issueOf(w.key!); if (i) screen.project = data.projects.find((p) => p.id === i.project_id)?.key ?? screen.project; }
    changed();
}
export const listKey = (w: Where) => `${w.view}/${w.project ?? ''}${w.view === 'epic' ? `/${w.key}` : ''}`;
export const project = () => data.projects.find((p) => p.key === screen.project) ?? data.projects[0];

export function openIssue(id: string, from?: { ids: string[]; title: string }) {
    const i = data.issues.get(id);
    if (!i) return;
    if (from) screen.list = { path: screen.path, ...from };
    go(pathOf(i));
}
export const pathOf = (i: Issue) => `/next/issue/${isNew(i.id) ? i.id : i.identifier}`;
/** Back to the list this issue was opened from, focused on the one you were reading. */
export function leaveIssue() {
    if (screen.list) {
        const now = issueOf(where().key ?? '');
        const p = place(listKey(where(screen.list.path)));
        if (now && screen.list.ids.includes(now.id)) p.focus = now.id;
        go(screen.list.path);
    } else go(`/next/${project()?.key}/active`);
}
export function step(d: number) {
    const now = issueOf(where().key ?? '');
    if (!now || !screen.list) return;
    const ids = screen.list.ids.map(changes.real), next = data.issues.get(ids[ids.indexOf(now.id) + d]);
    if (next) go(pathOf(next), true);
}
export const show = (m: MenuSpec | null) => { screen.menu = m; changed(); };
