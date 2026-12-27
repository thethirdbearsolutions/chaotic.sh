/** What is on the screen: where you are, what is open over it, and what each list remembers. */
import { changes, data, isNew, issueOf } from './data.ts';
import { changed } from './redraw.ts';
import { toast } from './toasts.ts';
import type { Line } from './desk.ts';
import type { Issue, Patch } from './types.ts';

export type Grouping = 'status' | 'priority' | 'assignee' | 'epic' | 'none';
export type Ordering = 'match' | 'priority' | 'created' | 'updated';
/** Where you searched from, and the list you had there. */
export interface Origin { path: string; list: { path: string; ids: string[]; title: string } | null }
export interface Filter { field: string; label: string; not: boolean; values: { id: string; label: string }[] }
/** Everything a list needs to be exactly as you left it. */
export interface Place { focus: string | null; at: number; picked: Set<string>; from: string | null; scroll: number; shut: Set<string>; filters: Filter[]; group?: Grouping; order?: Ordering; stay: Set<string>; /** Triage: those you've changed since you came, and how you left them. */ mine: Map<string, Set<string>>; /** The selection as you made it, and what a filter has left of it. */ whole?: [all: Set<string>, left: Set<string>]; /** Search: the order it found them in, which stays while you work on them. */ ids: string[]; /** Search: it holds what the server found as well, or what you opened, which nothing joins. */ /** The server couldn't be asked. */ unheard?: boolean; asked?: boolean; /** Search: where Escape goes. */ origin?: Origin; /** The filters the selection was made under. */ under?: Filter[]; /** The ticket you've been writing on: it stays open though it has left the list, until you go on. */ hold?: string | null; /** The desk: the line you're on as it last was. */ last?: Line | null; /** The desk and triage: how much you had done by then. */ acts?: number; /** The list when what you're on was last in it, and how that was then. */ was?: { ids: string[]; at: number; id: string | null; name?: string; status?: Issue['status']; /** By you, and it's only still here because it's selected. */ dealt?: boolean } }

export interface Item {
    id: string; label: string; icon?: React.ReactNode; note?: string; /** Under the label: the line that matched. */ why?: string; keys?: string; section?: string; checked?: boolean | 'some'; words?: string;
    run: () => MenuSpec | void;
}
export interface MenuSpec {
    hint: string; items: (q: string) => Item[]; about?: string; at?: DOMRect | null; many?: boolean; /** Opens with no line chosen. */ unsure?: boolean; wide?: boolean; numbers?: number; back?: MenuSpec; ranked?: boolean; /** What to say when nothing matches. */ none?: (q: string) => string | undefined;
    /** What it found is a list too: Shift+Enter opens it, and Shift+Down with the item you're on and the next one selected. `count`: how many there are. */
    list?: { count: (q: string) => number; open: (q: string, from?: string) => void };
}
export interface Subject { issues: Issue[]; apply: (patch: Patch | ((i: Issue) => Patch), label: string) => void }
export interface Prompt { /** Where its words are kept, until they're sent. */ slot: string; issue: string; /** Closed without an answer. */ left?: (text: string) => void; /** Why there's nothing to ask any more. */ over?: () => string | null; title: string; hint: string; action: string; need: boolean; done: (text: string) => void }

