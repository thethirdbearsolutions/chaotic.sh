// Everything you can do to a ticket, once. Keys, menus, buttons and the
// command box all come here, so they cannot drift apart.
import type { ReactNode } from 'react';
import { call, type Issue, type Kind, type Label, type Priority, type Status } from './api';
import { desk, doing, standing, waitingFor, wasAskedFor, type Ask } from './desk';
import type { KeyId } from './keys';
import { Face, Icon, KIND, PRIORITY, PriorityMark, STATUS, StatusMark, ago, count, nameOf, type Item, type MenuProps, type Sign, score } from './parts';
import { change, comment, go, hold, loadSprints, loadThread, now, putAway, save, set, type Fields } from './store';

// ── What is open over the screen, and what the screen is about ──
export type Over = { menu: Omit<MenuProps, 'close'> } | { command: true } | { compose: string } | { help: true } | null;
let show: (o: Over) => void = () => {};
export const onOver = (f: (o: Over) => void) => { show = f; };
export const over = (o: Over) => show(o);
export interface Subject { ids: string[]; label: string; answers?: Item[] }
let subject: () => Subject = () => ({ ids: [], label: '' });
export const setSubject = (f: () => Subject) => { subject = f; };
export const getSubject = () => subject();

/** Under the button you pressed, or beside the words of the row you are on. */
const rect = (el?: Element | null) => {
  el ??= document.querySelector('.desk .answer .button.main'); // on the desk, choices open where the answers are
  if (el) return el.getBoundingClientRect();
  const row = document.querySelector('.scroll > .row.on, .scroll > div > .row.on, .going .row.on')?.getBoundingClientRect(), words = document.querySelector('.row.on .words')?.getBoundingClientRect();
  return row && words ? new DOMRect(words.left - 24, row.top, 0, row.height) : null;
};
const names = (ids: string[]) => (ids.length === 1 ? now().issues.get(ids[0])?.identifier ?? '' : count(ids.length, 'ticket'));
const same = <K extends keyof Issue>(ids: string[], k: K): Issue[K] | undefined => {
  const v = now().issues.get(ids[0])?.[k];
  return ids.every((id) => now().issues.get(id)?.[k] === v) ? v : undefined;
};

// ── The choices ── each is a list of items; `ids` decides what they do
const STATUSES: Status[] = ['backlog', 'todo', 'in_progress', 'in_review', 'done', 'canceled'];
const PRIORITIES: Priority[] = ['urgent', 'high', 'medium', 'low', 'no_priority'];
const KINDS: Kind[] = ['task', 'bug', 'feature', 'chore', 'docs', 'tech_debt', 'refactor', 'epic'];
type Pick<T> = (v: T) => void;
export const statuses = (run: Pick<Status>, on?: Status): Item[] => STATUSES.map((s) => ({ key: s, label: STATUS[s], icon: <StatusMark is={s} />, on: s === on, run: () => run(s) }));
export const priorities = (run: Pick<Priority>, on?: Priority): Item[] => PRIORITIES.map((p) => ({ key: p, label: PRIORITY[p], icon: <PriorityMark is={p} />, on: p === on, run: () => run(p) }));
export const kinds = (run: Pick<Kind>, on?: Kind): Item[] => KINDS.map((k) => ({ key: k, label: KIND[k], icon: <Icon is="type" />, on: k === on, run: () => run(k) }));
export const labelled = (run: Pick<Label>, on: string[] = []): Item[] => now().labels.map((l) => ({ key: l.id, label: l.name, icon: <i className="dot" style={{ background: l.color }} />, on: on.includes(l.id), run: () => run(l) }));
/** You, then people, then agents, each with what they have on. */
export const people = (run: Pick<string | null>, on?: string | null, nobody = true): Item[] => {
  const s = now(), waiting = waitingFor(desk(s)), all = [...s.people.values()].filter((p) => p.kind !== 'service');
  const order = (p: (typeof all)[0]) => (p.user_id === s.me ? 0 : p.is_agent ? 1 : 2);
  return [...all.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name)).map((p) => {
    const st = p.is_agent ? standing(s, p.user_id, waiting) : undefined;
    return { key: p.mention_handle ?? p.user_id, label: p.user_id === s.me ? `${p.name} (you)` : p.name, also: p.tagline ?? '', icon: <Face id={p.user_id} />, hint: st && (st.text === 'waiting' ? 'waiting for you' : st.issue && !wasAskedFor(s, st.issue) ? `${st.text}, not asked for` : st.text), on: p.user_id === on, run: () => run(p.user_id) };
  }), ...(nobody ? [{ key: 'nobody', label: 'Nobody', icon: <Face id={null} />, on: on === null, run: () => run(null) }] : [])];
};
export const epics = (run: Pick<string | null>, project?: string, on?: string | null, none = true): Item[] => [
  ...[...now().issues.values()].filter((i) => i.issue_type === 'epic' && i.status !== 'done' && i.status !== 'canceled' && (!project || i.project_id === project))
    .map((i) => ({ key: i.id, label: i.title, also: i.identifier, icon: <Icon is="epic" />, hint: i.identifier, on: i.id === on, run: () => run(i.id) })),
  ...(none ? [{ key: 'none', label: 'No epic', icon: <Icon is="epic" />, on: on === null, run: () => run(null) }] : [])];
