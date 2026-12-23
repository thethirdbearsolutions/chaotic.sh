import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/index.css';
import './style.css';
import { Command, currentProject } from './Command';
import { Compose } from './Compose';
import { Desk, useDesk } from './Desk';
import { Going } from './Going';
import { Issue } from './Issue';
import { List } from './List';
import { onOver, openIssue, over, first, type Over } from './actions';
import { call, setToken, token } from './api';
import { crew, doing, freshOnes, lastTouched } from './desk';
import { KEYS, useKeys } from './keys';
import { Button, Face, Icon, Key, Menu } from './parts';
import { boot, go, HOUR, now, undo, use } from './store';

function Rail() {
  const s = use((x) => x), d = useDesk(), at = s.path, fresh = freshOnes(s).length, waiting = new Set(d.needs.flatMap((a) => ('who' in a ? [a.who] : [])));
  return (
    <nav className="rail">
      <button className={`place ${at === '/next' ? 'on' : ''}`} onClick={() => go('/next')}><Icon is="desk" /><span>Desk</span>{d.needs.length > 0 && <b className="badge">{d.needs.length}</b>}</button>
      <button className={`place ${at === '/next/new' ? 'on' : ''}`} onClick={() => go('/next/new')}><Icon is="away" /><span>Newly filed</span>{fresh > 0 && <span className="doing">{fresh}</span>}</button>
      {s.projects.map((p) => { const base = `/next/${p.key.toLowerCase()}`; return <div key={p.id}>
        <button className={`place ${at === base || at.startsWith(`/next/issue/${p.key}-`) ? 'on' : ''}`} onClick={() => go(base)}><i className="dot" style={{ background: p.color }} /><span>{p.name}</span></button>
        <button className={`place under ${at === `${base}/going` ? 'on' : ''}`} onClick={() => go(`${base}/going`)}><span>How it's going</span></button></div>; })}
      <div className="group">Agents</div>
      <div className="crew">{crew(s).map((a) => { const t = doing(s, a.user_id), quiet = t && Date.now() - Date.parse(lastTouched(s, t)) > 4 * HOUR, w = waiting.has(a.user_id);
        return <button key={a.user_id} className="place" title={t ? `On ${t.identifier}: ${t.title}` : w ? 'Waiting for you' : 'Free'} onClick={(e) => t ? openIssue(t.id) : over({ menu: { title: `${a.name} is free`, anchor: e.currentTarget.getBoundingClientRect(), placeholder: 'Give them something', items: [...s.issues.values()].filter((i) => i.status === 'todo' && !i.assignee_id).slice(0, 50).map((i) => ({ key: i.id, label: i.title, hint: i.identifier, run: () => first(i.id) })) } })}>
          <Face id={a.user_id} /><span>{a.name}</span><span className={`doing ${quiet || (w && !t) ? 'warn' : ''}`}>{t ? (quiet ? 'quiet' : t.identifier) : w ? 'waiting' : 'free'}</span></button>; })}</div>
      <span className="gap" />
      <button className="place" onClick={() => over({ compose: '' })}><Icon is="plus" /><span>New ticket</span><Key k="create" /></button>
      <button className="place" onClick={() => over({ command: true })}><Icon is="find" /><span>Do or find</span><Key k="command" /></button>
      <button className="place" onClick={() => over({ help: true })}><Icon is="words" /><span>Keys</span><Key k="help" /></button>
    </nav>
  );
}

function Help({ close }: { close: () => void }) {
  useKeys({ back: close, help: close }, { alone: true });
  const groups = [...new Set(Object.values(KEYS).map((k) => k[2]).filter(Boolean))];
  return <div className="veil" data-big onMouseDown={(e) => e.target === e.currentTarget && close()}><div className="menu help"><div className="cols">{groups.map((g) => <div key={g}><div className="group">{g}</div>{Object.values(KEYS).filter((k) => k[2] === g).map(([k, name]) => <p key={k}><span>{name}</span><Key k={k} /></p>)}</div>)}</div>
    <p className="quiet">While you type: @ someone, ! priority, # type or label, ^ epic. {' '}<Key k="mod+Enter" /> sends.</p></div></div>;
}
function Toast() {
  const t = use((s) => s.toast);
  return t && <div key={t.id} className={`toast ${t.bad ? 'bad' : ''}`} role="status">{!t.bad && <Icon is="yes" />}<span>{t.text}</span>{t.undo && <Button k="undo" onClick={undo}>Undo</Button>}</div>;
}

function App() {
  const path = use((s) => s.path), ready = use((s) => s.ready), projects = use((s) => s.projects), [stack, setStack] = useState<Over[]>([]);
  useEffect(() => { onOver((o) => setStack((st) => (o && 'menu' in o && st.some((x) => x && 'compose' in x) ? [...st, o] : [o]))); }, []);
  const m = /^\/next(?:\/(issue)\/([^/]+)|\/([^/]+)(?:\/(going))?)?/.exec(path) ?? [], project = projects.find((p) => p.key.toLowerCase() === m[3]?.toLowerCase());
  useEffect(() => { if (project) localStorage.setItem('chaotic_next_project', project.id); }, [project]);
  useEffect(() => { const d = project?.name ?? m[2] ?? (m[3] === 'new' ? 'Newly filed' : 'Desk'); document.title = `${d} · Chaotic`; }, [path]);
  const here = () => `/next/${currentProject().key.toLowerCase()}`;
  useKeys({
    command: () => over({ command: true }), create: () => over({ compose: '' }), undo, undo2: undo, help: () => over({ help: true }), desk: () => go('/next'), issues: () => go(here()), fresh: () => go('/next/new'), going: () => go(`${here()}/going`),
    project: () => { const ps = now().projects, n = ps[(ps.indexOf(currentProject()) + 1) % ps.length]; go(`/next/${n.key.toLowerCase()}${path.endsWith('/going') ? '/going' : ''}`); }, back: () => go('/next'),
  });
  if (!ready) return null;
  const close = () => setStack((st) => st.slice(0, -1));
  return (
    <>
      <Rail />
      <main>{m[2] ? <Issue name={m[2]} /> : project ? (m[4] ? <GoingPage key={project.id} /> : <List key={project.id} project={project} />) : m[3] === 'new' ? <List key="new" project={null} /> : <Desk />}</main>
      {stack.map((o, i) => o && ('menu' in o ? <Menu key={i} {...o.menu} close={close} /> : 'command' in o ? <Command key={i} close={close} /> : 'compose' in o ? <Compose key={i} title={o.compose} close={close} /> : <Help key={i} close={close} />))}
      <Toast />
    </>
  );
}
function GoingPage() { const p = currentProject(); return <div className="page"><header className="bar"><h1>{p.name}</h1><span className="quiet">How it's going</span></header><div className="scroll"><div className="read"><Going project={p} /></div></div></div>; }

function SignIn() {
  const [problem, setProblem] = useState('');
  return (
    <form className="signin" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); try { const r = await call<{ access_token: string }>('POST', '/auth/login', { email: f.get('email'), password: f.get('password') }); setToken(r.access_token); start(); } catch (x) { setProblem((x as Error).message); } }}>
      <h1>Sign in to Chaotic</h1><input name="email" type="email" placeholder="Email" autoFocus autoComplete="username" /><input name="password" type="password" placeholder="Password" autoComplete="current-password" />
      {problem && <p className="warn">{problem}</p>}<button className="button main">Sign in</button></form>
  );
}
const root = createRoot(document.getElementById('app')!);
function start() {
  if (!token()) return root.render(<SignIn />);
  root.render(<App />);
  boot().catch((e) => root.render(<div className="blank">{e.message}</div>));
}

start();
