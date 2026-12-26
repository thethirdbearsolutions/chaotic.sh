import '@fontsource-variable/inter/wght.css';
import './style.css';
import './crew/style.css';
import { Fragment, StrictMode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Refusal, hands, changed, changes, create, data, drafts, forget, isNew, isOpen, issueOf, start, taught, toast, token, useData, write } from './data.ts';
import { usable, COMMANDS, MODES, keyOf, prefix, matter, current, draft, keepDraft, onKey, onPointer, onRelease, targets } from './commands.tsx';
import { Writing } from './editor.tsx';
import { Desk } from './desk.tsx';
import { IssueView, Properties } from './issue.tsx';
import { SignIn, Unsaved } from './kept.tsx';
import { PaperPage } from './paper.tsx';
import { CrewPage, CrewSide } from './crew/crew.tsx';
import { GoingPage } from './going/going.tsx';
import { Line } from './line.tsx';
import { Bar, List, Tool, newIn } from './list.tsx';
import { OpenRooms, RoomPage, SprintPage } from './sprint/page.tsx';
import { SketchBar } from './sprint/bar.tsx';
import { acted, inFront, arrive, go, home, leaveIssue, nextAsk, pathOf, pressed, project, screen, show, step, where, type Prompt, type Subject, writing } from './screen.ts';
import type { Issue } from './types.ts';
import { Icon, Keys, Menu, Toasts, within, once } from './ui.tsx';

function App() {
    const version = useData();
    useLayoutEffect(() => inFront(matter()));
    // A question may have been waiting for what was open to close.
    useEffect(nextAsk);
    const w = where();
    const issue = w.view === 'issue' ? issueOf(w.key!) : null;
    const paper = w.view === 'document' ? data.papers.get(w.key!) : null;
    useEffect(() => { document.title = issue ? `${issue.identifier} ${issue.title}` : paper?.title ?? 'Chaotic'; }, [issue?.id, issue?.title, paper?.title]);
    if (!data.ready) return null;
    return (<>
        <SketchBar />
        <div className="app" data-side={screen.side || undefined}>
            {screen.side && <Side version={version} />}
            {w.view === 'desk' ? <Desk /> : w.view === 'crew' ? <CrewPage /> : w.view === 'going' ? <GoingPage key={w.project} /> : w.view === 'issue' ? <IssuePage issue={issue ?? null} /> : w.view === 'document' ? <PaperPage key={w.key} id={w.key!} /> : w.view === 'sprint' ? <SprintPage /> : w.view === 'room' ? <RoomPage key={w.key} /> : <List key={screen.path} version={version} />}
            {screen.draft && <Create />}
            {screen.prompt && <Ask key={screen.prompt.slot} prompt={screen.prompt} />}
            {screen.help && <Help />}
            {screen.menu && <Menu spec={screen.menu} version={version} />}
            <Line />
            <div className="corner" data-keys={hands.keys || undefined}><Unsaved /><Toasts /></div>
        </div>
    </>);
}

