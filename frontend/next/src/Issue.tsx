// A ticket: its words in the middle, its facts down the side, once.
import { useEffect, useMemo, useRef, useState } from 'react';
import { FACETS, answer, answerKeys, answers, changeKeys, choose, openIssue, people, replyTaken, setSubject, wantReply, type Facet, type Verb } from './actions';
import { type Activity, type Issue as IssueT } from './api';
import { Answer, useDesk } from './Desk';
import { useKeys } from './keys';
import { Button, Face, Field, Group, Icon, KIND, Key, PRIORITY, PriorityMark, Prose, Row, STATUS, StatusMark, ago, count, nameOf, type Item, type Sign, score } from './parts';
import { back, change, go, speak, use, wantThread } from './store';
import { around } from './List';

/** @ in anything you write: people and agents, and what each is doing. */
export const mentions = (_: Sign, q: string): Item[] => people(() => {}, undefined, false).map((i) => [score(`${i.label} ${i.key}`, q), i] as const).filter(([n]) => n >= (q ? 3 : 1)).map(([, i]) => i);

const WORDS: Record<string, (a: Activity) => string | null> = {
  status_changed: (a) => `moved it to ${STATUS[(a.new_value ?? '').toLowerCase() as keyof typeof STATUS] ?? a.new_value}`, created: () => 'filed it', ritual_attested: () => 'handed it in for approval',
  ritual_approved: () => 'approved it', ritual_rejected: () => 'turned it down', lease_expired: () => 'lost their claim on it: nothing heard for too long',
};
export function Thread({ issue, title, skip }: { issue: IssueT; title?: string; skip?: string }) {
  const comments = use((s) => s.comments.get(issue.id)), log = use((s) => s.log.get(issue.id));
  const all = useMemo(() => [
    ...(comments ?? []).filter((c) => c.content !== skip).map((c) => ({ at: c.created_at, who: c.author_id, words: c.content, line: '' })),
    ...(log ?? []).flatMap((a) => { const line = WORDS[a.activity_type]?.(a); return line ? [{ at: a.created_at, who: a.user_id, words: a.activity_type.startsWith('ritual') && a.field_name && a.new_value && a.new_value !== skip ? a.new_value : '', line }] : []; }),
  ].sort((a, b) => a.at.localeCompare(b.at)), [comments, log, skip]);
  if (!all.length) return null;
  return (
    <section className="thread">{title && <h3>{title}</h3>}
      {all.map((x, i) => x.words
        ? <article key={`${x.at}${i}`}><Face id={x.who} /><div><header><b>{nameOf(x.who)}</b>{x.line && <span className="quiet">{x.line}</span>}<time>{ago(x.at)}</time></header><Prose>{x.words}</Prose></div></article>
        : <p className="event" key={`${x.at}${i}`}><i /><span>{nameOf(x.who)} {x.line}</span><time>{ago(x.at)}</time></p>)}
    </section>
  );
}

