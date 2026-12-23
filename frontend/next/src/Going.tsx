// How a project is going: did the work go where you asked, is the sprint
// all right, and what is in the way. A preview on the desk; a place on its own.
import { useMemo, useRef, useState } from 'react';
import { changeKeys, openIssue, setSubject } from './actions';
import type { Issue, Project } from './api';
import { desk, lastTouched, reportOn } from './desk';
import { useKeys } from './keys';
import { Face, Group, Icon, PriorityMark, Row, StatusMark, ago, count, nameOf, useList } from './parts';
import { back, now, use } from './store';
import { when } from './Desk';

const kept = new Map<string, number>();
export function Going({ project, still }: { project: Project; still?: boolean }) {
  const s = use((x) => x), r = useMemo(() => reportOn(s, project.id, s.since), [s, project.id]), sprint = s.sprints.get(project.id);
  const way = useMemo(() => {
    const out: { issue: Issue; why: string }[] = [], d = desk(s);
    for (const a of [...d.needs, ...d.look]) if ('issue' in a && a.issue.project_id === project.id) {
      const w = a.kind === 'quiet' ? `${nameOf(a.who)} has gone quiet for ${ago(lastTouched(s, a.issue))}` : a.kind === 'approve' ? 'waits for your yes' : a.kind === 'question' ? 'waits for your answer' : a.kind === 'untouched' ? 'urgent, and nobody has it' : '';
      if (w) out.push({ issue: a.issue, why: w });
    }
    for (const id of s.blocked) { const i = s.issues.get(id); if (i?.project_id === project.id && !out.some((o) => o.issue.id === id) && i.sprint_id === sprint?.id) out.push({ issue: i, why: 'waits for another ticket' }); }
    return out;
  }, [s, project.id]);
  const unstarted = r.unstarted.filter((i) => !way.some((w) => w.issue.id === i.id));
  const some = still ? 6 : 200, rows: Issue[] = [...way.map((w) => w.issue), ...r.goals.map((g) => g.epic), ...unstarted, ...r.unasked.slice(0, some)];
  const [at, setAt_] = useState(kept.get(project.id) ?? 0), cur = rows[Math.min(at, rows.length - 1)];
  const setAt = (n: number) => { kept.set(project.id, n); setAt_(n); };
  const top = useRef<HTMLDivElement>(null);
  useList(rows.length, at, (n) => { setAt(n); if (n === 0) top.current?.scrollIntoView(); }, still);
  useKeys({ open: () => cur && openIssue(cur.id), back: () => back('/next'), ...changeKeys(() => (cur ? [cur.id] : [])) }, { off: still });
  if (!still) setSubject(() => ({ ids: cur ? [cur.id] : [], label: cur ? `${cur.identifier} ${cur.title}` : '' }));
  let n = -1;
  const row = (i: Issue, more: Partial<Parameters<typeof Row>[0]>) => { const k = ++n; return <Row key={`${k}${i.id}`} id={i.identifier} mark={<StatusMark is={i.status} />} title={i.title} on={!still && k === at} onClick={() => (still ? openIssue(i.id) : (setAt(k), openIssue(i.id)))} {...more} />; };
  const drift = r.finished.length >= 4 && r.unasked.length > r.asked.length, left = sprint?.budget ? sprint.budget - sprint.points_spent : null;
  return (
    <div className="going" ref={top}>
      <h2>{r.finished.length === 0 ? `Nothing finished in ${project.name} since ${when(s.since)}` : drift ? `Most of what got finished in ${project.name} wasn't asked for` : `${project.name} is working on what you asked for`}</h2>
      {r.finished.length > 0 && <>
        <div className="split" role="img" aria-label={`${r.asked.length} asked for, ${r.unasked.length} not`}><i className="asked" style={{ flexGrow: r.asked.length }} /><i className={drift ? 'not warn' : 'not'} style={{ flexGrow: r.unasked.length }} /></div>
        <p className="key"><span><i className="asked" />{r.asked.length} asked for</span><span><i className={drift ? 'not warn' : 'not'} />{r.unasked.length} agents found for themselves</span><span className="quiet">{count(r.finished.length, 'ticket')}, {count(r.points, 'point')}, since {when(s.since)}</span></p>
      </>}
      {!still && <p className="quiet small">Asked for means a person filed it, or a person made the epic it belongs to.</p>}
      {sprint && <p className="sprint"><b>{sprint.name}</b>{sprint.budget ? <><span className="meter"><i className={left! < 0 ? 'warn' : ''} style={{ width: `${Math.min(100, (100 * sprint.points_spent) / sprint.budget)}%` }} /></span>{sprint.points_spent} of {count(sprint.budget, 'point')} spent{left! < 0 ? '. It has to close before anything else can finish.' : `, ${left} to go. ${way.length ? `${count(way.length, 'thing')} in the way.` : 'Nothing is in the way.'}`}</> : `${count(sprint.points_spent, 'point')} spent, no limit`}</p>}
      {way.length > 0 && <><Group n={way.length}>In the way</Group>{way.map((w) => row(w.issue, { end: <><span className="warn">{w.why}</span><Face id={w.issue.assignee_id} /></> }))}</>}
      {r.goals.length > 0 && <><Group>What you asked for</Group>{r.goals.map((g) => row(g.epic, { mark: <Icon is="epic" />, end: <>{g.done > 0 && `${g.done} finished`}{g.done > 0 && g.doing > 0 && ', '}{g.doing > 0 && `${g.doing} under way`}</> }))}</>}
      {unstarted.length > 0 && <><Group n={unstarted.length}>You asked, and nobody has started</Group>{unstarted.map((i) => row(i, { mark: <PriorityMark is={i.priority} />, end: ago(i.created_at) }))}</>}
      {r.unasked.length > 0 && <><Group n={r.unasked.length}>What agents found for themselves</Group>{r.unasked.slice(0, some).map((i) => row(i, { end: <Face id={i.assignee_id} /> }))}</>}
      {!still && r.asked.length > 0 && now().loadedAll && <><Group n={r.asked.length}>Finished, as asked</Group>{r.asked.map((i) => <Row key={i.id} id={i.identifier} mark={<StatusMark is={i.status} />} title={i.title} end={<Face id={i.assignee_id} />} onClick={() => openIssue(i.id)} />)}</>}
    </div>
  );
}