export const screen = {
    path: '', /** Goes up when a reply is put back to be edited. */ redraw: 0, menu: null as MenuSpec | null, draft: null as (Issue & { slot: string }) | null, prompt: null as Prompt | null,
    peek: false, help: false, side: localStorage.getItem('chaotic_next_side') !== 'shut', details: true, project: '',
    /** The list you are stepping through when an issue is open. */
    list: null as { path: string; ids: string[]; title: string } | null,
};
/** What placing a ticket is about. */
export const how = (i: Issue) => JSON.stringify([i.status, i.priority, i.assignee_id]);
/** It's as you left it, now or before an undo. Somebody else may have put it back that way: no harm, it's what you wanted. */
export const isMine = (p: Place, i: Issue) => !!p.mine.get(i.id)?.has(how(i));
const places = new Map<string, Place>();
export function place(key: string): Place {
    let p = places.get(key);
    if (!p) places.set(key, p = { focus: null, at: 0, picked: new Set(), from: null, scroll: 0, shut: new Set(['done', 'canceled']), filters: [], stay: new Set(), mine: new Map(), ids: [] });
    // What was made a moment ago has its real name by now.
    if (p.focus) p.focus = changes.real(p.focus);
    if ([...p.picked].some(isNew)) p.picked = new Set([...p.picked].map(changes.real));
    if ([...p.stay].some(isNew)) p.stay = new Set([...p.stay].map(changes.real));
    if ([...p.mine.keys()].some(isNew)) p.mine = new Map([...p.mine].map(([id, v]) => [changes.real(id), v]));
    if (p.was?.id) p.was.id = changes.real(p.was.id);
    return p;
}

export interface Where { view: 'desk' | 'mine' | 'triage' | 'active' | 'backlog' | 'all' | 'sprint' | 'epic' | 'search' | 'issue' | 'document' | 'agent' | 'crew'; project?: string; key?: string }
export function where(path = screen.path): Where {
    // An address somebody typed may have a % in it that means nothing.
    const [a, b, c] = path.replace(/^\/next\/?/, '').split('/').map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
    if (a === 'issue' && b) return { view: 'issue', key: b };
    if (a === 'document' && b) return { view: 'document', key: b };
    if (a === 'agent' && b) return { view: 'agent', key: b };
    if (a === 'crew' && b) return { view: 'crew', key: b.toLowerCase() };
    if (a === 'search' && b) return { view: 'search', key: b };
    if (a === 'mine') return { view: 'mine' };
    if (!a || a === 'inbox' || a === 'search') return { view: 'desk' };
    return { view: (b as Where['view']) || 'active', project: a, key: c };
}
/** A document, an agent or a crew: a page about something that isn't a ticket, which leads back to where you opened it. */
export const isPage = (w: Where) => w.view === 'document' || w.view === 'agent' || w.view === 'crew';
/** The list each page in the browser's history was opened from, for its Back and Forward. */
const lists = new Map<number, Origin['list']>();
const depth = (): number => history.state?.depth ?? 0;
/** `back`: to where you were, and as far down the page. */
export function go(path: string, replace = false, back = false) {
    if (path.split('#')[0] === screen.path) return;
    history[replace ? 'replaceState' : 'pushState']({ depth: depth() + (replace ? 0 : 1) }, '', path);
    lists.set(depth(), screen.list);
    arrive(back);
}
/** How far down each page you were, and on what. */
const spots = new Map<string, { what: string | null; top: number }>();
let landing: { what: string | null; top: number } | undefined;
const called = (el?: Element | null) => el?.getAttribute('data-id') ?? el?.getAttribute('aria-label') ?? null;
/** A page about one thing starts at its top, or where you left it if you've come back to it. Answers which. */
export function land(el: HTMLElement) {
    const l = landing, what = called(el.closest('.issue'));
    landing = undefined;
    el.scrollTop = 0;
    if (!l?.top || l.what !== what) return false;
    // Its pictures, or what was said on it, may still be coming. Wait for them, unless you've gone on yourself.
    const until = Date.now() + 2000, there = () => { el.scrollTop = l.top; return el.scrollTop >= l.top - 1; };
    if (there()) return true;
    const stop = () => { clearInterval(t); for (const is of MOVES) removeEventListener(is, stop, true); }, t = setInterval(() => { if (!el.isConnected || there() || Date.now() > until) stop(); }, 50);
    for (const is of MOVES) addEventListener(is, stop, true);
    return true;
}
const MOVES = ['wheel', 'keydown', 'pointerdown', 'touchstart'];
export function arrive(back = false) {
    const before = where(screen.path);
    const was = screen.path, from = screen.list;
    screen.path = location.pathname.replace(/\/$/, '') || '/next';
    // The page is also here when its data has loaded, and what you opened meanwhile stays open.
    if (was !== screen.path) {
        const here = document.querySelector('.issue'), scroll = here?.querySelector('.scroll');
        if (scroll) spots.set(was, { what: called(here), top: scroll.scrollTop }); else spots.delete(was);
        landing = back ? spots.get(screen.path) : undefined;
        if (back) screen.list = lists.get(depth()) ?? null;
    }
    if (was !== screen.path) { screen.menu = null; screen.peek = false; screen.help = false; }
    const w = where();
    if (isPage(w)) {
        // Its way back goes into the history, for after a reload.
        const p = place(listKey(w)), told = history.state?.origin;
        if (p.origin) { if (told !== p.origin.path) history.replaceState({ ...history.state, origin: p.origin.path }, ''); } else if (told) p.origin = toldFrom();
    }
    // A look at one on its own page isn't leaving.
    const looked = before.view === 'issue' && !!from && listKey(where(from.path)) === listKey(w);
    if (w.view === 'triage' && listKey(before) !== listKey(w) && !looked) { const p = place(listKey(w)); p.stay.clear(); p.mine.clear(); p.hold = null; p.acts = undefined; }
    if (w.project) screen.project = w.project;
    if (w.view === 'issue') { const i = issueOf(w.key!); if (i) screen.project = data.projects.find((p) => p.id === i.project_id)?.key ?? screen.project; }
    changed();
}
export const listKey = (w: Where) => `${w.view}/${w.project ?? ''}${w.key && w.view !== 'issue' ? `/${w.key}` : ''}`;
export const project = () => data.projects.find((p) => p.key === screen.project) ?? data.projects[0];