const drafts = new Map<string, string>(); // what you were writing, if you wander off
export function Issue({ name }: { name: string }) {
  const id = use((s) => s.byKey.get(name)), issue = use((s) => (id ? s.issues.get(id) : undefined)), ready = use((s) => s.loadedAll);
  if (!issue) return <div className="blank">{ready ? `There is no ${name} here.` : ''}</div>;
  return <Open key={issue.id} issue={issue} />;
}
function Open({ issue }: { issue: IssueT }) {
  const s = use((x) => x), id = issue.id, d = useDesk(), ask = [...d.needs, ...d.look].find((a) => 'issue' in a && a.issue.id === id && a.kind !== 'todo');
  const [writing, setWriting] = useState<Verb | null>(null), [editing, setEditing] = useState(false), [text, setText_] = useState(drafts.get(id) ?? ''), reply = useRef<HTMLTextAreaElement>(null), scroll = useRef<HTMLDivElement>(null);
  const setText = (t: string) => { drafts.set(id, t); setText_(t); };
  const { list, at } = around(id), epic = issue.parent_id ? s.issues.get(issue.parent_id) : undefined;
  const kids = useMemo(() => [...s.issues.values()].filter((i) => i.parent_id === id).sort((a, b) => ORDER[a.status] - ORDER[b.status]), [s.issues, id]);
  const ties = (s.relations.get(id) ?? []).flatMap((r) => { const other = s.issues.get(r.related_issue_id === id ? (r as unknown as { issue_id: string }).issue_id : r.related_issue_id); return other ? [{ r, other }] : []; });
  useEffect(() => { if (wantReply === id) { replyTaken(); reply.current?.focus(); } }, []);
  useEffect(() => { wantThread(id); [list[at + 1], list[at - 1]].forEach((x) => x && wantThread(x)); }, [id]);
  const step = (n: number) => { const to = list[at + n]; if (to) { go(`/next/issue/${s.issues.get(to)!.identifier}`, true); }; };
  const send = () => { const t = text.trim(); if (!t) return; setText(''); reply.current?.blur(); speak(id, issue.identifier, t); };
  const p = s.projects.find((x) => x.id === issue.project_id)!;
  useKeys({ ...changeKeys(() => [id]), down: () => step(1), up: () => step(-1), back: () => back(`/next/${p.key.toLowerCase()}`), edit: () => setEditing(true), reply: () => { reply.current?.focus(); reply.current?.scrollIntoView({ block: 'center' }); }, ...answerKeys(ask, setWriting) }, { off: editing });
  setSubject(() => ({ ids: [id], label: `${issue.identifier} ${issue.title}`, answers: ask ? answers(ask).map((x) => ({ key: x.verb, label: x.label, k: x.verb, icon: <Icon is="words" />, run: () => (x.words ? setWriting(x.verb) : answer(ask, x.verb)) })) : [] }));
  const FACT: Record<Facet, [React.ReactNode, React.ReactNode]> = {
    status: [<StatusMark is={issue.status} />, STATUS[issue.status]], priority: [<PriorityMark is={issue.priority} />, PRIORITY[issue.priority]], owner: [<Face id={issue.assignee_id} />, issue.assignee_id ? nameOf(issue.assignee_id) : null],
    epic: [<Icon is="epic" />, epic?.title], type: [<Icon is="type" />, KIND[issue.issue_type]], label: [<Icon is="tag" />, issue.labels.map((l) => l.name).join(', ')], estimate: [<Icon is="points" />, issue.estimate === null ? null : count(issue.estimate, 'point')],
  };
  return (
    <div className="issue">
      <header className="bar"><button className="link" onClick={() => go(`/next/${p.key.toLowerCase()}`)}>{p.name}</button>{epic && <><i>/</i><button className="link" onClick={() => openIssue(epic.id)}>{epic.title}</button></>}<i>/</i><b>{issue.identifier}</b>
        <span className="gap" />{at >= 0 && <span className="quiet">{at + 1} of {list.length} <Key k="down" /> <Key k="up" /></span>}</header>
      <div className="split-view">
        <div className="scroll" ref={scroll}><div className="read">
          {editing ? <Edit issue={issue} done={() => setEditing(false)} /> : <div onDoubleClick={() => setEditing(true)}><h1>{issue.title}</h1>
            {issue.description ? <Prose>{issue.description}</Prose> : <button className="link quiet" onClick={() => setEditing(true)}>Add a description <Key k="edit" /></button>}</div>}
          {ties.length > 0 && <section><Group>Tied to</Group>{ties.map(({ r, other }) => <Row key={r.id} id={other.identifier} mark={<StatusMark is={other.status} />} title={other.title} end={r.relation_type === 'blocks' ? 'waits for this' : r.relation_type === 'blocked_by' ? 'this waits for it' : r.relation_type.replace(/_/g, ' ')} onClick={() => openIssue(other.id)} />)}</section>}
          {kids.length > 0 && <section><Group>{kids.filter((k) => k.status === 'done').length} of {kids.length} finished</Group>{kids.slice(0, 40).map((k) => <Row key={k.id} id={k.identifier} mark={<StatusMark is={k.status} />} title={k.title} end={<Face id={k.assignee_id} />} onClick={() => openIssue(k.id)} />)}</section>}
          <Thread issue={issue} />
          <div className="reply"><Field box={reply} plain signs={mentions} value={text} onChange={setText} placeholder="Reply…" onSend={send} />{text.trim() ? <div className="buttons"><Button main k="mod+Enter" onClick={send}>Send</Button></div> : <Key k="reply" />}</div>
        </div></div>
        <aside className="facts">{FACETS.map((f) => <button key={f.k} onClick={(e) => choose(f.k, [id], e.currentTarget)}>{FACT[f.k][0]}<span className={FACT[f.k][1] ? '' : 'quiet'}>{FACT[f.k][1] || `No ${f.name.toLowerCase()}`}</span><Key k={f.k} /></button>)}
          <p className="quiet">Filed by {nameOf(issue.creator_id).replace('You', 'you')}, {ago(issue.created_at)}</p></aside>
      </div>
      {ask && <Answer a={ask} writing={writing} setWriting={setWriting} />}
    </div>
  );
}
const ORDER = { in_progress: 0, in_review: 1, todo: 2, backlog: 3, done: 4, canceled: 5 };

function Edit({ issue, done }: { issue: IssueT; done: () => void }) {
  const [title, setTitle] = useState(issue.title), [body, setBody] = useState(issue.description ?? ''), words = useRef<HTMLTextAreaElement>(null);
  const saveIt = () => { if (title.trim() && (title !== issue.title || body !== (issue.description ?? ''))) change([issue.id], { title: title.trim(), description: body }, `Reworded ${issue.identifier}`); done(); };
  useKeys({ back: done }, { alone: true });
  return <div className="edit"><Field auto line className="head" value={title} onChange={setTitle} placeholder="Title" onSend={saveIt} onNext={() => words.current?.focus()} onClose={done} />
    <Field box={words} value={body} onChange={setBody} plain signs={mentions} placeholder="What should be true when this is done?" onSend={saveIt} onClose={done} />
    <div className="buttons"><Button k="back" onClick={done}>Never mind</Button><Button main k="mod+Enter" onClick={saveIt}>Save</Button></div></div>;
}
