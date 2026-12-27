/** The open line: what others do, as they do it, and catching up after it was gone. Which team it's for, too, and leaving one. */
import { Refusal } from './changes.ts';
import { changes, data, gone, kinds, views } from './data.ts';
import { joins } from './kinds.ts';
import { each } from './later.ts';
import { loadCrew, catchUp, later, loadPaper, loadThread, loadTies, pour, refresh, unheard, loadLog } from './load.ts';
import { changed } from './redraw.ts';
import { api, token } from './server.ts';
import { shelf } from './shelf.ts';
import { flush } from './writing.ts';

const askTeams = async () => { data.teams = await api<{ id: string; name: string }[]>('GET', '/teams'); };
/** The team this page was in until a moment ago, told once it has loaded again. */
const LEFT = 'chaotic_next_left';
export const left = () => { const was = sessionStorage.getItem(LEFT); sessionStorage.removeItem(LEFT); return was; };

/** Which team to show: the one you chose, or the first. */
export async function findTeam() {
    await askTeams();
    const team = data.teams.find((t) => t.id === (localStorage.getItem('chaotic_next_team') ?? data.team.id)) ?? data.teams[0];
    if (!team) { const was = left(); throw new Refusal(was ? `You are no longer in ${was}, and you are not in a team besides it.` : 'You are not in a team yet. Make one in the current app first.', 404); }
    data.team = { id: team.id, name: team.name };
}

async function leaveTeam() {
    flush.forEach((f) => f());
    // What another tab has chosen meanwhile stays chosen.
    if (localStorage.getItem('chaotic_next_team') === data.team.id) localStorage.removeItem('chaotic_next_team');
    sessionStorage.setItem(LEFT, data.team.name);
    await shelf.write(data.me, null);
    location.reload();
}

let tries = 0, line: WebSocket | undefined, calling = 0;
const wait = () => Math.min(30000, 500 * 2 ** ++tries) * (0.5 + Math.random() / 2);

/**
 * Open the line, then ask for everything: in that order, nothing that happens
 * meanwhile is missed. `live` means both have worked. If the asking fails, the
 * line stays open and we ask again. If the line can't be opened, we ask all
 * the same, each time we try it: what's shown is then a little old, not
 * yesterday's.
 */