function Side({ version: _ }: { version: number }) {
    // An issue belongs to the list you came to it from.
    const w = home(), p = project(), fresh = data.desk.filter((l) => l.part === 'needs').length;
    const news = p ? newIn(p) : 0;
    const item = (path: string, name: string, icon: React.ReactNode, on: boolean, n?: number, id?: string) => { const k = id && COMMANDS.find((c) => c.id === id)?.keys; return (
        <a href={path} aria-current={on || undefined} title={k ? `${name}: ${k[1] && /^\d$/.test(k[1]) ? `${k[1]}, or ` : ''}${k[0].toUpperCase().replace(' ', ' then ')}` : undefined} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go(path); if (k) taught(k[1] ?? k[0], name); }}>{icon}<span>{name}</span>{prefix.on && k ? <em><Keys k={k[0].slice(2)} /></em> : !!n && <em>{n}</em>}</a>
    ); };
    return (
        <nav className="side" aria-label="Main">
            <header><b>{data.team.name}</b><span className="gap" />
                <button className="quiet" aria-label="Search" title={`Search ( ${keyOf('search')} )`} onClick={() => show(COMMANDS.find((c) => c.id === 'search')!.run() as any)}><Icon is="search" /></button>
                <button className="quiet" aria-label="New issue" title={`New issue ( ${keyOf('create')!.toUpperCase()} )`} onClick={() => draft()}><Icon is="edit" /></button>
            </header>
            {item('/next', 'Desk', <Icon is="inbox" />, w.view === 'desk', fresh, 'desk')}
            {item('/next/mine', 'My issues', <Icon is="person" />, w.view === 'mine', undefined, 'mine')}
            {data.projects.map((x) => <section key={x.id}>
                <button className="project" onClick={() => go(`/next/${x.key}/active`)}><i style={{ background: x.color }} />{x.name}</button>
                {x.key === p?.key && <>
                    {item(`/next/${x.key}/going`, 'How it’s going', <Icon is="going" />, w.view === 'going', undefined, 'going')}
                    {item(`/next/${x.key}/triage`, 'Triage', <Icon is="triage" />, w.view === 'triage', news, 'triage')}
                    {item(`/next/${x.key}/active`, 'Issues', <Icon is="list" />, ['active', 'backlog', 'all', 'issue'].includes(w.view), undefined, 'active')}
                    {item(`/next/${x.key}/sprint`, data.sprints.find((s) => s.project_id === x.id && s.status === 'active')?.budget === null ? 'Finished' : 'Sprint', <Icon is="sprint" />, w.view === 'sprint', undefined, 'current')}
                </>}
                <OpenRooms project={x.id} />
            </section>)}
            <CrewSide />
            <span className="gap" />
            {!data.live && <p className="note">Reconnecting…</p>}
            <button className="quiet foot" onClick={() => show(COMMANDS.find((c) => c.id === 'menu')!.run() as any)}>Commands <Keys of="menu" /></button>
            <button className="quiet foot" onClick={() => { screen.help = true; changed(); }}>Shortcuts <Keys of="help" /></button>
        </nav>
    );
}

function IssuePage({ issue }: { issue: Issue | null }) {
    const l = screen.list, n = l && issue ? l.ids.map(changes.real).indexOf(issue.id) : -1;
    // It was opened before the server had given it a number.
    useEffect(() => { if (issue && !isNew(issue.id) && isNew(where().key!)) { screen.path = pathOf(issue); history.replaceState(history.state, '', screen.path); changed(); } }, [issue?.id]);
    return (
        <main className="panel">
            <Bar title=""><button className="quiet crumb" onClick={leaveIssue}>{l?.title ?? project()?.name}</button><span className="note">›</span><span className="crumb">{issue?.identifier ?? where().key}</span><span className="gap" />
                {l && n >= 0 && l.ids.length > 1 && <><span className="note">{n + 1} of {l.ids.length}</span><button className="quiet tool" aria-label="Previous" title={`Previous ( ${keyOf('up')!.toUpperCase()} )`} disabled={n === 0} onClick={() => step(-1)}><Icon is="up" /></button><button className="quiet tool" aria-label="Next" title={`Next ( ${keyOf('down')!.toUpperCase()} )`} disabled={n === l.ids.length - 1} onClick={() => step(1)}><Icon is="down" /></button></>}
                <Tool id="details" icon="side" name="Details" />
            </Bar>
            <div className="body">{issue ? <IssueView issue={issue} /> : <div className="empty"><b>There is no {where().key}</b><p>It may have been deleted, or be somewhere you cannot see.</p></div>}</div>
        </main>
    );
}

