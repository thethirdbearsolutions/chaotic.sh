// The few parts everything is made of: one row, one menu, one field, one key cap, one set of marks.
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import type { Kind, Priority, Status } from './api';
import { KEYS, fields, shown, useKeys, type KeyId } from './keys';
import { go, now, use } from './store';

// ── Words ──
export const STATUS: Record<Status, string> = { backlog: 'Backlog', todo: 'Todo', in_progress: 'In progress', in_review: 'In review', done: 'Done', canceled: 'Canceled' };
export const PRIORITY: Record<Priority, string> = { no_priority: 'No priority', urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low' };
export const KIND: Record<Kind, string> = { task: 'Task', bug: 'Bug', feature: 'Feature', chore: 'Chore', docs: 'Docs', tech_debt: 'Tech debt', refactor: 'Refactor', epic: 'Epic' };
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function ago(iso: string) {
  const m = Math.max(0, (Date.now() - Date.parse(iso)) / 60e3);
  return m < 1 ? 'now' : m < 60 ? `${Math.floor(m)}m` : m < 1440 ? `${Math.floor(m / 60)}h` : m < 10080 ? `${Math.floor(m / 1440)}d`
    : new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export const nameOf = (id: string | null | undefined) => (id === now().me ? 'You' : now().people.get(id ?? '')?.name ?? 'Someone');

// ── Marks ── drawn here, 14px, one stroke weight
export function StatusMark({ is }: { is: Status }) {
  const fill = { backlog: 0, todo: 0, in_progress: 0.5, in_review: 0.75, done: 1, canceled: 1 }[is], c = 2 * Math.PI * 2;
  return (
    <svg className={`mark st-${is}`} viewBox="0 0 14 14" role="img" aria-label={STATUS[is]}>
      {fill === 1 ? <circle cx="7" cy="7" r="6.5" fill="currentColor" /> : <circle cx="7" cy="7" r="5.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={is === 'backlog' ? '1.6 2' : undefined} />}
      {fill > 0 && fill < 1 && <circle cx="7" cy="7" r="2" fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray={`${c * fill} ${c}`} transform="rotate(-90 7 7)" />}
      {is === 'done' && <path d="M4.2 7.2 6.2 9.2 9.9 5.2" fill="none" stroke="var(--ground)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />}
      {is === 'canceled' && <path d="M5 5l4 4M9 5l-4 4" stroke="var(--ground)" strokeWidth="1.5" strokeLinecap="round" />}
    </svg>
  );
}
export function PriorityMark({ is }: { is: Priority }) {
  const n = { no_priority: 0, low: 1, medium: 2, high: 3, urgent: 4 }[is];
  return (
    <svg className={`mark pr-${is}`} viewBox="0 0 14 14" role="img" aria-label={PRIORITY[is]}>
      {n === 4 ? <><rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor" /><path d="M7 3.8v3.8M7 10v.2" stroke="var(--ground)" strokeWidth="1.7" strokeLinecap="round" /></>
        : [0, 1, 2].map((b) => <rect key={b} x={1.5 + b * 4} width="3" rx="1" y={n ? 9 - b * 3.5 : 9} height={n ? 3.5 + b * 3.5 : 1.5} fill="currentColor" opacity={n === 0 ? 0.6 : b < n ? 1 : 0.25} />)}
    </svg>
  );
}
const PATHS = {
  desk: 'M2 9.5h3l1 1.5h2l1-1.5h3M2 9.5V11a1.5 1.5 0 0 0 1.5 1.5h7A1.5 1.5 0 0 0 12 11V9.5M2 9.5 3.6 2.6h6.8L12 9.5', plus: 'M7 2.5v9M2.5 7h9', find: 'M6 10.2a4.2 4.2 0 1 0 0-8.4 4.2 4.2 0 0 0 0 8.4ZM9.2 9.2l3 3',
  epic: 'M7 1.8 12.2 7 7 12.2 1.8 7Z', tag: 'M2 2.5h4.5l5.5 5.4-4.3 4.3L2 6.7Z', arrow: 'M3 7h8M7.5 3.5 11 7l-3.5 3.5', going: 'M2 11.5h10M3 9l2.6-3 2 1.8L11 3.5', type: 'M3 3.5h8M7 3.5v7.5', points: 'M7 2.2 12 11.5H2Z', person: 'M7 6.5a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4ZM2.8 12c.4-2.4 2-3.7 4.2-3.7s3.8 1.3 4.2 3.7', words: 'M2.5 4h9M2.5 7h9M2.5 10h5', stop: 'M4.6 1.8h4.8l2.8 2.8v4.8l-2.8 2.8H4.6L1.8 9.4V4.6Z', yes: 'M3 7.4 5.8 10 11 4.4', undo: 'M4.8 3 2.3 5.5 4.8 8M2.6 5.5h5.6a3 3 0 0 1 0 6H5', skip: 'M3 3.5 6.5 7 3 10.5M7.5 3.5 11 7l-3.5 3.5', sprint: 'M11.5 7A4.5 4.5 0 1 1 7 2.5M7 4.5V7l1.8 1.2', theme: 'M7 2a5 5 0 1 0 0 10ZM7 2a5 5 0 0 1 0 10', away: 'M2 3h10v2.5H2ZM3 5.5V11h8V5.5M5.6 7.8h2.8',
};
export type IconName = keyof typeof PATHS;
export const Icon = ({ is }: { is: IconName }) => <svg className="mark line" viewBox="0 0 14 14" aria-hidden><path d={PATHS[is]} /></svg>;
export function Face({ id }: { id: string | null | undefined }) {
  const p = use((s) => s.people.get(id ?? ''));
  if (!p) return <span className="face none" title="No owner" />;
  let h = 0; for (const ch of p.name) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return <span className={`face ${p.is_agent ? 'agent' : ''}`} style={{ '--h': h } as React.CSSProperties} title={p.name}>{p.name.slice(0, 1)}</span>;
}
export const Key = ({ k }: { k: KeyId | string }) => <kbd>{shown(k in KEYS ? KEYS[k as KeyId][0] : k)}</kbd>;
export const Button = ({ k, children, onClick, main, icon }: { k?: KeyId | string; children: ReactNode; onClick: () => void; main?: boolean; icon?: IconName }) =>
  <button className={`button ${main ? 'main' : ''}`} onClick={onClick}>{icon && <Icon is={icon} />}{children}{k && <Key k={k} />}</button>;

// ── Row ── every list on every screen is made of this
export interface RowProps {
  lead?: ReactNode; id?: string; mark?: ReactNode; title: ReactNode; sub?: ReactNode; end?: ReactNode; on?: boolean; picked?: boolean; dim?: boolean;
  onClick?: (e: React.MouseEvent) => void; onPick?: () => void; style?: React.CSSProperties;
}
export function Row({ lead, id, mark, title, sub, end, on, picked, dim, onClick, onPick, style }: RowProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (on && !style) ref.current?.scrollIntoView({ block: 'nearest' }); }, [on, !style]);
  return (
    <div ref={ref} role="option" aria-selected={!!on} className={`row ${sub ? 'tall' : ''} ${on ? 'on' : ''} ${picked ? 'picked' : ''} ${dim ? 'dim' : ''}`} style={style} onClick={onClick}>
      {onPick && <span className="pick" onClick={(e) => { e.stopPropagation(); onPick(); }} aria-label="Select"><i /></span>}
      {lead}{id && <span className="id">{id}</span>}{mark}
      <span className="words"><span className="title">{title}</span>{sub && <span className="sub">{sub}</span>}</span>
      {end && <span className="end">{end}</span>}
    </div>
  );
}
export const Group = ({ children, n, style }: { children: ReactNode; n?: number; style?: React.CSSProperties }) => <div className="group" style={style}>{children}{n !== undefined && <span className="n">{n}</span>}</div>;

/** j and k through a list, wherever a list is. */
export function useList(length: number, at: number, move: (n: number) => void, off = false) {
  useKeys({ down: () => move(Math.min(length - 1, at + 1)), up: () => move(Math.max(0, at - 1)) }, { off: off || !length });
}

// ── Menu ── every choice, and the command box, is this
export interface Item { key: string; label: string; also?: string; icon?: ReactNode; hint?: ReactNode; k?: KeyId; group?: string; on?: boolean; run: () => void }
export function score(text: string, q: string): number {
  if (!q) return 1;
  const flat = (x: string) => x.toLowerCase().replace(/(\w)[-'’](?=[a-z])/g, '$1'); // signup finds sign-up
  const t = flat(text); let total = 0;
  for (const w of flat(q).split(/\s+/)) {
    if (!w) continue;
    const i = t.indexOf(w);
    if (i < 0) return 0;
    total += i === 0 ? 4 : /[\s\-–(]/.test(t[i - 1]) ? 3 : 1;
  }
  return total + 1 / (t.length + 1);
}
export interface MenuProps { title?: ReactNode; items: Item[] | ((q: string) => Item[]); placeholder: string; anchor?: DOMRect | null; big?: boolean; wide?: boolean; many?: boolean; empty?: ReactNode; onQuery?: (q: string) => void; close: () => void }
export function Menu({ title, items, placeholder, anchor, big, wide, many, empty, onQuery, close }: MenuProps) {
  const [q, setQ] = useState(''), [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null);
  const list = useMemo(() => {
    if (typeof items === 'function') return items(q);
    if (!q) return items;
    return items.map((i) => [score(`${i.label} ${i.also ?? ''}`, q), i] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  }, [items, q]);
  const on = Math.min(at, list.length - 1), digits = !big && !many;
  const pick = (i?: Item) => { if (!i) return; if (!many) close(); i.run(); };
  useLayoutEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    field.current?.focus({ preventScroll: true });
    if (typeof items !== 'function') { const cur = items.findIndex((i) => i.on); if (cur > 0 && !many) setAt(cur); }
    return () => { if (back?.matches?.('input, textarea')) back.focus(); };
  }, []);
  useLayoutEffect(() => {
    const el = box.current; if (!el || big) return;
    const a = anchor ?? new DOMRect(innerWidth / 2 - 140, innerHeight / 3, 0, 0), h = el.offsetHeight;
    el.style.left = `${Math.max(8, Math.min(a.left, innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${a.bottom + 4 + h > innerHeight - 8 ? Math.max(8, a.top - h - 4) : a.bottom + 4}px`;
  }, []);
  useLayoutEffect(() => { box.current?.querySelector('.item.on')?.scrollIntoView({ block: 'nearest' }); }, [on, list]);
  useKeys({}, { alone: true, any: (e) => {
    const step = e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n') ? 1 : e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p') ? -1 : 0;
    if (step) setAt((on + step + list.length) % (list.length || 1));
    else if (e.key === 'Enter' || e.key === 'Tab') pick(list[on]);
    else if (e.key === 'Escape' || ((e.metaKey || e.ctrlKey) && e.key === 'k')) close();
    else if (digits && !q && /^[1-9]$/.test(e.key) && list[+e.key - 1]) pick(list[+e.key - 1]);
    else return false;
    return true;
  } });
  let group: string | undefined;
  return (
    <div className="veil" data-big={big || undefined} onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div ref={box} className={`menu ${big ? 'big' : ''} ${wide ? 'wide' : ''}`} role="listbox">
        {title && <div className="menu-title">{title}</div>}
        <input ref={field} value={q} placeholder={placeholder} spellCheck={false} onChange={(e) => { setQ(e.target.value); setAt(0); onQuery?.(e.target.value); }} aria-label={placeholder} />
        <div className="items">
          {list.map((i, n) => {
            const head = i.group !== group && i.group; group = i.group;
            return [head && <div className="group" key={`g${i.group}`}>{head}</div>,
              <div key={i.key} className={`item ${n === on ? 'on' : ''}`} role="option" aria-selected={n === on} onMouseMove={() => n !== on && setAt(n)} onClick={() => pick(i)}>
                <span className="icon">{i.icon}</span><span className="label">{i.label}</span>{i.on && <Icon is="yes" />}
                {i.hint && <span className="hint">{i.hint}</span>}{i.k ? <Key k={i.k} /> : digits && !q && n < 9 ? <kbd>{n + 1}</kbd> : null}
              </div>];
          })}
          {!list.length && <div className="none">{empty ?? 'Nothing by that name'}</div>}
        </div>
      </div>
    </div>
  );
}

// ── Field ── everywhere you write. The signs work the same in all of them.
export const SIGNS = { '@': 'Person', '!': 'Priority', '#': 'Type or label', '^': 'Epic' } as const;
export type Sign = keyof typeof SIGNS;
export interface FieldProps {
  value: string; onChange: (v: string) => void; onSend?: (e: KeyboardEvent) => void; onClose?: () => void; placeholder: string; signs?: (sign: Sign, q: string) => Item[]; only?: Sign[];
  line?: boolean; className?: string; auto?: boolean; plain?: boolean; onNext?: () => void; box?: RefObject<HTMLTextAreaElement | null>;
}
export function Field({ value, onChange, onSend, onClose, placeholder, signs, only = ['@'], line, className = '', auto, plain, onNext, box }: FieldProps) {
  const own = useRef<HTMLTextAreaElement>(null), ref = box ?? own, [at, setAt] = useState(0), [open, setOpen] = useState<{ sign: Sign; q: string; from: number } | null>(null);
  const found = open && signs ? signs(open.sign, open.q).slice(0, 7) : [], on = Math.min(at, found.length - 1);
  useLayoutEffect(() => { const el = ref.current!; el.style.height = '0'; el.style.height = `${el.scrollHeight}px`; }, [value]);
  useLayoutEffect(() => { if (auto) { ref.current!.focus(); ref.current!.setSelectionRange(value.length, value.length); } }, []);
  const sendNow = useRef(onSend), caret = useRef<number | null>(null); sendNow.current = onSend;
  // All of this happens inside the keystroke: the next one must land after it, never in the middle.
  useLayoutEffect(() => { if (caret.current !== null) { ref.current!.setSelectionRange(caret.current, caret.current); caret.current = null; } }, [value]);
  /** A sign you picked leaves the text and becomes a fact, except in prose, where @someone stays as a mention. */
  const pick = (i: Item, from = open!.from) => {
    const el = ref.current!, keep = plain ? `@${i.key} ` : '';
    caret.current = from + keep.length;
    onChange(el.value.slice(0, from) + keep + el.value.slice(el.selectionStart)); setOpen(null); i.run();
  };
  const look = () => {
    const el = ref.current!, before = el.value.slice(0, el.selectionStart), m = /(?:^|\s)([@!#^])([^\s@!#^]*)$/.exec(before);
    setOpen(m && only.includes(m[1] as Sign) ? { sign: m[1] as Sign, q: m[2], from: before.length - m[2].length - 1 } : null); setAt(0);
  };
  const typed = () => {
    const el = ref.current!, before = el.value.slice(0, el.selectionStart), made = signs && /(?:^|\s)([@!#^])([^\s@!#^]+)\s$/.exec(before);
    // "#bug " is a choice made: a space takes it when what you typed starts a name.
    const hit = made && only.includes(made[1] as Sign) && signs(made[1] as Sign, made[2]).find((i) => [i.key, i.label].some((x) => x.toLowerCase().startsWith(made[2].toLowerCase())));
    if (hit) return pick(hit, before.length - made[2].length - 2);
    onChange(line ? el.value.replace(/\n/g, ' ') : el.value); look();
  };
  useLayoutEffect(() => { const el = ref.current!; fields.set(el, heard); return () => { fields.delete(el); }; });
  const heard = (e: KeyboardEvent) => {
    const send = (e.metaKey || e.ctrlKey) && e.key === 'Enter';
    if (found.length && !send) {
      const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (step) { setAt((on + step + found.length) % found.length); return true; }
      if (e.key === 'Enter' || e.key === 'Tab') { pick(found[on]); return true; }
      if (e.key === 'Escape') { setOpen(null); return true; }
    }
    if (send && found.length && open?.q) { pick(found[on]); setTimeout(() => sendNow.current?.(e)); }
    else if (send) onSend?.(e);
    else if (e.key === 'Escape') { if (onClose) onClose(); else ref.current!.blur(); }
    else if (line && e.key === 'Enter') { (onNext ?? onSend)?.(e); }
    else return false;
    return true;
  };
  return (
    <div className={`field ${className}`}>
      <textarea ref={ref} rows={1} value={value} placeholder={placeholder} aria-label={placeholder} onBlur={() => setOpen(null)}
        onChange={typed} onClick={look} spellCheck={!line} />
      {found.length > 0 && <div className="menu signs"><div className="items">{found.map((i, n) => (
        <div key={i.key} className={`item ${n === on ? 'on' : ''}`} onMouseDown={(e) => { e.preventDefault(); pick(i); }}><span className="icon">{i.icon}</span><span className="label">{i.label}</span>{i.hint && <span className="hint">{i.hint}</span>}</div>
      ))}</div></div>}
    </div>
  );
}

// ── Prose ── what people and agents wrote
marked.use({ gfm: true, breaks: true });
export function Prose({ children }: { children: string }) {
  const keys = use((s) => s.byKey);
  const html = useMemo(() => {
    const el = document.createElement('div');
    el.innerHTML = DOMPurify.sanitize(marked.parse(children) as string, { FORBID_TAGS: ['form', 'input', 'style'], FORBID_ATTR: ['style'] });
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), texts: Text[] = [];
    while (walk.nextNode()) if (!walk.currentNode.parentElement?.closest('a, code, pre')) texts.push(walk.currentNode as Text);
    for (const t of texts) {
      const parts = t.data.split(/(\b[A-Z][A-Z0-9]+-\d+\b)/);
      if (parts.length > 1) t.replaceWith(...parts.map((x) => { if (!keys.has(x)) return x; const a = document.createElement('a'); a.href = `/next/issue/${x}`; a.textContent = x; return a; }));
    }
    return el.innerHTML;
  }, [children, keys.size]);
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} onClick={(e) => {
    const a = (e.target as HTMLElement).closest('a'); if (!a) return;
    const to = a.getAttribute('href') ?? ''; if (to.startsWith('/next/')) { e.preventDefault(); go(to); } else a.target = '_blank';
  }} />;
}
