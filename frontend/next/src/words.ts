/** What things are called, in one place, in the order people read them. */
import type { Issue, Kind, Priority, Status } from './types.ts';

export const STATUS: [Status, string][] = [['backlog', 'Backlog'], ['todo', 'Todo'], ['in_progress', 'In Progress'], ['in_review', 'In Review'], ['done', 'Done'], ['canceled', 'Canceled']];
export const PRIORITY: [Priority, string][] = [['no_priority', 'No priority'], ['urgent', 'Urgent'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
export const KIND: [Kind, string][] = [['task', 'Task'], ['bug', 'Bug'], ['feature', 'Feature'], ['chore', 'Chore'], ['docs', 'Docs'], ['tech_debt', 'Tech debt'], ['refactor', 'Refactor'], ['epic', 'Epic']];
export const statusName = Object.fromEntries(STATUS) as Record<Status, string>;
export const priorityName = Object.fromEntries(PRIORITY) as Record<Priority, string>;
export const kindName = Object.fromEntries(KIND) as Record<Kind, string>;
/** Lists read from what is moving to what is over. */
export const statusRank: Record<Status, number> = { in_review: 0, in_progress: 1, todo: 2, backlog: 3, done: 4, canceled: 5 };
export const priorityRank: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3, no_priority: 4 };

const MONTH = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const YEAR = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' });
export const day = (at: string) => { const d = new Date(at); return (d.getFullYear() === new Date().getFullYear() ? MONTH : YEAR).format(d); };
export function ago(at: string) {
    const s = (Date.now() - +new Date(at)) / 1000;
    if (s < 60) return 'now';
    if (s < 3600) return `${Math.floor(s / 60)}m`;
    if (s < 86400) return `${Math.floor(s / 3600)}h`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}d`;
    return day(at);
}
export const points = (n: number) => `${n} ${n === 1 ? 'point' : 'points'}`;
/** Markdown as one quiet line of text. */
export const plain = (md: string) => md.replace(/```[\s\S]*?```/g, ' ').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s*([-*>#]+|\d+\.)\s+/gm, '').replace(/[*`_]{1,3}/g, '').replace(/\s+/g, ' ').trim();

/** How well an issue answers a half-remembered phrase. 0 is not at all. */
export function match(i: Issue, words: string[]) {
    const title = i.title.toLowerCase(), key = i.identifier.toLowerCase(), body = (i.description ?? '').toLowerCase();
    let score = 0;
    for (const w of words) {
        if (key === w || key.endsWith(`-${w}`)) score += 100;
        else if (key.startsWith(w)) score += 12;
        else if (title.startsWith(w)) score += 11;
        else if (title.includes(` ${w}`)) score += 10;
        else if (title.includes(w)) score += 5;
        else if (body.includes(w)) score += 1;
        else return 0;
    }
    return score + (i.status === 'done' || i.status === 'canceled' ? 0 : 4) + 3 * Math.max(0, 1 - (Date.now() - +new Date(i.updated_at)) / 864e5 / 120);
}
