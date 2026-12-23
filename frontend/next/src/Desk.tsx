// The front door. Left: what needs you, what is worth a look, what happened.
// Right: the one you are on, with everything you need to answer it.
import { useEffect, useMemo, useState } from 'react';
import { answer, answerKeys, answers, changeKeys, first, openIssue, setSubject, steerable, why, type Verb } from './actions';
import { desk, type Ask, type Desk as DeskT } from './desk';
import { Thread } from './Issue';
import { useKeys } from './keys';
import { Going } from './Going';
import { Button, Face, Field, Group, Icon, Key, Prose, Row, StatusMark, ago, count, nameOf, useList, type IconName } from './parts';
import { go, now, set, use, wantThread } from './store';
import { mentions } from './Issue';

let place = { key: '', at: 0 }; // kept while you are elsewhere
export const useDesk = () => { const s = use((x) => x); return useMemo(() => desk(s), [s]); };
const ICON: Record<Ask['kind'], IconName> = { approve: 'yes', question: 'words', todo: 'person', sprint: 'sprint', quiet: 'sprint', untouched: 'stop', going: 'going', filed: 'plus', skip: 'skip' };
const HEADS: [keyof DeskT, string][] = [['needs', 'Needs you'], ['look', 'Worth a look'], ['happened', 'While you were away']];

export function Desk() {
  const d = useDesk(), all = useMemo(() => [...d.needs, ...d.look, ...d.happened], [d]);
  const [cur, setCur] = useState(place), [writing, setWriting] = useState<Verb | null>(null);
  // Stay on the same ask when things arrive; when it goes, the one that took its place.
  const found = all.findIndex((a) => a.key === cur.key), at = found >= 0 ? found : Math.min(cur.at, all.length - 1), a = all[at];
  if (a && (a.key !== cur.key || at !== cur.at)) { place = { key: a.key, at }; setCur(place); if (a.key !== cur.key && writing) setWriting(null); }
  const focus = use((s) => s.focus);
  useEffect(() => { const n = focus ? all.findIndex((x) => x.key === focus) : -1; if (n >= 0) { move(n); set({ focus: '' }); } }, [focus]);
  const move = (n: number) => { place = { key: all[n].key, at: n }; setCur(place); setWriting(null); };
  useList(all.length, at, move);
  const id = a && 'issue' in a ? a.issue.id : undefined;
  useEffect(() => { [a, all[at + 1], all[at + 2]].forEach((x) => x && 'issue' in x && wantThread(x.issue.id)); }, [a?.key]);
  const open = () => { if (id) openIssue(id); else if (a?.kind === 'filed') go('/next/new'); else if (a?.kind === 'going' || a?.kind === 'sprint') go(`/next/${a.project.key.toLowerCase()}/going`); };
  useKeys({ open, ...(id ? changeKeys(() => [id]) : {}), ...answerKeys(a, setWriting), ...(steerable(a) && { first: () => first(steerable(a)!.id) }) });
  setSubject(() => ({ ids: id ? [id] : [], label: a && 'issue' in a ? `${a.issue.identifier} ${a.issue.title}` : a && 'project' in a ? a.project.name : '',
    answers: a ? answers(a).map((x) => ({ key: x.verb, label: x.label, k: x.verb, icon: <Icon is={x.verb === 'away' ? 'away' : 'words'} />, run: () => (x.words ? setWriting(x.verb) : answer(a, x.verb)) })) : [] }));
  let n = -1;
  return (
    <div className="desk">
      <section className="side-list" role="listbox" aria-label="Your desk">
        <header className="bar"><h1>Desk</h1><span className="quiet">since {when(now().since)}</span></header>
        <div className="scroll">
          {!d.needs.length && <div className="clear"><Icon is="yes" /><b>Nothing needs you</b><span>{all.length ? 'The rest is only if you have time.' : 'Go and have your day.'}</span></div>}
          {HEADS.map(([k, name]) => d[k].length > 0 && [<Group key={k} n={k === 'happened' ? undefined : d[k].length}>{name}</Group>, ...d[k].map((x) => { const i = ++n; return (
            <Row key={x.key} on={i === at} onClick={() => move(i)}
              lead={'who' in x ? <Face id={x.who} /> : <span className={`tile ${x.kind === 'going' && x.drifting ? 'warn' : ''}`}><Icon is={ICON[x.kind]} /></span>}
              title={'issue' in x ? x.issue.title : x.kind === 'filed' ? `${count(x.issues.length, 'new ticket')} to sort` : x.kind === 'skip' ? `${count(x.entries.length, 'notice')} you can skip` : x.kind === 'going' && x.drifting ? `${x.project.name} has drifted` : x.project.name}
              sub={why(x)} end={x.kind === 'going' || x.kind === 'skip' || x.kind === 'filed' ? undefined : ago(x.at)} />); })])}
        </div>
      </section>
      <section className="pane">{a ? <Pane key={a.key} a={a} writing={writing} setWriting={setWriting} open={open} /> : <div className="blank">All clear.</div>}</section>
    </div>
  );
}
export const when = (iso: string) => {
  const d = new Date(iso), days = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 864e5), t = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return days <= 0 ? t : days === 1 ? `yesterday ${t}` : `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${t}`;
};