export function openIssue(id: string, from?: { ids: string[]; title: string }) {
    const i = data.issues.get(id);
    if (!i) return;
    const w = where();
    // From a page, that's where you go back to.
    if (!from && isPage(w)) from = { ids: [id], title: titleOf(w) };
    if (from) screen.list = { path: screen.path, ...from };
    go(pathOf(i));
}
/** Where Escape goes from there, if it isn't a list. */
const prior = (o: Origin): Origin | null => {
    const w = where(o.path);
    return w.view === 'issue' ? o.list && { path: o.list.path, list: null } : isPage(w) || w.view === 'search' ? place(listKey(w)).origin ?? null : null;
};
/** The list or the desk that all this was opened from. */
export function home(): Where {
    let o: Origin = { path: screen.path, list: screen.list };
    for (let n = 0; n < 50 && (where(o.path).view === 'issue' || isPage(where(o.path))); n++) { const p = prior(o); if (!p) break; o = p; }
    return where(o.path);
}
export const paperPath = (id: string) => `/next/document/${id}`;
export const agentPath = (id: string) => `/next/agent/${id}`;
export const crewPath = (name: string) => `/next/crew/${name}`;
export const titleOf = (w: Where) => (w.view === 'crew' ? w.key! : w.view === 'agent' ? data.known.get(w.key!)?.name ?? 'Agent' : data.papers.get(w.key!)?.title ?? 'Document');
/** `part`: a heading in it, as in an address: #what-goes-in. */
export const openPaper = (id: string, part = '') => openPage(paperPath(id), part);
export const openAgent = (id: string) => openPage(agentPath(id));
export const openCrew = (name: string) => openPage(crewPath(name));
function openPage(path: string, part = '') {
    const p = place(listKey(where(path))), here = { path: screen.path, list: screen.list };
    if (path === screen.path) return;
    // Opened again on your way back to it, it still leads to where you first came from, not round in a circle.
    let o: Origin | null = here;
    for (let n = 0; n < 50 && o && o.path !== path; n++) o = prior(o);
    if (o?.path !== path) p.origin = here;
    // Opened by its address, so all you've opened since came from it.
    else p.origin ??= { path: '/next', list: null };
    go(path + part);
}
/** Where this page was opened from. */
export const cameFrom = (): Origin => place(listKey(where())).origin ?? toldFrom();
export function leavePaper() {
    const from = cameFrom();
    screen.list = from.list;
    go(from.path, false, true);
}
export const pathOf = (i: Issue) => `/next/issue/${isNew(i.id) ? i.id : i.identifier}`;
/** After a reload, only the address is still known. */
export const toldFrom = (): Origin => ({ path: history.state?.origin ?? '/next', list: null });
/** Where Escape goes from a list of what you find now: out of searching, however many searches or found tickets came between. */
export function searchedFrom(): Origin {
    let from: Origin = { path: screen.path, list: screen.list };
    for (let n = 0; n < 9; n++) {
        const w = where(from.path), list = w.view === 'search' ? from.path : w.view === 'issue' && from.list && where(from.list.path).view === 'search' ? from.list.path : null;
        if (!list) return from;
        from = place(listKey(where(list))).origin ?? toldFrom();
    }
    return { path: '/next', list: null };
}
/** Back to the list this issue was opened from, focused on the one you were reading. */
export function leaveIssue() {
    if (screen.list) {
        const now = issueOf(where().key ?? '');
        const to = where(screen.list.path), p = place(listKey(to));
        // A page has no row to stand on.
        if (now && !isPage(to) && screen.list.ids.includes(now.id)) p.focus = now.id;
        go(screen.list.path, false, true);
    } else go(`/next/${project()?.key}/active`);
}
export function step(d: number) {
    const now = issueOf(where().key ?? '');
    if (!now) return;
    if (!screen.list) return void toast('No list to go through', { detail: 'You came straight to this ticket. Escape goes to its project’s list.' });
    const ids = screen.list.ids.map(changes.real), next = data.issues.get(ids[ids.indexOf(now.id) + d]);
    if (next) go(pathOf(next), true);
}
export const show = (m: MenuSpec | null) => { screen.menu = m; changed(); };

