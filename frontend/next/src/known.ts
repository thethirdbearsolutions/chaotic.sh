import type { Activity, Comment, Entry, Issue, Person, Principal } from './types.ts';

export type Known = Pick<Person, 'name' | 'is_agent' | 'owner_name'> & { session?: boolean };

/**
 * Everybody there's a name for. The roster comes first, and leaves out who has
 * gone and agents nobody has used for a week. What they did still says who they
 * were, so they're found there. Only for showing: pickers go by the roster.
 */
export function everybody(people: ReadonlyMap<string, Person>, from: { issues: Iterable<Issue>; comments: Iterable<Comment>; activity: Iterable<Activity[]>; entries: Iterable<Entry> }): Map<string, Known> {
    const all = new Map<string, Known>();
    const add = (p?: Principal | null) => { if (p && !all.has(p.id)) all.set(p.id, { name: p.name, is_agent: p.is_agent, owner_name: p.owner_name ?? null, session: p.kind === 'session' }); };
    for (const [id, p] of people) all.set(id, { name: p.name, is_agent: p.is_agent, owner_name: p.owner_name, session: p.kind === 'session' });
    for (const i of from.issues) { add(i.assignee); add(i.creator); }
    for (const c of from.comments) add(c.author);
    for (const list of from.activity) for (const a of list) add(a.user);
    for (const e of from.entries) add(e.source_user);
    return all;
}
/** As a tooltip says it, in the words of today's app. */
export const called = (p: Known) => p.is_agent ? `${p.name} (${p.session ? 'session' : 'agent'}${p.owner_name ? ` of ${p.owner_name}` : ''})` : p.name;