export const points = (run: Pick<number | null>, on?: number | null): Item[] => [1, 2, 3, 5, 8, 13, null].map((n) => ({ key: `${n}`, label: n === null ? 'No estimate' : count(n, 'point'), icon: <Icon is="points" />, on: n === on, run: () => run(n) }));

/** The signs you can type in any field: @who !how urgent #what kind ^for which goal. */
export const signItems = (put: (f: Fields) => void, project?: string) => (sign: Sign, q: string): Item[] => {
  const all = sign === '@' ? people((assignee_id) => put({ assignee_id }), undefined, false)
    : sign === '!' ? priorities((priority) => put({ priority })) : sign === '^' ? epics((parent_id) => put({ parent_id }), project, undefined, false)
      : [...kinds((issue_type) => put({ issue_type })), ...labelled((l) => put({ labels: [l] }))];
  return q ? all.map((i) => [score(`${i.label} ${i.key}`, q), i] as const).filter(([n]) => n >= (sign === '^' ? 1 : 3)).sort((a, b) => b[0] - a[0]).map(([, i]) => i) : all;
};

// ── Doing it ──
const setTo = {
  status: (ids: string[]) => (status: Status) => change(ids, { status }, `${names(ids)} → ${STATUS[status]}`),
  priority: (ids: string[]) => (priority: Priority) => change(ids, { priority }, `${names(ids)} → ${PRIORITY[priority]}`),
  owner: (ids: string[]) => (assignee_id: string | null) => change(ids, { assignee_id }, `${names(ids)} → ${assignee_id ? nameOf(assignee_id) : 'nobody'}`),
  type: (ids: string[]) => (issue_type: Kind) => change(ids, { issue_type }, `${names(ids)} → ${KIND[issue_type]}`),
  epic: (ids: string[]) => (parent_id: string | null) => change(ids, { parent_id }, parent_id ? `${names(ids)} → ${now().issues.get(parent_id)!.title}` : `${names(ids)} → no epic`),
  estimate: (ids: string[]) => (estimate: number | null) => change(ids, { estimate }, `${names(ids)} → ${estimate === null ? 'no estimate' : count(estimate, 'point')}`),
  label: (ids: string[]) => (l: Label) => {
    const all = ids.every((id) => now().issues.get(id)?.labels.some((x) => x.id === l.id));
    change(ids, (i) => ({ labels: all ? i.labels.filter((x) => x.id !== l.id) : [...i.labels.filter((x) => x.id !== l.id), l] }), `${names(ids)} ${all ? '−' : '+'} ${l.name}`);
  },
};
export type Facet = keyof typeof setTo;
const common = (ids: string[]) => { const p = same(ids, 'project_id'); return p; };
const choices: Record<Facet, (ids: string[]) => Item[]> = {
  status: (ids) => statuses(setTo.status(ids), same(ids, 'status')), priority: (ids) => priorities(setTo.priority(ids), same(ids, 'priority')),
  owner: (ids) => people(setTo.owner(ids), same(ids, 'assignee_id')), type: (ids) => kinds(setTo.type(ids), same(ids, 'issue_type')),
  epic: (ids) => epics(setTo.epic(ids), common(ids), same(ids, 'parent_id')), estimate: (ids) => points(setTo.estimate(ids), same(ids, 'estimate')),
  label: (ids) => labelled(setTo.label(ids), ids.length === 1 ? now().issues.get(ids[0])?.labels.map((l) => l.id) : []),
};
export const FACETS: { k: Facet; name: string; ask: string; icon: ReactNode }[] = [
  { k: 'status', name: 'Status', ask: 'Change status to…', icon: <StatusMark is="todo" /> }, { k: 'priority', name: 'Priority', ask: 'Set priority to…', icon: <PriorityMark is="high" /> },
  { k: 'owner', name: 'Owner', ask: 'Give to…', icon: <Icon is="person" /> }, { k: 'epic', name: 'Epic', ask: 'Put under…', icon: <Icon is="epic" /> }, { k: 'type', name: 'Type', ask: 'Make it a…', icon: <Icon is="type" /> },
  { k: 'label', name: 'Labels', ask: 'Add or remove a label…', icon: <Icon is="tag" /> }, { k: 'estimate', name: 'Points', ask: 'Estimate…', icon: <Icon is="points" /> },
];
export function choose(facet: Facet, ids: string[], el?: Element | null) {
  if (ids.length) over({ menu: { title: ids.length > 1 ? names(ids) : undefined, items: choices[facet](ids), placeholder: FACETS.find((f) => f.k === facet)!.ask, anchor: rect(el) } });
}
export let wantReply = '';
export const replyTaken = () => { wantReply = ''; };
/** The keys that change a ticket, for whatever the screen is on. */
export const changeKeys = (ids: () => string[]) => ({
  ...(Object.fromEntries(FACETS.map((f) => [f.k, () => choose(f.k, ids())])) as Record<Facet, () => void>),
  first: () => ids().length === 1 && first(ids()[0]),
  // Wherever you are, R is where you write: on the ticket, ready to type.
  reply: () => { if (ids().length === 1) { wantReply = ids()[0]; openIssue(ids()[0]); } },
});
/** For the command box: each choice spelled out, so "high" or "give to kestrel" is one line and Enter. */
export const spelledOut = (ids: string[]): Item[] => FACETS.flatMap((f) => choices[f.k](ids).filter((i) => !i.on || f.k === 'label').map((i) => ({ ...i, on: false, key: `${f.k}:${i.key}`, label: `${f.k === 'owner' ? 'Give to' : `${f.name}:`} ${i.label}`, also: f.k === 'owner' ? 'owner assign' : f.k === 'estimate' ? 'estimate' : '' })));

