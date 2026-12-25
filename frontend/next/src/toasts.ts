/** The line at the bottom that says what just happened. */
import { changed } from './redraw.ts';

export interface Toast { id: string; text: string; detail?: string; /** What it is that was undone. */ was?: string; bad?: boolean; undo?: boolean; /** Tickets it's about, to go on with. */ these?: string[] }
export const toasts: Toast[] = [];
const fading = new Map<string, number>();

export function toast(text: string, more: Partial<Omit<Toast, 'text'>> = {}) {
    const t: Toast = { id: String(Math.random()), text, ...more };
    // One piece of news at a time; a refusal stays until it has been read.
    for (const old of [...toasts]) if (old.id === t.id || !old.bad) toasts.splice(toasts.indexOf(old), 1);
    toasts.push(t); changed();
    clearTimeout(fading.get(t.id));
    fading.set(t.id, window.setTimeout(() => dismiss(t.id), t.these ? 30_000 : t.bad ? 9000 : 5000));
    return t.id;
}

export function dismiss(id: string) { fading.delete(id); const at = toasts.findIndex((t) => t.id === id); if (at >= 0) { toasts.splice(at, 1); changed(); } }
