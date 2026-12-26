/** Who's here: asked for when the app opens, and again every half minute. */
import { changed, data, derive } from '../data.ts';
import { api } from '../server.ts';
import type { Activity } from '../types.ts';
import { byCrew, byPart, byStanding, standings, type Crew, type Floor, type Group, type Owner, type Seen, type Stand } from './stand.ts';

export const floor: Floor & { ready: boolean } = { ready: false, seen: new Map(), owners: [], crews: [], ranOut: [] };
let asked = false, tick = 0;
async function look() {
    const none = <T,>(empty: T) => () => empty, team = data.team.id;
    const [seen, crews, acts, owners] = await Promise.all([
        api<{ entries: Seen[] }>('GET', `/teams/${team}/presence`).catch(none({ entries: [] as Seen[] })),
        // A server without crews answers 404, and then there are none.
        api<Crew[]>('GET', `/teams/${team}/crews`).catch(none([] as Crew[])),
        api<(Activity & { issue_id: string })[]>('GET', `/issues/activities?team_id=${team}&limit=500`).catch(none([] as (Activity & { issue_id: string })[])),
        Promise.all(data.projects.map((p) => api<Owner[]>('GET', `/projects/${p.id}/owners`).catch(none([] as Owner[])))),
    ]);
    floor.seen = new Map(seen.entries.map((e) => [e.user_id, e]));
    floor.crews = crews; floor.owners = owners.flat();
    floor.ranOut = acts.filter((a) => a.activity_type === 'lease_expired').map((a) => ({ issue_id: a.issue_id, at: a.created_at }));
    floor.ready = true; tick++; changed();
}
export function watch() { if (asked || !data.ready) return; asked = true; void look(); setInterval(() => { if (!document.hidden) void look(); }, 30_000); }

export const everyone = (): Map<string, Stand> => derive(`crew:${tick}`, () => standings({ people: data.people.values(), issues: data.issues, comments: data.comments, needs: data.desk.filter((l) => l.part === 'needs'), floor, now: Date.now() }));
const PART = 'chaotic_next_crew_by';
export const by = { get: () => (floor.crews.length && localStorage.getItem(PART) !== 'part' ? 'crew' : 'part'), set: (v: 'crew' | 'part') => { localStorage.setItem(PART, v); changed(); } };
export const groups = (): Group[] => (!floor.crews.length && !floor.owners.length ? byStanding(everyone()) : by.get() === 'crew' ? byCrew(everyone(), floor) : byPart(everyone(), floor, data.projects));
/** Everybody once, in the order they're shown, those with something to say first in each group. */
export const inOrder = () => { const seen = new Set<string>(); return groups().flatMap((g) => g.people).filter((s) => !seen.has(s.id) && seen.add(s.id)); };
/** Those who want your eye, longest wait first. */
export const wanting = () => [...everyone().values()].filter((s) => s.is === 'asks' || s.is === 'stopped').sort((a, b) => (a.is === b.is ? (a.at ?? '').localeCompare(b.at ?? '') : a.is === 'asks' ? -1 : 1));
