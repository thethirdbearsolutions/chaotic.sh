/** A visit from its first moment to its last: opening the page, being away, closing it and signing out. */
import { Refusal } from './changes.ts';
import { changes, data, keepIn, views } from './data.ts';
import { ASIDE, asides, now } from './kinds.ts';
import { connect, findTeam, left, reconnect } from './live.ts';
import { catchUp } from './load.ts';
import './news.ts';
import { createOutbox } from './outbox.ts';
import { changed, learned, until } from './redraw.ts';
import { api, stillMe, token } from './server.ts';
import { shelf } from './shelf.ts';
import { toast } from './toasts.ts';
import { drafts, flush, openDrafts } from './writing.ts';

const LAST = 'chaotic_next_me';
let outbox: ReturnType<typeof createOutbox>;

export async function start() {
    try { data.me = (await api<{ id: string }>('GET', '/auth/me')).id; localStorage.setItem(LAST, data.me); } catch (e) {
        // No server: open on what was here last time, and send what is done when it's back.
        if (!(e instanceof Refusal && e.status === 0 && localStorage.getItem(LAST))) throw e;
        data.me = localStorage.getItem(LAST)!;
    }
    const full = () => toast('This browser has no room left', { detail: 'What you do now is lost if you close this tab before it’s saved.', bad: true, id: 'full' });
    for (const a of asides()) changes.take('aside', a);
    outbox = keepIn(createOutbox(data.me, { full }));
    await openDrafts(data.me, { full }).look();
    const kept = await shelf.read(data.me);
    const chosen = localStorage.getItem('chaotic_next_team');
    if (kept && (!chosen || kept.data.team.id === chosen)) {
        Object.assign(data, kept.data);
        here(!document.hidden);
        for (const [kind, things] of Object.entries(kept.things)) for (const t of things as unknown[]) changes.take(kind, t);
        await outbox.take(changes.adopt); changes.begin();
        data.ready = true; learned();
        return void connect();
    }
    // The first visit has nothing to show yet, so it waits, and says so if it can't.
    await findTeam();
    here(!document.hidden);
    // The line first: what happens while the lists load is then heard, not missed.
    connect();
    await until(() => data.caught > 0 || data.signedOut, 4000);
    if (!data.caught) await catchUp();
    await outbox.take(changes.adopt); changes.begin();
    data.ready = true; learned();
    const was = left();
    if (was) toast(`You are no longer in ${was}`, { detail: `This is ${data.team.name}.`, bad: true });
}

const SEEN = 'chaotic_next_seen:', AWAY = 2 * 3600e3;
let told = 0;

/** You are here (`seen`), or only the page is. After two hours without a key or a click you had been away, and what happened since is news. */
export function here(seen = true) {
    if (!data.me || !data.team.id || Date.now() - told < 60_000) return;
    const key = `${SEEN}${data.me}:${data.team.id}`, past = (at: unknown) => typeof at === 'string' && Date.parse(at) <= Date.now();
    let was: { since: string; last: string } | null = null;
    try { was = JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { /* As if you'd never been here. */ }
    if (!past(was?.since) || !past(was?.last)) was = null;
    const since = !was ? data.since : Date.now() - Date.parse(was.last) > AWAY ? was.last : was.since;
    if (seen) { told = Date.now(); try { localStorage.setItem(key, JSON.stringify({ since, last: now() })); } catch { /* No room: it's news again next time. */ } }
    if (since !== data.since) { data.since = since; learned(); }
}

// After the key has done its work: the desk mustn't change between your pressing it and its being heard.
for (const what of ['keydown', 'pointerdown']) addEventListener(what, () => setTimeout(here), true);
addEventListener('visibilitychange', () => { if (!document.hidden) here(); });
// “Gone quiet for 5h” goes on being true while nothing happens.
setInterval(() => { if (data.ready && !document.hidden) learned(); }, 5 * 60_000);
addEventListener('visibilitychange', () => { if (document.hidden) flush.forEach((f) => f()); });
addEventListener('pagehide', () => { flush.forEach((f) => f()); changes.leaving(); drafts?.closing(true); });
// About to be used: whose words may it go on with?
addEventListener('focus', () => void drafts?.look());
// Brought back whole by the Back button.
addEventListener('pageshow', (e) => { if (!e.persisted) return; drafts?.closing(false); reconnect(); });

// Somebody signed in or out in another tab, or in today's app. Is it still you?
addEventListener('storage', async (e) => {
    if (data.me && e.key === ASIDE + data.me) {
        const kept = asides(), ids = new Set(kept.map((a) => a.id));
        for (const a of [...kept, ...[...views.aside.truth.values()].filter((a) => a.away && !ids.has(a.id)).map((a) => ({ ...a, away: false }))]) changes.take('aside', a);
    }
    if (e.key !== 'chaotic_token' || !data.me || !token.changed()) return;
    if (!token.get()) { data.signedOut = true; return changed(); }
    // Unreachable: this page sends nothing until it knows, and asks to be signed in.
    const still = await stillMe(data.me).catch(() => null);
    if (still) reconnect(); else if (still === false) location.reload(); else { data.signedOut = true; changed(); }
});

addEventListener('online', reconnect);

/** Leave nothing of yours in this browser. */
export async function signOut() {
    flush.clear();
    drafts.clear();
    await outbox?.clear();
    for (const k of Object.keys(localStorage)) if (k === LAST || k === ASIDE + data.me || k.startsWith(SEEN + data.me)) localStorage.removeItem(k);
    await shelf.write(data.me, null);
    token.set(''); location.assign('/next');
}

/** Nobody is signed in: no copy of anybody's tickets stays here. What they were writing does, for them alone. */
export const forget = () => shelf.open().then((s) => { s.clear(); }).catch(() => {});
