// The only list of keys. The line at the bottom, the sheet behind "?", the
// letters beside each line of the box and the keyboard itself all read it.
import { createSignal } from 'solid-js';
import { box, openBox } from './box';
import { ask, cursor, dropPicks, follow, goIn, goOut, goTo, ids, inside, part, picked, pickedIds, place, PLACES, setPart, step, stride, targets, togglePick, viewing, parts, narrow } from './nav';
import { change, clearAsk, data, decide, person, redo, undo } from './store';
import { isOpen } from './words';
import { startWriting, writing } from './writing';

export interface Key {
  keys: string[]; cap: string; group: 'Move' | 'Answer' | 'Say' | 'Places';
  /** What it's for, always: the sheet. */
  name: string;
  /** What it would do right now, to this: the line at the bottom. Nothing if it does nothing. */
  hint?: string; when?: () => boolean; now?: () => string | undefined; run: () => void;
}
export const mac = /Mac|iP/.test(navigator.platform);
export const CTRL = mac ? '⌘' : 'Ctrl ';
export const [sheet, setSheet] = createSignal(false);

/** Step inside a ticket: down the page first if this part runs past the edge, then to the next one. */
function stepIn(by: number) {
  const pane = document.querySelector<HTMLElement>('.reader')!, all = parts();
  const here = pane.querySelector<HTMLElement>(`[data-part="${CSS.escape(part())}"]`);
  const box = pane.getBoundingClientRect(), r = here?.getBoundingClientRect();
  if (r && by > 0 && r.bottom > box.bottom - 24) return pane.scrollBy({ top: Math.min(160, r.bottom - box.bottom + 24) });
  if (r && by < 0 && r.top < box.top + 8) return pane.scrollBy({ top: -Math.min(160, box.top - r.top + 24) });
  const next = all[Math.max(0, Math.min(all.length - 1, all.indexOf(part()) + by))];
  if (!next) return;
  setPart(next);
  if (next === all[0]) pane.scrollTop = 0;
  else pane.querySelector(`[data-part="${CSS.escape(next)}"]`)?.scrollIntoView({ block: 'nearest' });
}
const move = (by: number) => (inside() ? stepIn(by) : step(by));
function enter() {
  if (!inside()) return goIn();
  const [kind, id] = part().split(/:(.*)/), issue = viewing();
  if ((kind === 'child' || kind === 'rel') && id) return follow(id);
  if (!issue) return;
  if (kind === 'title' || kind === 'body') return startWriting({ kind, issue });
  if (kind === 'say') {
    const c = data.threads[issue]?.comments.find((x) => x.id === id);
    if (c && c.author_id === data.me.id && !c.waiting) startWriting({ kind: 'comment', issue, comment: c });
  }
}
const reply = () => { const issue = viewing(); if (issue) startWriting({ kind: 'say', issue, ask: ask() }); };
const inNeeds = () => place() === 'needs' && !!ask()?.entries.length && !(inside() && targets()[0] !== viewing());
const openOnes = () => targets().filter((id) => isOpen(data.issues[id].status));
const doneWith = () => {
  if (inNeeds()) { clearAsk(ask()!); return; }
  change(openOnes(), [{ kind: 'status', value: 'done', text: 'Done', names: [] }]); dropPicks();
};
const many = () => pickedIds().length > 1 && !inside();