// ── Steering ── "stop, do this first"
export function redirect(agent: string, id: string) {
  const s = now(), cur = doing(s, agent), next = s.issues.get(id)!, who = s.people.get(agent)!;
  const text = `${who.name}: ${next.identifier} first${next.priority !== 'urgent' ? ', now urgent' : ''}`;
  const lift: Fields = { assignee_id: agent, status: 'todo', ...(next.priority !== 'urgent' && { priority: 'urgent' as const }) };
  if (!cur || cur.id === id) { change([id], lift, text); return; }
  // The word goes out with the change: an agent reads its ticket, not our screen.
  change([id, cur.id], (i) => (i.id === id ? lift : { status: 'todo' }), text);
  comment(cur.id, `@${who.mention_handle ?? who.name} Stop here for now, and do ${next.identifier} first. Come back to this one afterwards.`);
}
export function first(id: string, el?: Element | null) {
  const s = now(), i = s.issues.get(id)!, agent = i.assignee_id && s.people.get(i.assignee_id)?.is_agent ? i.assignee_id : null;
  if (i.status === 'in_progress' && agent) {
    const open = [...s.issues.values()].filter((x) => x.id !== id && x.issue_type !== 'epic' && (x.status === 'todo' || x.status === 'backlog'))
      .sort((a, b) => +(b.project_id === i.project_id) - +(a.project_id === i.project_id) || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || b.updated_at.localeCompare(a.updated_at));
    over({ menu: { wide: true, title: `${nameOf(agent)} stops ${i.identifier} and does…`, placeholder: 'Which ticket first?', anchor: rect(el), items: (q) => open.map((x) => [score(`${x.title} ${x.identifier}`, q), x] as const).filter(([n]) => n > 0).slice(0, 200).sort((a, b) => (q ? b[0] - a[0] : 0)).slice(0, 9)
      .map(([, x]) => ({ key: x.id, label: x.title, icon: <PriorityMark is={x.priority} />, hint: x.identifier, run: () => redirect(agent, x.id) })) } });
  } else over({ menu: { title: `Who does ${i.identifier} first?`, placeholder: 'They stop what they are on', anchor: rect(el), items: people((p) => p && (s.people.get(p)!.is_agent ? redirect(p, id) : setTo.owner([id])(p)), undefined, false)
    .filter((x) => x.hint).sort((a, b) => +(b.hint === 'free') - +(a.hint === 'free')) } });
}

