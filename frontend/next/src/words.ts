// The language: every word you can say, and how a phrase is read.
// The same words change a ticket, narrow a list and start a new ticket.
import type { Issue, Label, Person, Priority, Sprint, Status } from './types';

export type Field = 'status' | 'priority' | 'issue_type' | 'assignee_id' | 'estimate' | 'label' | 'parent_id' | 'sprint_id';
export type Kind = Field | 'is';
export interface Word { kind: Kind; value: any; text: string; names: string[]; not?: boolean }

export const STATUS: [Status, string][] = [
  ['backlog', 'Backlog'], ['todo', 'To do'], ['in_progress', 'In progress'], ['in_review', 'In review'], ['done', 'Done'], ['canceled', 'Canceled'],
];
export const PRIORITY: [Priority, string][] = [['urgent', 'Urgent'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low'], ['no_priority', 'No priority']];
export const TYPE: [string, string][] = [['task', 'Task'], ['bug', 'Bug'], ['feature', 'Feature'], ['chore', 'Chore'], ['docs', 'Docs'], ['tech_debt', 'Tech debt'], ['refactor', 'Refactor'], ['epic', 'Epic']];
export const FIELD: Record<Field, string> = {
  status: 'Status', priority: 'Priority', assignee_id: 'Owner', estimate: 'Estimate', label: 'Label', parent_id: 'Epic', issue_type: 'Type', sprint_id: 'Sprint',
};
export const points = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;
export const isOpen = (s: Status) => s !== 'done' && s !== 'canceled';

export interface Source { people: Person[]; labels: Label[]; epics: Issue[]; sprints: Sprint[]; me: string }

const w = (kind: Kind, value: any, text: string, ...names: string[]): Word => ({ kind, value, text, names: [text, ...names].map((n) => n.toLowerCase()) });

export function valuesOf(kind: Field, src: Source): Word[] {
  switch (kind) {
    case 'status': return STATUS.map(([v, t]) => w(kind, v, t, ...(v === 'todo' ? ['todo'] : v === 'canceled' ? ['cancel', 'cancelled'] : [])));
    case 'priority': return PRIORITY.map(([v, t]) => w(kind, v, t));
    case 'issue_type': return TYPE.map(([v, t]) => w(kind, v, t));
    case 'assignee_id': {
      const people = [...src.people].sort((a, b) => +(b.user_id === src.me) - +(a.user_id === src.me) || +a.is_agent - +b.is_agent || a.name.localeCompare(b.name));
      return [
        ...people.map((p) => w(kind, p.user_id, p.name, ...(p.mention_handle ? [p.mention_handle, '@' + p.mention_handle] : []), ...(p.user_id === src.me ? ['me'] : []))),
        w(kind, null, 'Nobody', 'unassigned', 'no owner'),
      ];
    }
    case 'estimate': return [1, 2, 3, 5, 8, 13].map((n) => w(kind, n, points(n), String(n), n + 'pt', n + ' pts'));
    case 'label': return src.labels.map((l) => w(kind, l.id, l.name, '#' + l.name));
    case 'parent_id': return [...src.epics.map((e) => w(kind, e.id, e.title, e.identifier)), w(kind, null, 'No epic')];
    case 'sprint_id': return [
      ...src.sprints.filter((s) => s.status !== 'closed').sort((a) => (a.status === 'active' ? -1 : 1))
        .map((s) => w(kind, s.id, s.name, s.status === 'active' ? 'this sprint' : 'next sprint', ...(s.status === 'active' ? ['sprint', 'current sprint'] : []))),
      w(kind, null, 'No sprint'),
    ];
  }
}

export const IS: Word[] = [
  w('is', 'mine', 'Mine'), w('is', 'untriaged', 'New: not sorted yet', 'new', 'untriaged'),
  w('is', 'open', 'Open'), w('is', 'closed', 'Closed'), w('is', 'blocked', 'Blocked'),
];

/** How well a word answers what was typed: 4 exactly, 3 it begins so, 2 one of its words does, 0 not at all. */
export function fit(word: Word, q: string): number {
  let best = 0;
  for (const n of word.names) {
    if (n === q) return 4;
    if (n.startsWith(q)) best = Math.max(best, 3);
    else if (n.includes(' ' + q)) best = Math.max(best, 2);
  }
  return best;
}

export function rank(words: Word[], q: string): Word[] {
  q = q.trim().toLowerCase();
  if (!q) return words;
  return words.map((word, i) => ({ word, i, s: fit(word, q) })).filter((x) => x.s).sort((a, b) => b.s - a.s || a.i - b.i).map((x) => x.word);
}

const KINDS: Field[] = ['status', 'priority', 'issue_type', 'assignee_id', 'label'];
const FILLER = new Set(['to', 'the', 'and', 'for', 'as', 'with', ',']);

/**
 * Read a phrase. `said` are the words understood, `rest` the ones that
 * weren't. An epic needs "in" before it ("in webhooks"), because its title is
 * made of the same words you'd search with; so does the sprint ("in sprint").
 */
export function read(text: string, src: Source, finding = false): { said: Word[]; rest: string[] } {
  const tokens = text.toLowerCase().split(/\s+/).filter(Boolean);
  const plain = [...(finding ? IS : []), ...KINDS.flatMap((k) => valuesOf(k, src))];
  const said: Word[] = [], rest: string[] = [];
  let i = 0, not = false;
  const take = (word: Word, n: number) => { said.push(not ? { ...word, not } : word); not = false; i += n; };
  const best = (q: string, from: Word[], least: number) => {
    let top: Word | undefined, s = least - 1;
    for (const word of from) { const f = fit(word, q); if (f > s) { s = f; top = word; } }
    return top;
  };
  next: while (i < tokens.length) {
    const t = tokens[i];
    if (finding && t === 'not' && i < tokens.length - 1) { not = true; i++; continue; }
    if (FILLER.has(t) && i < tokens.length - 1) { i++; continue; }
    for (let n = Math.min(3, tokens.length - i); n > 1; n--) {
      const hit = best(tokens.slice(i, i + n).join(' '), plain, 3);
      if (hit) { take(hit, n); continue next; }
    }
    if (t === 'in' && tokens[i + 1]) {
      const homes = [...valuesOf('sprint_id', src).slice(0, -1), ...valuesOf('parent_id', src).slice(0, -1)];
      for (let n = Math.min(5, tokens.length - i - 1); n > 0; n--) {
        const hit = best(tokens.slice(i + 1, i + 1 + n).join(' '), homes, 2);
        if (hit) { take(hit, n + 1); continue next; }
      }
    }
    if (/^\d{1,2}$/.test(t)) {
      take(w('estimate', +t, points(+t)), 1);
      if (/^(p|pts?|points?)$/.test(tokens[i] ?? '')) i++;
      continue;
    }
    // One word: two letters are enough to mean something, one only if it's all there is.
    const hit = t.length > 1 || tokens.length === 1 ? best(t, plain, t.length > 1 ? 2 : 3) : undefined;
    if (hit) take(hit, 1); else { rest.push(t); not = false; i++; }
  }
  // Said twice, the later one counts, except labels, which add up.
  const once = said.filter((word, at) => finding || word.kind === 'label' || !said.slice(at + 1).some((later) => later.kind === word.kind));
  return { said: once, rest };
}

/** Does a ticket answer to these words? Two of a kind mean either. */
export function matches(issue: Issue, said: Word[], me: string, blocked: (id: string) => boolean): boolean {
  const one = (word: Word) => {
    switch (word.kind) {
      case 'label': return issue.labels.some((l) => l.id === word.value);
      case 'is': return word.value === 'mine' ? issue.assignee_id === me
        : word.value === 'open' ? isOpen(issue.status) : word.value === 'closed' ? !isOpen(issue.status)
        : word.value === 'blocked' ? blocked(issue.id)
        : issue.status === 'backlog' && issue.priority === 'no_priority' && issue.issue_type !== 'epic';
      default: return (issue[word.kind] ?? null) === word.value;
    }
  };
  for (const word of said) if (word.not && one(word)) return false;
  for (const word of said) {
    if (word.not) continue;
    const same = (x: Word) => !x.not && x.kind === word.kind && (x.kind !== 'is' || x.value === word.value);
    if (!one(word) && !said.some((x) => same(x) && one(x))) return false;
  }
  return true;
}

/** Find by text: every word must be in the title or the number. */
export const contains = (issue: Issue, rest: string[]) => {
  if (!rest.length) return true;
  const hay = `${issue.identifier} ${issue.title}`.toLowerCase();
  return rest.every((t) => hay.includes(t));
};
