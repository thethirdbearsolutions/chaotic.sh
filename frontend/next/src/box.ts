// The one box: what it can offer, given what you're on and what you've typed.
import { batch, createMemo, createRoot, createSignal } from 'solid-js';
import { setToken } from './api';
import { dropPicks, goTo, jump, narrow, place, place1, PLACES, setNarrow, targets, trail, goIn, viewing } from './nav';
import { already, change, create, data, inProject, openProject, person, project, redo, source, tell, undo } from './store';
import type { Issue } from './types';
import { contains, FIELD, fit, isOpen, points, PRIORITY, rank, read, STATUS, TYPE, valuesOf, type Field, type Word } from './words';
import { answers } from './keys';

export type Mode = 'do' | 'find' | 'new' | Field;
export interface Option { title: string; word?: Word; id?: string; tail?: string; key?: string; section?: string; on?: boolean; run: () => void; stay?: boolean; score?: number }
export const [box, setBox] = createSignal<{ mode: Mode; ids: string[]; door: boolean } | null>(null);
export const [text, putText] = createSignal('');
export const [words, setWords] = createSignal('');
export const [sel, setSel] = createSignal(0);
let before = '';

export const setText = (t: string) => batch(() => { putText(t); setSel(0); if (box()?.mode === 'find') setNarrow(t); });
export function openBox(mode: Mode, ids = targets()) {
  if (mode !== 'do' && mode !== 'find' && mode !== 'new' && !ids.length) return tell('Nothing here to change');
  batch(() => {
    if (mode === 'find') { if (place() !== 'issues') goTo('issues'); before = narrow(); }
    setBox({ mode, ids, door: true }); putText(''); setWords(''); setSel(0);
  });
}
export const closeBox = () => batch(() => { setBox(null); putText(''); });
/** Out by one: from a list of values back to the box, from the box back to where you were. */
export function boxOut() {
  const b = box()!;
  if (b.mode === 'find') setNarrow(before);
  if (b.door) closeBox(); else batch(() => { setBox({ ...b, mode: 'do', door: true }); setText(''); });
}

const DOOR: Partial<Record<Field, string>> = { status: 's', priority: 'p', assignee_id: 'a', estimate: 'e', label: 'l' };
export const valueOf = (i: Issue, k: Field): string => {
  switch (k) {
    case 'status': return STATUS.find((s) => s[0] === i.status)![1];
    case 'priority': return PRIORITY.find((s) => s[0] === i.priority)![1];
    case 'issue_type': return TYPE.find((s) => s[0] === i.issue_type)?.[1] ?? i.issue_type;
    case 'assignee_id': return person(i.assignee_id)?.name ?? (i.assignee_id ? 'Someone' : 'Nobody');
    case 'estimate': return i.estimate == null ? 'No estimate' : points(i.estimate);
    case 'label': return i.labels.map((l) => l.name).join(', ') || 'No labels';
    case 'parent_id': return (i.parent_id && data.issues[i.parent_id]?.title) || 'No epic';
    case 'sprint_id': return data.sprints.find((s) => s.id === i.sprint_id)?.name ?? 'No sprint';
  }
};
const say = (ids: string[], said: Word[]) => { change(ids, said); dropPicks(); };

function forWord(word: Word, ids: string[], section?: string): Option {
  return { title: word.text, word, tail: section ? FIELD[word.kind as Field] : undefined, on: already(ids, word), section, run: () => say(ids, [word]) };
}
export function setTheme() {
  const dark = document.documentElement.dataset.theme !== 'light';
  localStorage.setItem('next_theme', (document.documentElement.dataset.theme = dark ? 'light' : 'dark'));
}

