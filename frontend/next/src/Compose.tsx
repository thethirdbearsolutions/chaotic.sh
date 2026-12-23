// A new ticket. Type it in one go: Fix the thing #bug !high @wren ^exports
import { useRef, useState } from 'react';
import { epics, kinds, over, people, points, priorities, signItems, statuses } from './actions';
import type { Label } from './api';
import { currentProject } from './Command';
import { useKeys } from './keys';
import { Button, Face, Field, Icon, KIND, PRIORITY, PriorityMark, STATUS, StatusMark, count, nameOf, type Item } from './parts';
import { mentions } from './Issue';
import { create, now, type Fields } from './store';

export function Compose({ title: start, close }: { title: string; close: () => void }) {
  const [project, setProject] = useState(currentProject()), [title, setTitle] = useState(start), [body, setBody] = useState(''), words = useRef<HTMLTextAreaElement>(null);
  const [f, setF] = useState<Fields & { labels: Label[] }>({ status: 'backlog', priority: 'no_priority', issue_type: 'task', labels: [] });
  const put = (x: Fields) => setF((o) => ({ ...o, ...x, labels: x.labels ? [...o.labels.filter((l) => l.id !== x.labels![0].id), ...x.labels] : o.labels }));
  const send = async () => { if (!title.trim()) return; close(); await create(project.id, { ...f, title: title.trim(), description: body.trim() || null }); };
  useKeys({ back: close }, { alone: true });
  const menu = (items: Item[], placeholder: string) => (e: React.MouseEvent) => over({ menu: { items, placeholder, anchor: e.currentTarget.getBoundingClientRect() } });
  const epic = f.parent_id ? now().issues.get(f.parent_id) : undefined;
  return (
    <div className="veil" data-big onMouseDown={(e) => e.target === e.currentTarget && !title && !body && close()}>
      <div className="menu big compose" role="dialog" aria-label="New ticket">
        <div className="menu-title"><button className="link" onClick={menu(now().projects.map((p) => ({ key: p.id, label: p.name, icon: <i className="dot" style={{ background: p.color }} />, on: p === project, run: () => { setProject(p); put({ parent_id: undefined }); } })), 'File it in…')}><i className="dot" style={{ background: project.color }} />{project.name}</button>New ticket</div>
        <Field auto line className="head" value={title} onChange={setTitle} placeholder="What needs doing?" only={['@', '!', '#', '^']} signs={signItems(put, project.id)} onSend={send} onNext={() => words.current?.focus()} onClose={close} />
        <Field box={words} className="body" value={body} onChange={setBody} placeholder="What should be true when it's done?" plain signs={mentions} onSend={send} onClose={close} />
        <div className="pills">
          <button className={f.issue_type !== 'task' ? 'set' : ''} onClick={menu(kinds((issue_type) => put({ issue_type }), f.issue_type), 'Make it a…')}><Icon is="type" />{KIND[f.issue_type!]}<kbd>#</kbd></button>
          <button className={f.priority !== 'no_priority' ? 'set' : ''} onClick={menu(priorities((priority) => put({ priority }), f.priority), 'Set priority to…')}><PriorityMark is={f.priority!} />{f.priority === 'no_priority' ? 'Priority' : PRIORITY[f.priority!]}<kbd>!</kbd></button>
          <button className={f.assignee_id ? 'set' : ''} onClick={menu(people((assignee_id) => put({ assignee_id }), f.assignee_id), 'Give to…')}><Face id={f.assignee_id} />{f.assignee_id ? nameOf(f.assignee_id) : 'Owner'}<kbd>@</kbd></button>
          <button className={epic ? 'set' : ''} onClick={menu(epics((parent_id) => put({ parent_id }), project.id, f.parent_id), 'Put under…')}><Icon is="epic" />{epic?.title ?? 'Epic'}<kbd>^</kbd></button>
          <button onClick={menu(statuses((status) => put({ status }), f.status), 'Start it in…')}><StatusMark is={f.status!} />{STATUS[f.status!]}</button>
          <button className={f.estimate ? 'set' : ''} onClick={menu(points((estimate) => put({ estimate }), f.estimate), 'Estimate…')}><Icon is="points" />{f.estimate ? count(f.estimate, 'point') : 'Points'}</button>
          {f.labels.map((l) => <button key={l.id} className="set" onClick={() => setF((o) => ({ ...o, labels: o.labels.filter((x) => x.id !== l.id) }))}><i className="dot" style={{ background: l.color }} />{l.name}</button>)}
        </div>
        <div className="buttons"><Button k="back" onClick={close}>Never mind</Button><Button main k="mod+Enter" onClick={send}>File it</Button></div>
      </div>
    </div>
  );
}
