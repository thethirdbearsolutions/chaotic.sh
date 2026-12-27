/** Telling the page that something is different, and keeping what was worked out until it is. */
import { useSyncExternalStore } from 'react';

let version = 0;
const listeners = new Set<() => void>();
/** Something on the screen is different. */
export function changed() { version++; listeners.forEach((l) => l()); }
export const useData = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => version);
/** The data itself is different, so what was worked out from it no longer holds. */
export function learned() { derived.clear(); changed(); }
const derived = new Map<string, unknown>();
/** Something worked out from the data, kept until the data changes. */
export function derive<T>(key: string, make: () => T): T {
    if (!derived.has(key)) derived.set(key, make());
    return derived.get(key) as T;
}
/** Wait for something on this page to come true, but not for ever. */
export const until = (yes: () => boolean, ms: number) => new Promise<boolean>((ok) => {
    const over = (is: boolean) => { listeners.delete(look); clearTimeout(t); ok(is); }, look = () => { if (yes()) over(true); }, t = setTimeout(() => over(yes()), ms);
    listeners.add(look); look();
});
export function groupBy<T>(all: Iterable<T>, key: (x: T) => string | null) {
    const by = new Map<string, T[]>();
    for (const x of all) { const k = key(x); if (k) (by.get(k) ?? by.set(k, []).get(k)!).push(x); }
    return by;
}