function Pane({ a, writing, setWriting, open }: { a: Ask; writing: Verb | null; setWriting: (v: Verb | null) => void; open: () => void }) {
  return (
    <>
      <div className="scroll"><div className={`read ${a.kind === 'approve' ? 'approve' : ''}`}>{<Matter a={a} />}</div></div>
      <Answer a={a} writing={writing} setWriting={setWriting} more={a.kind === 'skip' ? undefined : <Button k="open" onClick={open}>{'issue' in a ? 'Whole ticket' : a.kind === 'filed' ? 'Sort them' : 'Go through it'}</Button>} />
    </>
  );
}

function Matter({ a }: { a: Ask }) {
  const issue = use((s) => ('issue' in a ? s.issues.get(a.issue.id) : undefined)), epic = use((s) => (issue?.parent_id ? s.issues.get(issue.parent_id) : undefined));
  if (a.kind === 'going') return <Going project={a.project} still />;
  if (a.kind === 'sprint') return <><h2>{why(a)}</h2><Prose>{a.text}</Prose></>;
  if (a.kind === 'filed') return <><h2>{count(a.issues.length, 'new ticket')} to sort</h2><p className="lede">Filed since you last looked. Choose what should happen, or leave them in the backlog.</p>{a.issues.map((i) => <Row key={i.id} id={i.identifier} title={i.title} end={<>{ago(i.created_at)}<Face id={i.creator_id} /></>} onClick={() => openIssue(i.id)} />)}</>;
  if (a.kind === 'skip') return (
    <><h2>{count(a.entries.length, 'notice')} you can skip</h2><p className="lede">You were mentioned or told, but nobody asked a question, and nothing waits on you.</p>
      {a.entries.map((e) => <Row key={e.id} lead={<Face id={e.source_user_id} />} id={e.issue_identifier ?? undefined} title={e.body ?? e.title} end={ago(e.created_at)} onClick={() => e.issue_id && now().issues.has(e.issue_id) && openIssue(e.issue_id)} />)}</>
  );
  if (!issue) return null;
  const head = <><div className="crumbs"><StatusMark is={issue.status} /><span>{issue.identifier}</span>{epic && <><i>·</i><span>{epic.title}</span></>}{issue.estimate && <><i>·</i><span>{count(issue.estimate, 'point')}</span></>}</div><h2>{issue.title}</h2></>;
  const asked = issue.description && <Prose>{issue.description}</Prose>;
  if (a.kind === 'approve') return (
    <>{head}
      <div className="beside">
        <section><h3>What was asked for</h3>{asked || <p className="quiet">Only the title.</p>}</section>
        <section className="theirs"><h3><Face id={a.who} />{nameOf(a.who)} says, {ago(a.at)} ago</h3><Prose>{a.text}</Prose></section>
      </div>
      <Thread issue={issue} title="On the way here" skip={a.text} /></>
  );
  return (
    <>{head}
      {a.kind === 'question' && <section className="ask"><h3><Face id={a.who} />{nameOf(a.who)} asks, {ago(a.at)} ago</h3><Prose>{strip(a.text)}</Prose></section>}
      {(a.kind === 'quiet' || a.kind === 'untouched') && <p className="lede">{why(a)}.</p>}
      {asked && <section><h3>The ticket</h3>{asked}</section>}
      <Thread issue={issue} title="Before this" skip={a.kind === 'question' ? a.text : undefined} /></>
  );
}
/** "@ada the report…" is said to you, so drop your own name from the front. */
const strip = (t: string) => t.replace(/^@\S+[\s,:]+(\w)/, (_, c: string) => c.toUpperCase());

/** The answers, always in the same place. Words go in where the buttons were. */
export function Answer({ a, writing, setWriting, more }: { a: Ask; writing: Verb | null; setWriting: (v: Verb | null) => void; more?: React.ReactNode }) {
  const [text, setText] = useState(''), list = answers(a), w = list.find((x) => x.verb === writing);
  const send = () => { if (text.trim()) { answer(a, w!.verb, text.trim()); setText(''); setWriting(null); } };
  if (w) return (
    <footer className="answer writing">
      <Field key={w.verb} auto plain signs={mentions} value={text} onChange={setText} placeholder={w.words!} onSend={send} onClose={() => setWriting(null)} />
      <div className="buttons"><span className="quiet"><Key k="back" /> never mind</span><Button main k="mod+Enter" onClick={send}>{w.send}</Button></div>
    </footer>
  );
  const steer = steerable(a), asks = a.kind === 'quiet'; // someone quiet is asked first, and stopped second
  const stop = steer && <Button k="first" main={!asks} onClick={() => first(steer.id)}>{asks ? `Stop ${nameOf(a.who)}, do this first…` : a.kind === 'going' ? `Put someone on ${steer.identifier} first…` : 'Put someone on it first…'}</Button>;
  return (
    <footer className="answer">
      {!asks && stop}
      {list.map((x, i) => <Button key={x.verb} k={x.verb} main={i === 0 && (!steer || asks) && a.kind !== 'going' && a.kind !== 'skip'} onClick={() => (x.words ? setWriting(x.verb) : answer(a, x.verb))}>{x.label}</Button>)}
      {asks && stop}<span className="gap" />{more}
    </footer>
  );
}