/**
 * What a decision would be about (`matter` in commands.tsx). When it changes and
 * it wasn't you (somebody else settled the one before), a key you were already
 * pressing was meant for the other one.
 */
let front = '', acting = false, since = 0;
/** A key or a click is being dealt with; what changes until that's done is your doing. */
export const acted = () => { acting = true; setTimeout(() => { acting = false; }); };
export function inFront(what: string) { if (what === front) return; front = what; since = acting ? 0 : Date.now(); }
export const swapped = () => Date.now() - since < 800;

/** Is somebody typing somewhere right now? */
export const writing = () => { const el = document.activeElement as HTMLElement | null; return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA)$/.test(el.tagName)); };
const queue: Prompt[] = [];
/** Ask for words you're about to give: you pressed the key for it, so it's there at once. */
export function askNow(p: Prompt) { screen.prompt = p; screen.menu = null; changed(); }
/**
 * Ask for words when the server turns out to want them. That comes some time
 * after you did it, so: one question at a time, and none while you're busy with
 * something else. Answers false if it has to wait for that.
 */
export function ask(p: Prompt): boolean {
    const same = [screen.prompt, ...queue].find((x) => x?.slot === p.slot);
    if (same) Object.assign(same, p); else queue.push(p);
    nextAsk();
    return !writing() && !screen.menu && !screen.draft;
}
/** A question that came between two keys would take the second one for its answer, so it waits for a pause. */
const PAUSE = 700;
let lastKey = 0, later = 0;
export const pressed = () => { lastKey = Date.now(); };
/** In the middle of writing something. */
export const midSentence = () => writing() && Date.now() - lastKey < 1200;
export function nextAsk() {
    clearTimeout(later);
    if (screen.prompt || !queue.length || screen.draft || screen.menu || writing()) return;
    const left = lastKey + PAUSE - Date.now();
    if (left > 0) { later = window.setTimeout(nextAsk, left); return; }
    const p = queue.shift()!, over = p.over?.();
    if (over) { toast(over); return nextAsk(); }
    screen.prompt = p;
    changed();
}
