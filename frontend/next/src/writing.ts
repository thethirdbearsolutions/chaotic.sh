// What's being written, and where. One thing at a time; drafts are kept.
import { createSignal } from 'solid-js';
import { data, decide, edit, editComment, person, say } from './store';
import type { Ask, Comment } from './types';

export interface Writing { kind: 'say' | 'no' | 'body' | 'title' | 'comment'; issue: string; ask?: Ask; comment?: Comment }
export const [writing, setWriting] = createSignal<Writing | null>(null);
const slot = (w: Writing) => `next_draft:${w.kind}:${w.comment?.id ?? w.issue}`;
export const draft = (w: Writing) => localStorage.getItem(slot(w)) ?? (w.kind === 'body' ? data.issues[w.issue].description ?? '' : w.kind === 'title' ? data.issues[w.issue].title : w.comment?.content ?? '');
export const keepDraft = (w: Writing, text: string) => localStorage.setItem(slot(w), text);
export const startWriting = (w: Writing) => setWriting(w);
export const stopWriting = () => setWriting(null);

/** Who you'd hand it back to: whoever asked, if the ticket is yours. */
export function backTo(w: Writing): string | undefined {
  if (w.kind !== 'say' || data.issues[w.issue]?.assignee_id !== data.me.id) return;
  const who = w.ask?.whoId ?? [...(data.threads[w.issue]?.comments ?? [])].reverse().find((c) => c.author_id && c.author_id !== data.me.id)?.author_id;
  return who && who !== data.me.id && person(who) ? who : undefined;
}
export function send(w: Writing, raw: string, handBack = false) {
  const text = raw.trim(), key = slot(w);
  const again = () => { localStorage.setItem(key, raw); setWriting(w); };
  if (!text && w.kind !== 'body') return;
  localStorage.removeItem(key);
  stopWriting();
  if (w.kind === 'body') edit(w.issue, { description: text });
  else if (w.kind === 'title') edit(w.issue, { title: text });
  else if (w.kind === 'comment') editComment(w.comment!, text);
  else if (w.kind === 'no') decide(w.ask!, false, text, again);
  else say(w.issue, text, { ask: w.ask?.kind === 'mention' ? w.ask : undefined, handBack: handBack ? backTo(w) : undefined, back: again });
}