// ── Answering ──
export type Verb = 'yes' | 'yesAnd' | 'no' | 'decide' | 'reply' | 'away';
/** What you can say to an ask: which keys, what the button says, and whether it wants words. */
export function answers(a: Ask): { verb: Verb; label: string; words?: string; send?: string }[] {
  const them = 'who' in a ? nameOf(a.who) : '';
  switch (a.kind) {
    case 'approve': return [{ verb: 'yes', label: 'Approve' }, { verb: 'no', label: 'No, because…', words: `What should ${them} change?`, send: 'Turn down' }, { verb: 'yesAnd', label: 'Yes, and…', words: 'Approve it, and add…', send: 'Approve' }, { verb: 'reply', label: 'Ask first…', words: `Ask ${them} something. It stays on your desk.`, send: 'Ask' }];
    case 'question': return [{ verb: 'yes', label: 'Agree' }, { verb: 'no', label: 'No, because…', words: `What instead, and why?`, send: 'Say no' }, { verb: 'decide', label: 'You decide' }, { verb: 'reply', label: 'Answer…', words: `Answer ${them}`, send: 'Answer' }];
    case 'todo': return [{ verb: 'reply', label: 'Reply and hand back…', words: `Reply to ${them}`, send: 'Reply' }];
    case 'sprint': return a.limbo ? [{ verb: 'yesAnd', label: 'Sign off…', words: 'What did you check?', send: 'Sign off' }] : [{ verb: 'yes', label: 'Close the sprint' }];
    case 'quiet': return [{ verb: 'reply', label: "Ask what's up…", words: `Ask ${them} what's happening`, send: 'Ask' }, { verb: 'away', label: 'Leave it' }];
    case 'untouched': return [{ verb: 'away', label: 'Leave it' }];
    case 'going': return [{ verb: 'away', label: 'Got it' }];
    case 'filed': return [{ verb: 'away', label: 'Leave them' }];
    case 'skip': return [{ verb: 'away', label: `Put all ${a.entries.length} away` }];
  }
}
export function answer(a: Ask, verb: Verb, words = '') {
  const s = now();
  if (verb === 'away') {
    if (a.kind === 'skip') hold([a.key], `${count(a.entries.length, 'notice')} put away`, (ka) => Promise.all(a.entries.map((e) => call('POST', `/inbox/${e.id}/archive`, undefined, ka))));
    else putAway([a.key], 'Put away');
    return;
  }
  if (a.kind === 'sprint') {
    if (!a.limbo) hold([a.key], `Closed the sprint in ${a.project.name}`, (ka) => call('POST', `/sprints/${s.sprints.get(a.project.id)!.id}/close`, undefined, ka).then(() => loadSprints()));
    else { const act = a.entry!.actions.find((x) => x.kind === 'approve')!; hold([a.key], 'Signed off', (ka) => call('POST', act.path, { note: words }, ka)); }
    return;
  }
  if (!('issue' in a)) return;
  const id = a.issue.id, key = a.issue.identifier, who = 'who' in a ? a.who : '';
  if (a.kind === 'approve' && verb !== 'reply') {
    const act = a.entry.actions.find((x) => x.kind === (verb === 'no' ? 'reject' : 'approve'))!;
    hold([a.key], verb === 'no' ? `Turned down ${key}. Back to ${nameOf(a.who)}` : `Approved ${key}${nameOf(a.who) !== 'You' ? `. ${nameOf(a.who)} can finish it` : ''}`, (ka) => call('POST', act.path, words ? { note: words } : {}, ka).then(async () => {
      // Turned down is work to do again, so it goes back to being work to do.
      if (verb === 'no' && a.issue.status === 'in_review') await call('PATCH', `/issues/${id}`, { status: 'todo' }, ka).catch(() => {});
      if (!ka) loadThread(id);
    }));
    return;
  }
  const said = verb === 'yes' ? 'Agreed. Go with what you recommend.' : verb === 'decide' ? "You decide. I'm happy either way." : verb === 'no' ? `No. ${words}` : words;
  const handle = s.people.get(who)?.mention_handle, mine = a.issue.assignee_id === s.me;
  if (a.kind === 'question' || a.kind === 'todo') {
    const reply = a.entry?.actions.find((x) => x.kind === 'reply');
    hold([a.key], `${verb === 'yes' ? 'Agreed' : verb === 'decide' ? 'Left it to them' : 'Answered'}: ${key}${mine && who !== s.me ? `, back to ${nameOf(who)}` : ''}`, async (ka) => {
      if (reply && !mine) await call('POST', reply.path, { note: said }, ka);
      else {
        const sent = comment(id, said, ka), back = () => (who && who !== s.me ? call('PATCH', `/issues/${id}`, { assignee_id: who }, ka) : null);
        if (ka) back(); else { await sent; await back(); }
        if (a.entry) await call('POST', `/inbox/${a.entry.id}/archive`, undefined, ka);
      }
      if (!ka) loadThread(id);
    });
    return;
  }
  hold(a.kind === 'approve' ? [] : [a.key], `Asked ${nameOf(who)} on ${key}`, async (ka) => { await comment(id, `${handle ? `@${handle} ` : ''}${words}`, ka); if (a.kind === 'quiet') { const put = { ...now().put, [a.key]: new Date().toISOString() }; save('put', put); set({ put }); } });
}