function everything(ids: string[]): Option[] {
  const one = ids.length === 1 ? data.issues[ids[0]] : undefined;
  const link = () => { void navigator.clipboard?.writeText(ids.map((i) => `${location.origin}/issue/${data.issues[i].identifier}`).join('\n')); tell(ids.length > 1 ? 'Links copied' : 'Link copied'); };
  const fields = (['status', 'priority', 'assignee_id', 'estimate', 'label', 'issue_type', 'parent_id', 'sprint_id'] as Field[]);
  return [
    ...answers().map((k) => ({ title: k.hint!, key: k.cap, section: 'do', run: k.run })),
    ...(ids.length ? fields.map((k): Option => ({ title: `${FIELD[k]}…`, tail: one ? valueOf(one, k) : undefined, key: DOOR[k], section: 'do', stay: true, run: () => batch(() => { setBox({ mode: k, ids, door: false }); setText(''); }) })) : []),
    ...(ids.length ? [{ title: 'Copy link', section: 'do', run: link }] : []),
    { title: 'Undo', key: 'z', section: 'go', run: undo }, { title: 'Do it again', key: 'Z', section: 'go', run: redo },
    { title: 'Find…', key: '/', section: 'go', stay: true, run: () => openBox('find') },
    { title: 'New ticket…', key: 'c', section: 'go', stay: true, run: () => openBox('new') },
    ...PLACES.map(([p, name], i) => ({ title: name, key: String(i + 1), section: 'go', run: () => goTo(p) })),
    ...data.projects.filter((p) => p.id !== data.projectId).map((p) => ({ title: p.name, tail: 'Project', section: 'go', run: () => void openProject(p.id).then(() => goTo('issues')) })),
    { title: 'Light or dark', section: 'go', run: setTheme },
    { title: 'Sign out', section: 'go', run: () => { setToken(null); location.reload(); } },
  ];
}

const options = createRoot(() => createMemo<Option[]>(() => {
  const b = box();
  if (!b || b.mode === 'find' || b.mode === 'new') return [];
  const q = text().trim().toLowerCase();
  if (b.mode !== 'do') {
    const list = rank(valuesOf(b.mode, source()), q).map((word) => forWord(word, b.ids));
    if (b.mode === 'estimate' && /^\d{1,3}$/.test(q) && !list.some((o) => o.word!.value === +q)) list.unshift(forWord({ kind: 'estimate', value: +q, text: points(+q), names: [] }, b.ids));
    if (b.mode !== 'estimate' && !q) list.slice(0, 9).forEach((o, i) => { o.key = String(i + 1); });
    return list;
  }
  const all = everything(b.ids);
  if (!q) return all;
  const out: Option[] = [];
  if (b.ids.length) {
    const { said, rest } = read(q, source());
    if (!rest.length && (said.length > 1 || q.startsWith('in '))) out.push({ title: said.map((x) => x.text).join(', '), word: said[0], section: 'do', run: () => say(b.ids, said) });
    for (const k of Object.keys(FIELD) as Field[]) {
      if (k === 'parent_id') continue;
      for (const word of valuesOf(k, source())) { const score = fit(word, q); if (score) out.push({ ...forWord(word, b.ids, 'do'), score }); }
    }
  }
  for (const o of all) { const t = o.title.toLowerCase(); if (t.startsWith(q) || (q.length > 2 && t.includes(q))) out.push({ ...o, score: t.startsWith(q) ? 3 : 1 }); }
  out.sort((x, y) => (y.score ?? 9) - (x.score ?? 9));
  const rest = q.split(/\s+/);
  const found = inProject().filter((i) => contains(i, rest))
    .sort((x, y) => +(y.identifier.toLowerCase() === q) - +(x.identifier.toLowerCase() === q) || +isOpen(y.status) - +isOpen(x.status) || y.updated_at.localeCompare(x.updated_at));
  return [
    ...out.slice(0, 8).map((o) => ({ ...o, section: 'do' })),
    ...found.slice(0, 8).map((i): Option => ({ title: i.title, id: i.id, section: 'open', run: () => jump(i.id) })),
    ...(found.length > 8 ? [{ title: `All ${found.length.toLocaleString()} that say “${text().trim()}”`, section: 'open', run: () => { goTo('issues'); setNarrow(text().trim()); } }] : []),
    { title: `New ticket: ${text().trim()}`, section: 'new', stay: true, run: () => { const t = text().trim(); openBox('new'); putText(t); } },
  ];
}));
export { options };

export function choose(o: Option | undefined) {
  if (!o) return;
  if (!o.stay) closeBox();
  o.run();
}
/** Enter. */
export function boxGo(alsoWrite?: (id: string) => void) {
  const b = box()!;
  if (b.mode === 'find') return closeBox();
  if (b.mode !== 'new') return choose(options()[sel()]);
  const title = text().trim();
  if (!title) return;
  const { said, rest } = read(words(), source());
  if (rest.length) return tell(`Not a word I know: ${rest.join(' ')}`, true);
  closeBox();
  void create(title, said).then((i) => { if (i) { place1(i); if (alsoWrite) { goIn(); alsoWrite(i.id); } } });
}
export const subject = () => {
  const ids = box()?.ids ?? targets();
  return ids.length > 1 ? { many: ids.length } : ids[0] ? { one: data.issues[ids[0]] } : null;
};
void project; void trail; void viewing;