export function connect() {
    clearTimeout(calling);
    const ws = line = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/ws?team_id=${data.team.id}`, ['chaotic', `chaotic.bearer.${token.get()}`]);
    const catching = async () => {
        const mine = () => ws === line && !data.signedOut, open = ws.readyState === WebSocket.OPEN;
        try {
            // Not in that team any more: what this browser kept of it goes too.
            if (!open || !data.teams.length) await askTeams();
            if (!data.teams.some((t) => t.id === data.team.id)) return void leaveTeam();
            if (!mine()) return;
            await catchUp();
            if (!mine()) return;
            changes.resume();
            if (ws.readyState === WebSocket.OPEN) { tries = 0; data.live = true; changed(); return; }
        } catch (e) { unheard(e); }
        // If the line has closed meanwhile, its closing has already seen to the next try.
        if (mine() && open && ws.readyState === WebSocket.OPEN) calling = window.setTimeout(catching, wait());
        else if (mine() && !open) calling = window.setTimeout(connect, wait());
    };
    let opened = false;
    ws.onopen = () => { opened = true; void catching(); };
    ws.onmessage = (m) => pushed(JSON.parse(m.data));
    // Neither open nor refused: some proxies just say nothing.
    const slow = setTimeout(() => { if (ws.readyState === WebSocket.CONNECTING) ws.close(); }, 5000);
    ws.onclose = (e) => {
        clearTimeout(slow);
        if (ws !== line) return;
        clearTimeout(calling);
        data.live = false; changed();
        // It worked and broke off: open it again. Refused, or told to go: ask why, and for what's new.
        if (opened && e.code !== 4001 && e.code !== 4003) calling = window.setTimeout(connect, wait()); else void catching();
    };
}

/** The line may be back, or somebody has signed in again: don't wait for the next try. */
export function reconnect() {
    data.signedOut = false;
    changes.resume();
    if (!data.ready || (data.live && line?.readyState === WebSocket.OPEN)) return;
    const old = line;
    line = undefined; old?.close();
    connect();
}

type Word = Parameters<typeof hear>[0];
/** One by one they're heard at once. When thousands come in a row, each would draw the whole page again, so they're taken a few times a second. */
const words: Word[] = [];
let listened = 0, listening = 0;

function pushed(m: Word) {
    words.push(m);
    if (listening) return;
    const listen = () => { listening = 0; listened = Date.now(); pour(words.length > 5); each(words.splice(0), hear); pour(false); };
    const left = listened + 250 - Date.now();
    if (left <= 0) listen(); else listening = window.setTimeout(listen, Math.min(250, left));
}

/** Whose each ticket was last heard to be and how it stood, since the crew's page that's open was last asked for. */
let heard = new Map<string, string>(), heardFor = '';
let unseen = false;
/** Nobody looks at a hidden page, so it asks once it's seen again. */
async function fresh(open: () => Promise<unknown> | '') {
    if (unseen) return;
    if (document.hidden) { unseen = true; await new Promise((seen) => document.addEventListener('visibilitychange', seen, { once: true })); unseen = false; }
    await open();
}

function hear(m: { type: string; entity: string; data: any }) {
    const { type, entity, data: d } = m;
    // Something was done, perhaps by whoever's page is open. It doesn't say by whom.
    if (data.reading && ['activity', 'comment'].includes(entity)) later('log', () => fresh(() => data.reading && loadLog(data.reading, true)), 4000);
    // A crew's page tells of tickets started and finished: other changes to one are on it already.
    const page = data.crew && `${data.crew} ${data.opened} ${data.caught}`, stands = `${d.status} ${d.assignee_id}`;
    if (page !== heardFor) { heardFor = page; heard = new Map(); }
    if (page && entity === 'issue' && (!d.status || heard.get(d.id) !== stands)) { heard.set(d.id, stands); later('crew work', () => fresh(() => data.crew && loadCrew(data.crew, true)), 4000); }
    if (entity === 'issue') {
        if (type === 'deleted') { const was = data.issues.get(d.id); if (was) gone.set(d.id, was.identifier); changes.lose('issue', d.id); }
        else if (d.identifier && d.title && 'description' in d) changes.take('issue', { ...views.issue.truth.get(d.id), ...d });
        else if (d.id) later(`issue${d.id}`, async () => { const asked = changes.ask(), i = await kinds.issue.read!(d.id); if (i) changes.take('issue', i, asked); });
        if (type === 'updated') refresh('sprints', 'needs');
    } else if (entity === 'comment' && d.issue_id) {
        later(`thread${d.issue_id}`, () => loadThread(d.issue_id));
    } else if (['document', 'comment', 'document_link'].includes(entity)) {
        // Only those you've had open: the rest are asked for when you do.
        const id = entity === 'document' ? d.id : d.document_id;
        if (data.papers.has(id)) later(`paper${id}`, () => loadPaper(id));
    } else if (entity === 'activity' && d.issue_id) {
        if (data.activity.has(d.issue_id)) later(`thread${d.issue_id}`, () => loadThread(d.issue_id));
        refresh('needs');
    } else if (entity === 'relation') {
        refresh('blockers');
        // Blockers tell of open tickets only, and this may be about others.
        if (type === 'deleted' && [...views.tie.truth.values()].some((t) => joins(t, d.source_issue_id, d.target_issue_id))) later(`ties${d.source_issue_id}`, () => loadTies(d.source_issue_id));
        for (const id of [d.source_issue_id, d.target_issue_id]) if (data.activity.has(id)) later(`thread${id}`, () => loadThread(id));
    }
    else if (entity === 'inbox') refresh('needs');
    else if (entity === 'sprint') refresh('sprints');
    else if (entity === 'label') refresh('labels');
    // What a crew did depends on who is in it, and it may be gone.
    else if (entity === 'crew') { refresh('crews'); if (data.crew) later('crew', async () => { if (data.crew) await loadCrew(data.crew); }); }
    else if (entity === 'ritual' || entity === 'attestation') refresh('needs');
}