export const KEYS: Key[] = [
  { keys: ['ArrowDown', 'j'], cap: '↓', group: 'Move', name: 'Step to the next one', run: () => move(1) },
  { keys: ['ArrowUp', 'k'], cap: '↑', group: 'Move', name: 'Step back', run: () => move(-1) },
  { keys: ['ArrowRight', 'J'], cap: '→', group: 'Move', name: 'Stride: next group, or next ticket from inside one', now: () => (inside() ? 'next ticket' : undefined), run: () => stride(1) },
  { keys: ['ArrowLeft', 'K'], cap: '←', group: 'Move', name: 'Stride back', run: () => stride(-1) },
  { keys: ['Shift+ArrowDown'], cap: 'Shift ↓', group: 'Move', name: 'Pick as you step', run: () => !inside() && place() !== 'needs' && step(1, true) },
  { keys: ['Shift+ArrowUp'], cap: 'Shift ↑', group: 'Move', name: 'Pick as you step back', run: () => !inside() && place() !== 'needs' && step(-1, true) },
  { keys: ['PageDown'], cap: 'PgDn', group: 'Move', name: 'A screen down', run: () => (inside() ? document.querySelector('.reader')!.scrollBy({ top: 600 }) : step(20)) },
  { keys: ['PageUp'], cap: 'PgUp', group: 'Move', name: 'A screen up', run: () => (inside() ? document.querySelector('.reader')!.scrollBy({ top: -600 }) : step(-20)) },
  { keys: ['Home'], cap: 'Home', group: 'Move', name: 'First', run: () => step(-1e6) },
  { keys: ['End'], cap: 'End', group: 'Move', name: 'Last', run: () => step(1e6) },
  {
    keys: ['Enter'], cap: '↵', group: 'Move', name: 'In: read it. Then, on its words: edit them', when: () => !!cursor(),
    now: () => { if (!inside()) return many() ? undefined : 'read'; const [k, id] = part().split(':'); return k === 'title' || k === 'body' || (k === 'say' && data.threads[viewing()!]?.comments.find((c) => c.id === id)?.author_id === data.me.id) ? 'edit' : k === 'child' || k === 'rel' ? 'read' : undefined; }, run: enter,
  },
  { keys: ['y'], cap: 'y', group: 'Answer', name: 'Yes: approve it', when: () => !!ask()?.approve, now: () => 'approve', run: () => decide(ask()!, true) },
  { keys: ['n'], cap: 'n', group: 'Answer', name: 'No: send it back, and say why', when: () => !!ask()?.reject, now: () => 'send back', run: () => startWriting({ kind: 'no', issue: viewing()!, ask: ask()! }) },
  { keys: ['r'], cap: 'r', group: 'Answer', name: 'Reply', when: () => !!viewing() && !many(), now: () => (ask()?.kind === 'mention' ? `answer ${ask()!.who?.split(' ')[0]}` : 'reply'), run: reply },
  { keys: ['d'], cap: 'd', group: 'Answer', name: 'Done with this: close a ticket, clear a row of Needs you', when: () => inNeeds() || openOnes().length > 0, now: () => (inNeeds() ? 'clear' : 'done'), run: doneWith },
  { keys: [' '], cap: 'Space', group: 'Say', name: 'The box: say what this should be, or find anything', now: () => (many() ? `change all ${pickedIds().length}` : targets().length ? 'change it' : 'the box'), run: () => openBox('do') },
  { keys: ['x'], cap: 'x', group: 'Say', name: 'Pick this one, to change several at once', when: () => !inside() && place() !== 'needs', now: () => (picked[cursor()] ? 'unpick' : 'pick'), run: () => togglePick() },
  { keys: ['/'], cap: '/', group: 'Say', name: 'Find: narrow the list', now: () => (place() === 'issues' && !inside() && !pickedIds().length ? 'find' : undefined), run: () => openBox('find') },
  { keys: ['c'], cap: 'c', group: 'Say', name: 'Create a ticket', now: () => (!inside() && !pickedIds().length ? 'new' : undefined), run: () => openBox('new') },
  { keys: ['s'], cap: 's', group: 'Say', name: 'Status', run: () => openBox('status') },
  { keys: ['p'], cap: 'p', group: 'Say', name: 'Priority', run: () => openBox('priority') },
  { keys: ['a'], cap: 'a', group: 'Say', name: 'Owner', run: () => openBox('assignee_id') },
  { keys: ['e'], cap: 'e', group: 'Say', name: 'Estimate', run: () => openBox('estimate') },
  { keys: ['l'], cap: 'l', group: 'Say', name: 'Label', run: () => openBox('label') },
  { keys: ['Escape'], cap: 'Esc', group: 'Move', name: 'Out, by one', now: () => (inside() ? 'back' : pickedIds().length ? 'drop' : place() === 'issues' && narrow() ? 'show all' : undefined), run: goOut },
  { keys: ['z'], cap: 'z', group: 'Answer', name: 'Undo the last thing', run: undo },
  { keys: ['Z'], cap: 'Shift z', group: 'Answer', name: 'Do it again', run: redo },
  ...PLACES.map(([p, name], i): Key => ({ keys: [String(i + 1)], cap: String(i + 1), group: 'Places', name: `${name}${i ? ' (again: put it in order)' : ''}`, run: () => goTo(p) })),
  { keys: ['?'], cap: '?', group: 'Places', name: 'Every key', run: () => setSheet(!sheet()) },
];

const usable = (k: Key) => !k.when || k.when();
/** The answers that make sense for what you're on, for the top of the box. */
export const answers = (): Key[] => KEYS.filter((k) => 'ynrd'.includes(k.keys[0]) && usable(k)).map((k) => ({ ...k, hint: cap(k.now!()!) }));
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** What the next key will do, for the line at the bottom. */
export const hints = (): Key[] => (ids().length ? KEYS : KEYS.filter((k) => ' /c'.includes(k.keys[0]))).filter((k) => k.now && usable(k)).map((k) => ({ ...k, hint: k.now!() })).filter((k) => k.hint)
  .sort((a, b) => weight(a) - weight(b));
/** Asked something, the answers come first. Otherwise it's reading and saying. */
export const asked = () => !!ask()?.needsYou;
const ORDER = ['Escape', 'Enter', ' ', 'x', 'd', 'r', 'ArrowRight', '/', 'c'];
const weight = (k: Key) => (asked() && k.group === 'Answer' ? -1 : ORDER.indexOf(k.keys[0]));

export function press(e: KeyboardEvent) {
  if (e.isComposing) return;
  const ctrl = e.ctrlKey || e.metaKey, k = e.key;
  if (ctrl && k.toLowerCase() === 'k') { e.preventDefault(); if (!box()) openBox('do'); return; }
  if (box() || writing()) return; // the field that has the keyboard deals with it
  if ((e.target as HTMLElement).closest?.('input,textarea')) return;
  if (ctrl && k.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); }
  if (ctrl || e.altKey) return;
  if (sheet() && k !== '?') { setSheet(false); if (k === 'Escape') return e.preventDefault(); }
  const name = e.shiftKey && k.startsWith('Arrow') ? `Shift+${k}` : k;
  const hit = KEYS.find((x) => x.keys.includes(name)) ?? (k.length === 1 ? KEYS.find((x) => x.keys.includes(k.toLowerCase()) && !e.shiftKey) : undefined);
  if (!hit) return;
  e.preventDefault();
  if (usable(hit)) hit.run();
}
void person;
