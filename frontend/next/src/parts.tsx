// The few parts everything is made of: Icon, Face, Cap, Row, Field.
import { createEffect, For, type JSX, onMount, Show } from 'solid-js';
import { data, person } from './store';
import type { Priority, Status } from './types';

const ring = (inner: JSX.Element, cls: string, dash?: string) => (
  <svg class={`icon ${cls}`} viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.6" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray={dash} />{inner}</svg>
);
const pie = (share: number) => <circle cx="7" cy="7" r="1.9" fill="none" stroke="currentColor" stroke-width="3.8" stroke-dasharray={`${share * 11.94} 12`} transform="rotate(-90 7 7)" />;
const full = (path: string, cls: string) => <svg class={`icon ${cls}`} viewBox="0 0 14 14"><circle cx="7" cy="7" r="6.3" fill="currentColor" /><path d={path} fill="none" stroke="var(--ground)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" /></svg>;

export function StatusIcon(p: { s: Status }) {
  return <>{(() => {
    switch (p.s) {
      case 'backlog': return ring(null, 's-backlog', '1.6 1.9');
      case 'todo': return ring(null, 's-todo');
      case 'in_progress': return ring(pie(0.5), 's-progress');
      case 'in_review': return ring(pie(0.78), 's-review');
      case 'done': return full('M4.4 7.2 6.3 9l3.4-3.8', 's-done');
      default: return full('M5 5l4 4M9 5 5 9', 's-canceled');
    }
  })()}</>;
}
export function PriorityIcon(p: { p: Priority }) {
  const n = () => ({ urgent: 4, high: 3, medium: 2, low: 1, no_priority: 0 })[p.p];
  return (
    <svg class={`icon p-${p.p}`} viewBox="0 0 14 14">
      <Show when={n() < 4} fallback={<><rect x="1" y="1" width="12" height="12" rx="3" fill="currentColor" /><path d="M7 4v3.6M7 10v.01" stroke="var(--ground)" stroke-width="1.8" stroke-linecap="round" /></>}>
        <Show when={n()} fallback={<path d="M2.5 7h1.6M6.2 7h1.6M9.9 7h1.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity=".6" />}>
          <For each={[0, 1, 2]}>{(i) => <rect x={1.5 + i * 4} y={8.5 - i * 3} width="3" height={4 + i * 3} rx="1" fill="currentColor" opacity={i < n() ? 1 : 0.28} />}</For>
        </Show>
      </Show>
    </svg>
  );
}
/** Someone: round for a person, square for an agent. */
export function Face(p: { id: string | null; name?: string | null }) {
  const who = () => person(p.id), name = () => who()?.name ?? p.name ?? '';
  const hue = () => (40 + Math.max(0, data.people.findIndex((x) => x.user_id === p.id)) * 137.5) % 360;
  return <span class="face" classList={{ agent: who()?.is_agent, none: !name() }} style={{ '--hue': hue() }} title={name() || 'Nobody'}>{name().slice(0, 1)}</span>;
}
export const Cap = (p: { k: string }) => <kbd>{p.k}</kbd>;

/** The one row: a ticket, something asked of you, a line of the box, a part of a ticket. */
export function Row(p: {
  lead?: JSX.Element; id?: string; title: JSX.Element; tail?: JSX.Element; cap?: string; on?: boolean; picked?: boolean; quiet?: boolean; part?: string;
  onPress: (e: MouseEvent) => void; onEnter?: () => void; onMenu?: () => void; onPick?: (e: MouseEvent) => void; onHover?: () => void;
}) {
  return (
    <div class="row" classList={{ on: p.on, picked: p.picked, quiet: p.quiet }} data-part={p.part} onMouseDown={(e) => e.button === 0 && e.preventDefault()}
      onClick={p.onPress} onDblClick={p.onEnter} onMouseMove={p.onHover} onContextMenu={(e) => { if (p.onMenu) { e.preventDefault(); p.onMenu(); } }}>
      <Show when={p.onPick}><button class="tick" tabindex="-1" aria-label="Pick" onClick={(e) => { e.stopPropagation(); p.onPick!(e); }} /></Show>
      <span class="lead">{p.lead}</span>
      <Show when={p.id}><span class="id">{p.id}</span></Show>
      <span class="title">{p.title}</span>
      <Show when={p.tail}><span class="tail">{p.tail}</span></Show>
      <Show when={p.cap}><Cap k={p.cap!} /></Show>
    </div>
  );
}

/** The one field. It grows with what's in it and takes the keyboard the moment it's there. */
export function Field(p: { value: string; label: string; class?: string; onInput: (v: string) => void; onKey: (e: KeyboardEvent, el: HTMLTextAreaElement) => void; one?: boolean; el?: (el: HTMLTextAreaElement) => void; lazy?: boolean }) {
  let el!: HTMLTextAreaElement;
  const fitIt = () => { if (p.one) return; el.style.height = '0'; el.style.height = el.scrollHeight + 'px'; };
  createEffect(() => { if (el.value !== p.value) el.value = p.value; fitIt(); });
  onMount(() => { p.el?.(el); if (!p.lazy) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
  return <textarea ref={el} rows="1" class={`field ${p.class ?? ''}`} aria-label={p.label} placeholder={p.label} spellcheck={false} onInput={() => { p.onInput(el.value); fitIt(); }} onKeyDown={(e) => p.onKey(e, el)} />;
}

export function ago(iso: string): string {
  const s = (Date.now() - +new Date(iso)) / 1000;
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
