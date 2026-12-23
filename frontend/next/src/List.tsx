// The issue list. It holds still: a ticket keeps its place while you work,
// whatever changes, until you tidy (.) or look at something else.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { changeKeys, openIssue, setSubject, signItems, getSubject } from './actions';
import type { Issue, Project, Status } from './api';
import { isFresh } from './desk';
import { useKeys } from './keys';
import { Button, Face, Field, Icon, Key, PRIORITY, PriorityMark, Row, STATUS, StatusMark, ago, count, nameOf, type Sign, KIND } from './parts';
import { go, now, use, wantThread, type Fields } from './store';

const H = 32;
export const VIEWS = [['open', 'Open'], ['mine', 'You asked for'], ['all', 'Everything']] as const;
type View = (typeof VIEWS)[number][0] | 'new';
interface Place { view: View; text: string; tags: Tag[]; order: string[]; heads: Map<string, string>; at: string; top: number; picked: Set<string>; stamp: string }
interface Tag { name: string; test: Fields }
const places = new Map<string, Place>();
let lastList: string[] = [];
/** The list a ticket was opened from, so j and k go on through it. */
export const readTo = (id: string) => places.forEach((p) => { if (p.order === lastPlace) p.at = id; });
let lastPlace: string[] = [];
export const around = (id: string) => { const list = lastList.includes(id) ? lastList : []; return { list, at: list.indexOf(id) }; };

const STATUS_ORDER: Status[] = ['in_review', 'in_progress', 'todo', 'backlog', 'done', 'canceled'], PRI = ['urgent', 'high', 'medium', 'low', 'no_priority'];
function arrange(project: string | null, view: View, text: string, tags: Tag[]) {
  const s = now(), words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const passes = (i: Issue) => (!project || i.project_id === project) && i.issue_type !== 'epic'
    && (view === 'all' || (i.status !== 'done' && i.status !== 'canceled')) && (view !== 'new' || isFresh(s, i))
    && (view !== 'mine' || i.creator_id === s.me)
    && tags.every(({ test: t }) => (t.labels ? i.labels.some((l) => l.id === t.labels![0].id) : Object.entries(t).every(([k, v]) => i[k as keyof Issue] === v)))
    && words.every((w) => i.title.toLowerCase().includes(w) || i.identifier.toLowerCase().includes(w) || STATUS[i.status].toLowerCase().startsWith(w) || nameOf(i.assignee_id).toLowerCase().startsWith(w));
  const list = [...s.issues.values()].filter(passes);
  list.sort((a, b) => view === 'new' ? b.created_at.localeCompare(a.created_at)
    : STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || (a.status === 'done' ? (b.completed_at ?? b.updated_at).localeCompare(a.completed_at ?? a.updated_at) : PRI.indexOf(a.priority) - PRI.indexOf(b.priority) || b.created_at.localeCompare(a.created_at)));
  const heads = new Map<string, string>();
  if (view === 'new') { if (list[0]) heads.set(list[0].id, 'Filed since you last looked'); }
  else list.forEach((i, n) => { if (n === 0 || list[n - 1].status !== i.status) heads.set(i.id, STATUS[i.status]); });
  return { order: list.map((i) => i.id), heads };
}

