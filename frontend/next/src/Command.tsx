// One box for doing and finding. It starts from what you are looking at.
import { useMemo, useRef, useState } from 'react';
import { FACETS, choose, first, getSubject, openIssue, over, spelledOut } from './actions';
import { get, type Issue } from './api';
import { crew, doing } from './desk';
import { KEYS, type KeyId } from './keys';
import { Face, Icon, Menu, StatusMark, score, type Item } from './parts';
import { go, lastChange, now, undo } from './store';

/** Open and lately touched tickets are the ones you half remember. */
const likely = (i: Issue, q: string) => { const n = score(`${i.title} ${i.identifier}`, q); return n && n + (i.status === 'done' || i.status === 'canceled' ? 0 : 1) + (Date.now() - Date.parse(i.updated_at) < 3 * 864e5 ? 3 : 0); };
const place = (key: string, label: string, icon: Item['icon'], to: string, k?: KeyId, also = ''): Item => ({ key, label, icon, k, also, group: 'Go to', run: () => go(to) });
export const theme = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('chaotic_next_theme', t); };
export const currentProject = () => { const s = now(), m = /^\/next\/(?:issue\/)?([a-z0-9]+)/i.exec(s.path); return s.projects.find((p) => p.key.toLowerCase() === m?.[1].toLowerCase()) ?? s.projects.find((p) => p.id === localStorage.getItem('chaotic_next_project')) ?? s.projects[0]; };

/** The server finds one phrase; people remember scattered words. Ask for the longest, keep what has them all. */
async function inside(q: string) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), longest = [...words].sort((a, b) => b.length - a.length)[0];
  const list = await get<Issue[]>(`/issues/search?team_id=${now().team}&limit=200&q=${encodeURIComponent(longest)}`);
  return list.filter((i) => { const t = `${i.title} ${i.description ?? ''}`.toLowerCase(); return words.every((w) => t.includes(w)); }).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** When nothing has every word: the tickets sharing the rarest of them, however you ended it. */