/** What F means for an ask: the ticket someone should drop everything for, or drop. */
export const steerable = (a?: Ask): Issue | undefined => (a?.kind === 'quiet' || a?.kind === 'untouched' ? a.issue : a?.kind === 'going' && a.drifting ? a.report.unstarted[0] : undefined);
export const openIssue = (id: string) => go(`/next/issue/${now().issues.get(id)!.identifier}`);
export const why = (a: Ask): string => {
  const w = 'who' in a ? nameOf(a.who) : '', free = 'stopped' in a && a.stopped ? ', and has nothing else on' : '';
  switch (a.kind) {
    case 'approve': return `${w} wants a yes${free}`;
    case 'question': return `${w}: ${/[^.!?\n]*\?/.exec(a.text.replace(/[*_`#]|^@\S+/g, ''))?.[0].trim() ?? a.text.split('\n')[0]}`;
    case 'todo': return a.who === now().me ? 'Yours to do' : `${w} gave you this`;
    case 'sprint': return a.limbo ? `${a.project.name} is waiting between sprints` : `${a.project.name} has stopped: the sprint is spent`;
    case 'quiet': return `${w} has gone quiet, ${ago(a.at)} since the last word`;
    case 'untouched': return `Urgent, and nobody has it after ${ago(a.at)}`;
    case 'going': return a.drifting ? `${a.report.unasked.length} of ${a.report.finished.length} finished weren't asked for` : `${count(a.report.finished.length, 'ticket')} finished, ${a.report.doing.length} under way`;
    case 'filed': return `${count(new Set(a.issues.map((i) => i.creator_id)).size, 'agent')} found these while working`;
    case 'skip': return 'None of them asks you for anything';
  }
};
export const answerKeys = (a: Ask | undefined, begin: (v: Verb) => void): Partial<Record<KeyId, () => void>> =>
  a ? Object.fromEntries(answers(a).map((x) => [x.verb, () => (x.words ? begin(x.verb) : answer(a, x.verb))])) : {};