function Create() {
    const d = screen.draft!;
    const title = useRef<HTMLTextAreaElement>(null);
    const [again, setAgain] = useState(0);
    const set = (patch: Partial<Issue>) => { screen.draft = { ...screen.draft!, ...patch }; keepDraft(); changed(); };
    const subject: Subject = { get issues() { return [screen.draft ?? d]; }, apply: (make) => {
        const { label_ids, ...rest } = typeof make === 'function' ? make(screen.draft!) : make;
        set({ ...rest, ...(label_ids ? { labels: label_ids.map((id) => data.labels.find((l) => l.id === id)!) } : {}) });
    } };
    current.draft = subject;
    useLayoutEffect(() => { title.current!.focus(); title.current!.setSelectionRange(9999, 9999); return () => { current.draft = null; }; }, [again]);
    const shut = () => { keepDraft(); screen.draft = null; changed(); nextAsk(); };
    const send = (more: boolean) => {
        const x = screen.draft!;
        if (!x.title.trim()) { title.current!.focus(); return; }
        const fields = { title: x.title.trim(), description: x.description || null, status: x.status, priority: x.priority, issue_type: x.issue_type, estimate: x.estimate, assignee_id: x.assignee_id, parent_id: x.parent_id && changes.real(x.parent_id), sprint_id: x.sprint_id, label_ids: x.labels.map((l) => l.id) };
        drafts.set(x.slot, null);
        // The next one is another ticket, kept apart from any you had begun before.
        if (more) { screen.draft = { ...x, slot: `new:${Date.now()}`, title: '', description: '' }; changed(); setAgain((n) => n + 1); } else { screen.draft = null; changed(); nextAsk(); }
        create(x.project_id, fields);
    };
    current.file = () => send(false);
    const p = data.projects.find((x) => x.id === d.project_id);
    return (
        <div className="veil" onMouseDown={shut}>
            <section className="draft float" role="dialog" aria-modal="true" aria-label="New issue" onMouseDown={(e) => e.stopPropagation()} onKeyDown={(e) => {
                within(e);
                if (screen.menu) return;
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); }
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.defaultPrevented) { e.preventDefault(); send(e.shiftKey); }
            }}>
                <header><span className="chip">{p?.name}</span><span className="note">›</span> New issue<span className="gap" /><button className="quiet" aria-label="Close" onClick={shut}><Icon is="x" /></button></header>
                <textarea ref={title} className="name" rows={1} placeholder="Issue title" aria-label="Title" value={d.title} onChange={(e) => set({ title: e.target.value.replace(/\n/g, ' ') })} onKeyDown={(e) => { if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey && !e.nativeEvent.isComposing) { e.preventDefault(); (document.querySelector('.draft .prose') as HTMLElement)?.focus(); } }} />
                <Writing key={again} value={d.description ?? ''} label="Description" hint="Add a description…" onChange={(md) => set({ description: md })} onSend={(how) => send(how === 'send+')} onEscape={shut} />
                <div className="props"><Properties issue={d} on={subject} /></div>
                <footer><span className="note">Tab past the text, then <Keys of="priority" /> <Keys of="assign" /> <Keys of="labels" /> as anywhere, or <Keys of="menu" /></span><span className="gap" /><button className="main" onClick={() => send(false)}>Create issue <Keys of="send" /></button></footer>
            </section>
        </div>
    );
}

/** A decision that needs words. They're kept as you write them, so closing this loses nothing. */
function Ask({ prompt: p }: { prompt: Prompt }) {
    const [words, setWords] = useState(() => (drafts.get(p.slot) as string | null) ?? '');
    const text = useRef(words);
    const shut = () => { screen.prompt = null; changed(); setTimeout(nextAsk); };
    const leave = () => { shut(); p.left?.(text.current); };
    const send = () => { if (p.need && !text.current.trim()) return; const over = p.over?.(); if (over) { shut(); toast(over, { detail: 'What you wrote was not sent. It’s kept.' }); return; } drafts.set(p.slot, null); shut(); p.done(text.current.trim()); };
    return (
        <div className={p.low ? 'mini' : 'veil'} onMouseDown={p.low ? undefined : once(leave)}>
            <section className={p.low ? 'ask' : 'draft ask float'} role="dialog" aria-modal="true" aria-label={p.title} onMouseDown={(e) => e.stopPropagation()} onKeyDown={within}>
                <header><b>{p.title}</b></header>
                <Writing value={words} focus label={p.title} hint={p.hint} onChange={(md) => { text.current = md; setWords(md); write(p.slot, p.issue, md); }} onSend={send} onEscape={leave} />
                <footer><span className="gap" /><button onClick={leave}>Cancel</button><button className="main" onClick={send}>{p.action} <Keys of="send" /></button></footer>
            </section>
        </div>
    );
}

