// The one list of keys. A key means the same thing wherever it works; the
// help sheet, the hints and the command box are all read from here.
import { useLayoutEffect, useRef } from 'react';

export const KEYS = {
  down: ['j', 'Next', 'Move'], up: ['k', 'Previous', 'Move'], open: ['Enter', 'Open', 'Move'], back: ['Escape', 'Back', 'Move'],
  desk: ['g d', 'Go to your desk', 'Move'], issues: ['g i', 'Go to issues', 'Move'], fresh: ['g n', 'Go through what is newly filed', 'Move'], going: ['g h', "See how it's going", 'Move'], project: ['g p', 'Switch project', 'Move'],
  command: ['mod+k', 'Do or find anything', 'Move'], filter: ['/', 'Filter this list', 'Move'],
  yes: ['y', 'Yes', 'Answer'], yesAnd: ['Y', 'Yes, and…', 'Answer'], no: ['n', 'No, because…', 'Answer'], decide: ['d', 'You decide', 'Answer'],
  reply: ['r', 'Reply', 'Answer'], first: ['f', 'Stop, do this first', 'Answer'], away: ['e', 'Put away', 'Answer'],
  status: ['s', 'Status', 'Change'], priority: ['p', 'Priority', 'Change'], owner: ['a', 'Owner', 'Change'], type: ['t', 'Type', 'Change'],
  label: ['l', 'Labels', 'Change'], epic: ['m', 'Epic', 'Change'], estimate: ['v', 'Points', 'Change'], edit: ['i', 'Edit the words', 'Change'],
  create: ['c', 'New ticket', 'Do'], select: ['x', 'Select', 'Do'], all: ['mod+a', 'Select all', 'Do'], more: ['J', 'Select downward', 'Do'], less: ['K', 'Select upward', 'Do'],
  undo: ['z', 'Undo', 'Do'], undo2: ['mod+z', '', ''], tidy: ['.', 'Tidy the list', 'Do'], help: ['?', 'All the keys', 'Do'],
} as const satisfies Record<string, readonly [string, string, string]>;
export type KeyId = keyof typeof KEYS;

export const isMac = /Mac|iP/.test(navigator.platform);
export const shown = (k: string) => k.split(' ').map((s) => s.replace('mod+', isMac ? '⌘' : 'Ctrl ').replace('Enter', '⏎').replace('Escape', 'Esc'))
  .map((s) => (/^[A-Z]$/.test(s) ? `⇧${s}` : s.length === 1 || /^(⌘|Ctrl ).$/.test(s) ? s.toUpperCase() : s)).join(' ');

type Handler = (e: KeyboardEvent) => void;
type Map_ = Partial<Record<KeyId, Handler | false>>;
interface Layer { keys: Map_; alone: boolean; any?: (e: KeyboardEvent) => boolean }
const layers: { current: Layer }[] = [];
const byStroke = new Map<string, KeyId>(Object.entries(KEYS).map(([id, [k]]) => [k, id as KeyId]));
const ALIAS: Record<string, string> = { ArrowDown: 'j', ArrowUp: 'k', o: 'Enter' };
/** A field you are typing in hears its keys before anything around it. */
export const fields = new Map<Element, (e: KeyboardEvent) => boolean>();
let chord = '', chordTimer = 0;

export function run(id: KeyId, e: KeyboardEvent): boolean {
  for (let n = layers.length - 1; n >= 0; n--) {
    const l = layers[n].current, h = l.keys[id];
    if (h) { h(e); return true; }
    if (h === false || l.alone) return false;
  }
  return false;
}

addEventListener('keydown', (e) => {
  if (e.isComposing || ['Shift', 'Meta', 'Control', 'Alt'].includes(e.key)) return;
  if (fields.get(e.target as Element)?.(e)) { e.preventDefault(); return; }
  for (let n = layers.length - 1; n >= 0; n--) {
    const l = layers[n].current;
    if (l.any?.(e)) { e.preventDefault(); return; }
    if (l.alone) break;
  }
  const typing = (e.target as HTMLElement).closest?.('input, textarea');
  const mod = e.metaKey || e.ctrlKey;
  if (e.altKey || (typing && !mod)) return;
  let stroke = mod ? `mod+${e.key.toLowerCase()}` : e.key;
  if (typing && stroke !== 'mod+k') return; // the field keeps its own undo, select all and copy
  if (chord && !mod) { stroke = `${chord} ${e.key}`; chord = ''; }
  else if (stroke === 'g') { chord = 'g'; clearTimeout(chordTimer); chordTimer = window.setTimeout(() => (chord = ''), 1500); return; }
  const id = byStroke.get(stroke) ?? byStroke.get(ALIAS[stroke]);
  // A focused button keeps Enter for itself.
  if (id === 'open' && e.key === 'Enter' && (e.target as HTMLElement).closest?.('button, a')) return;
  if (id && run(id, e)) e.preventDefault();
});

/** Keys that work while this is on screen. The newest layer answers first; `alone` stops there. */
export function useKeys(keys: Map_, opts: { alone?: boolean; any?: Layer['any']; off?: boolean } = {}) {
  const ref = useRef<Layer>({ keys: {}, alone: false });
  ref.current = opts.off ? { keys: {}, alone: false } : { keys, alone: !!opts.alone, any: opts.any };
  useLayoutEffect(() => { layers.push(ref); return () => { layers.splice(layers.indexOf(ref), 1); }; }, []);
}