export function List({ project }: { project: Project | null }) {
  const issues = use((s) => s.issues), loadedAll = use((s) => s.loadedAll), [, redraw] = useState(0);
  const pid = project?.id ?? null, home = pid ?? 'new';
  let p = places.get(home);
  if (!p) places.set(home, (p = { view: project ? 'open' : 'new', text: '', tags: [], order: [], heads: new Map(), at: '', top: 0, picked: new Set(), stamp: '' }));
  const place = p, set = (x: Partial<Place>) => { Object.assign(place, x); redraw((n) => n + 1); };
  const stamp = `${place.view}|${place.text}|${place.tags.map((t) => t.name)}|${place.view === 'all' && loadedAll}`;
  if (stamp !== place.stamp) Object.assign(place, arrange(pid, place.view, place.text, place.tags), { stamp });
  const order = place.order.filter((id) => issues.has(id));
  const fresh = useMemo(() => { const now_ = arrange(pid, place.view, place.text, place.tags).order; const same = now_.length === order.length && now_.every((x, i) => x === order[i]); return same ? 0 : Math.max(1, now_.filter((x, i) => x !== order[i] && !order.includes(x)).length); }, [issues, stamp, place.order]);
  const at = Math.max(0, order.indexOf(place.at)), curId = order[at], picked = [...place.picked].filter((i) => issues.has(i));
  const targets = () => (picked.length ? picked : curId ? [curId] : []);
  lastList = order; lastPlace = place.order;

  // Rows and headings are one height, so where things are is arithmetic.
  const lines = useMemo(() => { const out: { head?: string; id: string; n: number }[] = []; order.forEach((id, n) => { const h = place.heads.get(id); if (h) out.push({ head: h, id, n: -1 }); out.push({ id, n }); }); return out; }, [place.order, order.length]);
  const box = useRef<HTMLDivElement>(null), [top, setTop] = useState(place.top), [tall, setTall] = useState(innerHeight);
  const reveal = (n: number) => { const el = box.current!, y = lines.findIndex((l) => l.n === n) * H; const first = n === 0 ? 0 : y - H; if (first < el.scrollTop) el.scrollTop = first; else if (y + H * 2 > el.scrollTop + el.clientHeight) el.scrollTop = y + H * 2 - el.clientHeight; };
  useLayoutEffect(() => { const el = box.current!; el.scrollTop = place.top; setTall(el.clientHeight); const r = new ResizeObserver(() => setTall(el.clientHeight)); r.observe(el); return () => r.disconnect(); }, [stamp]);
  useLayoutEffect(() => { if (place.at) reveal(at); }, []);
  const move = (n: number, grow = false) => {
    const to = Math.max(0, Math.min(order.length - 1, n));
    if (grow) { const s = new Set(place.picked); if (s.has(order[to]) && s.has(curId) && to !== at) s.delete(curId); else { s.add(curId); s.add(order[to]); } place.picked = s; }
    set({ at: order[to] }); reveal(to); if (order[to + 1]) wantThread(order[to]);
  };
  const toggle = (id: string) => { const s = new Set(place.picked); if (!s.delete(id)) s.add(id); set({ picked: s }); };
  const open = (id: string) => { set({ at: id }); openIssue(id); };
  const view = (v: View) => { place.top = 0; set({ view: v, at: '', picked: new Set() }); };
  const [filtering, setFiltering] = useState(false), filtered = !!(place.text || place.tags.length);
  const clear = () => { place.top = 0; set({ text: '', tags: [] }); setFiltering(false); };
  useKeys({
    down: () => move(at + 1), up: () => move(at - 1), more: () => move(at + 1, true), less: () => move(at - 1, true), open: () => curId && open(curId), select: () => curId && toggle(curId),
    all: () => set({ picked: new Set(place.picked.size === order.length ? [] : order) }), filter: () => setFiltering(true), tidy: () => { place.stamp = ''; set({}); },
    back: () => (picked.length ? set({ picked: new Set() }) : filtered ? clear() : go('/next')), ...changeKeys(targets),
  }, { any: (e) => { const v = VIEWS[+e.key - 1]; if (!v || !project || e.metaKey || e.ctrlKey || (e.target as HTMLElement).matches('input, textarea')) return false; view(v[0]); return true; } });
  setSubject(() => ({ ids: targets(), label: picked.length > 1 ? count(picked.length, 'ticket') : curId ? `${issues.get(targets()[0])!.identifier} ${issues.get(targets()[0])!.title}` : '' }));
  const addTag = (test: Fields) => {
    const t = test.assignee_id ? nameOf(test.assignee_id) : test.priority ? PRIORITY[test.priority] : test.issue_type ? KIND[test.issue_type] : test.parent_id ? now().issues.get(test.parent_id)!.title : test.labels![0].name;
    place.top = 0; set({ tags: [...place.tags, { name: t, test }], at: '' });
  };
  const from = Math.max(0, Math.floor(top / H) - 8), shown = lines.slice(from, from + Math.ceil(tall / H) + 16);
  return (
    <div className="list">
      <header className="bar"><h1>{project?.name ?? 'Newly filed'}</h1>
        {project ? <nav className="views">{VIEWS.map(([v, name], i) => <button key={v} className={v === place.view ? 'on' : ''} onClick={() => view(v)}>{name}<Key k={`${i + 1}`} /></button>)}</nav> : <span className="quiet">by agents and people, across every project</span>}
        <span className="gap" />
        {fresh > 0 && <button className="link quiet" onClick={() => { place.stamp = ''; set({}); }}>Things have moved <Key k="tidy" /></button>}
        <div className={`filter ${filtering || filtered ? 'on' : ''}`} onClick={() => setFiltering(true)}><Icon is="find" />
          {place.tags.map((t, i) => <button key={i} className="tag" onClick={() => set({ tags: place.tags.filter((_, n) => n !== i) })}>{t.name} ×</button>)}
          {filtering ? <Field auto line only={['@', '!', '#', '^']} signs={(g: Sign, q) => signItems(addTag, pid ?? undefined)(g, q)} value={place.text} onChange={(text) => { place.top = 0; set({ text, at: '' }); }} placeholder="Words, or @who !priority #type ^epic" onNext={() => setFiltering(false)} onClose={() => { if (place.text) set({ text: '' }); setFiltering(false); }} />
            : <span className="quiet">{place.text || (filtered ? '' : 'Filter')}</span>}
          {!filtering && (filtered ? <Key k="back" /> : <Key k="filter" />)}</div>
        <span className="n">{order.length.toLocaleString()}</span>
      </header>
      <div className="scroll" ref={box} role="listbox" aria-multiselectable aria-label={project?.name ?? 'Newly filed'} onScroll={(e) => { place.top = e.currentTarget.scrollTop; setTop(e.currentTarget.scrollTop); }}>
        {!order.length && <div className="clear"><b>{filtered ? 'Nothing matches' : place.view === 'new' ? 'Nothing new' : 'Nothing here'}</b><span>{filtered ? <Button k="back" onClick={clear}>Clear the filter</Button> : place.view === 'new' ? 'Everything filed since you last looked has been sorted.' : ''}</span></div>}
        <div style={{ height: lines.length * H + 72, position: 'relative' }}>
          {shown.map((l, i) => { const style = { transform: `translateY(${(from + i) * H}px)` }; if (l.head) return <div className="group" key={`h${l.id}`} style={style}>{l.head}</div>;
            const t = issues.get(l.id)!, epic = t.parent_id ? issues.get(t.parent_id) : undefined;
            return <Row key={l.id} style={style} on={l.n === at} picked={place.picked.has(l.id)} dim={t.status === 'done' || t.status === 'canceled'} onPick={() => toggle(l.id)}
              onClick={(e) => (e.metaKey || e.ctrlKey ? toggle(l.id) : open(l.id))} lead={<PriorityMark is={t.priority} />} id={t.identifier} mark={<StatusMark is={t.status} />} title={t.title}
              end={<>{t.labels.map((x) => <span className="label" key={x.id}><i className="dot" style={{ background: x.color }} />{x.name}</span>)}{t.issue_type === 'bug' && <span className="label"><i className="dot bug" />Bug</span>}{place.view === 'new' && <span className="by"><Face id={t.creator_id} />{nameOf(t.creator_id)}</span>}{epic && <span className="epic">{epic.title}</span>}<span className="pts">{t.estimate ?? ''}</span><time>{ago(place.view === 'all' && t.completed_at ? t.completed_at : t.created_at)}</time><Face id={t.assignee_id} /></>} />; })}
        </div>
      </div>
      {picked.length > 0 && <div className="picked-bar"><b>{count(picked.length, 'ticket')}</b><Button k="status" onClick={() => changeKeys(targets).status()}>Status</Button><Button k="priority" onClick={() => changeKeys(targets).priority()}>Priority</Button><Button k="owner" onClick={() => changeKeys(targets).owner()}>Owner</Button><Button k="epic" onClick={() => changeKeys(targets).epic()}>Epic</Button><Button k="command" onClick={() => void getSubject()}>Anything</Button><Button k="back" onClick={() => set({ picked: new Set() })}>Done</Button></div>}
    </div>
  );
}