function roughly(q: string): Issue[] {
  const all = [...now().issues.values()], flat = (x: string) => x.toLowerCase().replace(/[-'’]/g, '');
  const texts = all.map((i) => flat(`${i.title} ${i.description ?? ''} ${i.labels.map((l) => l.name).join(' ')}`)), scores = new Float64Array(all.length);
  for (const w of flat(q).split(/\s+/).filter((x) => x.length > 2)) {
    const stem = w.length > 5 ? w.slice(0, -2) : w, hits = texts.flatMap((t, n) => (t.includes(stem) ? [n] : []));
    for (const n of hits) scores[n] += Math.log(all.length / hits.length);
  }
  return all.map((i, n) => [scores[n] * (i.status === 'done' || i.status === 'canceled' ? 0.8 : 1) + (scores[n] ? { urgent: 1, high: 0.6, medium: 0.2, low: 0, no_priority: 0 }[i.priority] : 0), i] as const).filter(([n]) => n > 1).sort((a, b) => b[0] - a[0]).slice(0, 7).map(([, i]) => i);
}

export function Command({ close }: { close: () => void }) {
  const subject = useRef(getSubject()).current, [found, setFound] = useState<Issue[]>([]), timer = useRef(0), one = subject.ids.length === 1 ? subject.ids[0] : null;
  const fixed = useMemo(() => {
    const s = now(), here = subject.label;
    const about: Item[] = [
      ...(subject.answers ?? []).map((a) => ({ ...a, group: here })),
      ...(subject.ids.length ? FACETS.map((f) => ({ key: f.k, label: `${f.name}…`, icon: f.icon, k: f.k as KeyId, group: here, run: () => choose(f.k, subject.ids) })) : []),
      ...(one ? [{ key: 'first', label: 'Do this first…', also: 'stop steer redirect', icon: <Icon is="stop" />, k: 'first' as KeyId, group: here, run: () => first(one) }, { key: 'copy', label: 'Copy link', icon: <Icon is="tag" />, group: here, run: () => void navigator.clipboard.writeText(`${location.origin}/next/issue/${s.issues.get(one)!.identifier}`) }] : []),
    ];
    const p = currentProject(), places: Item[] = [
      place('desk', 'Desk', <Icon is="desk" />, '/next', 'desk', 'home inbox needs me'),
      place('new', 'Newly filed', <Icon is="away" />, '/next/new', 'fresh', 'triage sort new'),
      ...s.projects.flatMap((x) => [place(x.key, x.name, <i className="dot" style={{ background: x.color }} />, `/next/${x.key.toLowerCase()}`, x === p ? 'issues' : undefined, 'issues project'), place(`${x.key}h`, `How ${x.name} is going`, <Icon is="going" />, `/next/${x.key.toLowerCase()}/going`, x === p ? 'going' : undefined, 'sprint report drift')]),
    ];
    const agents: Item[] = crew(s).map((a) => { const d = doing(s, a.user_id); return { key: a.user_id, label: a.name, also: a.tagline ?? '', icon: <Face id={a.user_id} />, hint: d ? `on ${d.identifier} ${d.title}` : 'free', group: 'Agents', run: () => d && openIssue(d.id) }; });
    const does: Item[] = [
      { key: 'new', label: 'New ticket', icon: <Icon is="plus" />, k: 'create', group: 'Do', run: () => over({ compose: '' }) }, { key: 'undo', label: lastChange() ? `Undo: ${lastChange()}` : 'Undo', icon: <Icon is="undo" />, k: 'undo', group: 'Do', run: undo },
      { key: 'theme', label: 'Switch light and dark', icon: <Icon is="theme" />, group: 'Do', run: theme }, { key: 'help', label: KEYS.help[1], icon: <Icon is="words" />, k: 'help', group: 'Do', run: () => over({ help: true }) },
      { key: 'old', label: 'Open the current app', icon: <Icon is="arrow" />, group: 'Do', run: () => void (location.href = '/') },
    ];
    return { about, spelled: spelledOut(subject.ids).map((i) => ({ ...i, group: here })), places, agents, does };
  }, []);
  const best = (list: Item[], q: string, n: number) => list.map((i) => [score(`${i.label} ${i.also ?? ''}`, q), i] as const).filter(([x]) => x > 0).sort((a, b) => b[0] - a[0]).slice(0, n).map(([, i]) => i);
  const items = (q: string): Item[] => {
    if (!q.trim()) return [...fixed.about, ...fixed.places, ...fixed.does];
    const seen = new Set<string>(), ticket = (group: string) => (i: Issue): Item => { seen.add(i.id); return { key: i.id, label: i.title, icon: <StatusMark is={i.status} />, hint: i.identifier, group, run: () => openIssue(i.id) }; };
    const exact = now().byKey.get(q.trim().toUpperCase());
    const near = [...now().issues.values()].map((i) => [likely(i, q), i] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0] || b[1].updated_at.localeCompare(a[1].updated_at)).slice(0, 8).map(([, i]) => i);
    // Things to do come first only when the words start one; otherwise you are looking for something.
    const acts = [...best(fixed.about, q, 3), ...best(fixed.spelled, q, 5)].filter((i) => score(`${i.label} ${i.also ?? ''}`, q) >= 3);
    const list = [...(exact ? [ticket('Ticket')(now().issues.get(exact)!)] : []), ...acts, ...best(fixed.places, q, 4), ...best(fixed.agents, q, 3), ...near.filter((i) => i.id !== exact).map(ticket('Tickets')), ...found.filter((i) => !seen.has(i.id)).slice(0, 6).map(ticket('Mentioned inside')), ...best(fixed.does, q, 3)];
    return list.length || q.trim().length < 3 ? list : roughly(q).map(ticket('Nothing has all those words. Closest'));
  };
  const look = (q: string) => { clearTimeout(timer.current); setFound([]); if (q.trim().length > 2) timer.current = window.setTimeout(() => inside(q).then(setFound, () => {}), 120); };
  return <Menu big items={items} placeholder={subject.ids.length ? 'Do something to this, or find anything' : 'Do or find anything'} onQuery={look} close={close} empty="Nothing like that" />;
}