function Help() {
    const [q, setQ] = useState('');
    const shut = () => { screen.help = false; changed(); };
    const fit = COMMANDS.filter((c) => c.keys && c.title.toLowerCase().includes(q.toLowerCase()));
    // What you can do where you are comes first, then the places, then what's for other screens.
    const far = (s: string) => (s === 'Go to' ? 1 : COMMANDS.some((c) => c.section === s && c.when && c.line && usable(c)) ? 0 : COMMANDS.some((c) => c.section === s && usable(c)) ? 2 : 3);
    return (
        <aside className="help float" role="dialog" aria-label="Keyboard shortcuts" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); shut(); } }}>
            <header><b>Keyboard shortcuts</b><span className="gap" /><button className="quiet" aria-label="Close" onClick={shut}><Icon is="x" /></button></header>
            <input autoFocus placeholder="Search shortcuts" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="all">
            {[...new Set(fit.map((c) => c.section))].sort((a, b) => far(a) - far(b)).map((s) => <section key={s}><h3>{s}</h3>{fit.filter((c) => c.section === s).map((c) => <p key={c.id}><span>{c.title}</span><span>{c.keys!.slice(0, 2).map((k, n) => <Fragment key={k}>{n > 0 && <small>or</small>}<Keys k={k} /></Fragment>)}</span></p>)}</section>)}
            {([['writing', 'While you write'], ['talking', 'In a room'], ['choosing', 'In a box'], ['filing', 'In a new issue']] as const).map(([m, name]) => { const some = MODES[m].filter((c) => c.title.toLowerCase().includes(q.toLowerCase())); return some.length > 0 && <section key={m}><h3>{name}</h3>{some.map((c) => <p key={c.id}><span>{c.title}</span><span>{c.keys.map((k) => <Keys key={k} k={k} />)}</span></p>)}</section>; })}
            </div>
        </aside>
    );
}

const root = createRoot(document.getElementById('root')!);
// First of all: whatever follows from these is your doing.
for (const is of ['keydown', 'mousedown', 'click', 'popstate']) addEventListener(is, acted, true);
// A list that moves under a mouse at rest isn't.
addEventListener('pointermove', (e) => { if (e.movementX || e.movementY) acted(); }, true);
addEventListener('popstate', () => arrive(true));
for (const is of ['mouseup', 'dragend']) addEventListener(is, onRelease, true);
addEventListener('keydown', (e) => { if (!['Shift', 'Meta', 'Control', 'Alt'].includes(e.key)) { hands.keys = true; if (!hands.met && !writing()) { hands.met = true; changed(); } } pressed(); }, true);
addEventListener('keydown', onKey);
addEventListener('pointerdown', onPointer, true);
// A question may be waiting for you to finish writing.
addEventListener('focusout', () => setTimeout(nextAsk));
if (!token.get()) { void forget(); root.render(<SignIn said="" />); }
else {
    root.render(<StrictMode><App /></StrictMode>);
    screen.path = location.pathname;
    start().then(() => arrive(), (e) => {
        if (e instanceof Refusal && e.status === 401) { token.set(''); root.render(<SignIn said="" />); } else if (!data.ready) root.render(<SignIn said={e.message} />);
        else console.error(e);
    });
}
Object.assign(window, { chaotic: { data, screen, changes, targets, isOpen } });
