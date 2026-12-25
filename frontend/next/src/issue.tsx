/** One issue: on its own page, on the desk, beside triage, and in a peek. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { nameOf, openBlockers, tiesOf, answerOn, change, changes, childrenOf, data, flush, isNew, isOpen, loadThread, renamed, reply, decided, type How } from './data.ts';
import { current, decisionOn, first, second, targets, pickAssignee, pickEpic, pickEstimate, pickKind, pickLabels, pickPriority, pickSprint, pickRepeat, pickStatus, type Decision } from './commands.tsx';
import { byName, type Line } from './desk.ts';
import { Prose, Shown, Writing, type Hand } from './editor.tsx';
import { mark } from './files.ts';
import { land, listKey, openIssue, place, screen, show, where, type MenuSpec, type Subject } from './screen.ts';
import type { Activity, Comment, Issue } from './types.ts';
import { Dot, Face, Icon, Keys, PriorityIcon, StatusIcon, once, useLetGo, verdictName } from './ui.tsx';
import { ago, day, kindName, points, priorityName, priorityRank, statusName, statusRank } from './words.ts';

export function IssueView({ issue: i, quick, line }: { issue: Issue; quick?: boolean; line?: Line }) {
    // Asked again until it comes, and whenever this page has been out of touch.
    useEffect(() => {
        let t = 0;
        const load = (next: number) => { loadThread(i.id).catch(() => { t = window.setTimeout(load, next, Math.min(30000, next * 2)); }); };
        t = window.setTimeout(load, 60, 2000);
        return () => clearTimeout(t);
    }, [i.id, data.caught]);
    // A new ticket gets its number while you write on it. It's still the same one, so what you're writing in stays.
    const born = useRef(i.id);
    if (born.current !== i.id && changes.real(born.current) !== i.id) born.current = i.id;
    useLayoutEffect(() => { if (born.current !== i.id) renamed(born.current, i.id); }, [i.id]);
    const same = born.current;
    const scroller = useRef<HTMLDivElement>(null);
    const kids = [...childrenOf(i.id)].sort((a, b) => statusRank[a.status] - statusRank[b.status] || priorityRank[a.priority] - priorityRank[b.priority]);
    const wants = data.approvals.get(i.id)?.[0], desk = where().view === 'desk', asker = wants && byName(data, wants.requested_by_name, i.assignee_id);
    const over = kids.filter((k) => !isOpen(k)).length;
    useLayoutEffect(() => land(scroller.current!), [same]);
    const whole = useRef<HTMLElement>(null);
    const what = `${same}/${wants?.ritual_id ?? ''}/${wants?.requested_at ?? ''}`;
    useLetGo(whole, what);
    return (
        <article className="issue" ref={whole} data-what={what} aria-label={i.identifier} onFocus={(e) => { if (where().view !== 'issue' && (e.target.isContentEditable || e.target.tagName === 'TEXTAREA')) place(listKey(where())).hold = i.id; }}>
            <div className="scroll" ref={scroller}>
                <div className="page">
                    {!desk && i.parent_id && data.issues.get(i.parent_id) && <button className="quiet up" onClick={() => openIssue(i.parent_id!)}><StatusIcon is={data.issues.get(i.parent_id)!.status} />{data.issues.get(i.parent_id)!.title}</button>}
                    <Title key={`n${same}`} issue={i} />
                    {tiesOf(i.id, 'duplicates').map((o) => data.issues.get(o)).map((o) => o && <button key={o.id} className="quiet up" onClick={() => openIssue(o.id)}><Icon is="twice" />A repeat of {o.identifier}  {o.title}</button>)}
                    {desk && <div className="props"><span className="key">{i.identifier}</span><Properties issue={i} />{openBlockers(i.id).map((b) => <button key={b} className="prop" onClick={() => openIssue(b)}><Icon is="blocked" /><span>Blocked by {nameOf(b)}</span></button>)}</div>}
                    {line?.words && !wants && <section className="decide" aria-label="Said to you">
                        <header><b>{who(line.words.by)} {line.kind === 'back' ? 'sent this back' : line.words.asks ? 'asks' : 'writes'}</b><time className="note">{ago(line.words.at)}</time></header>
                        <Prose md={line.words.text} /><footer><button onClick={() => current.reply()}>Reply <Keys k="r" /></button></footer>
                    </section>}
                    {!wants && line?.kind !== 'back' && <WhatWasSaid issue={i} />}
                    {!wants && <Place issue={i} />}
                    {/* What was asked for stays the same field when an approval comes or goes. */}
                    <div className={wants ? 'beside' : undefined}>
                        <section>{wants && <h3>What was asked for</h3>}<Description key={`d${same}`} issue={i} /></section>
                        {wants && <section className="theirs"><h3 title={wants.ritual_prompt}>{asker && <Face id={asker} />}{wants.requested_by_name}{wants.attestation_note ? ' says' : ' asks'}{wants.requested_at && <time>{ago(wants.requested_at)}</time>}</h3>
                            {wants.ritual_prompt && <p className="note">“{wants.ritual_name}” asks: {wants.ritual_prompt}</p>}
                            {wants.attestation_note ? <Prose md={wants.attestation_note} /> : <p className="note">Nothing yet. It waits for your word.</p>}</section>}
                    </div>
                    {wants && <Choice yes="Approve" no="Send back" on={{ kind: 'approval', issue: i, approval: wants }} />}
                    <Files issue={i} />
                    {kids.length > 0 && <Kids kids={kids} over={over} />}
                    {!quick && <Thread key={`t${same}${screen.redraw}`} issue={i} above={wants ? undefined : line?.words} shown={wants?.attestation_note} />}
                </div>
            </div>
            {screen.details && !quick && !desk && <Details issue={i} />}
        </article>
    );
}

function Title({ issue: i }: { issue: Issue }) {
    const el = useRef<HTMLTextAreaElement>(null);
    // What's being typed, and the title it was typed over. Nothing that arrives meanwhile touches it.
    const [mine, setMine] = useState<{ text: string; over: string } | null>(null);
    const live = useRef(mine);
    live.current = mine;
    const save = () => {
        const m = live.current, t = m?.text.trim();
        live.current = null; setMine(null);
        if (m && t && t !== m.over) change([i.id], { title: t }, 'renamed', false, { title: m.over });
    };
    useEffect(() => { current.editTitle = () => { el.current?.focus(); el.current?.setSelectionRange(9999, 9999); }; flush.add(save); return () => { flush.delete(save); save(); }; }, []);
    return <textarea ref={el} className="name" rows={1} value={mine?.text ?? i.title} aria-label="Title" spellCheck={false} onChange={(e) => setMine({ text: e.target.value.replace(/\n/g, ' '), over: mine?.over ?? i.title })} onBlur={save}
        onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); el.current!.blur(); } else if (e.key === 'Escape') el.current!.blur(); }} />;
}

/** The one place that asks you for a decision, with the same two keys whatever it is. */
/** `on`: what its buttons decide about, whatever else is selected. */
export const Choice = ({ yes, no, on, more, children }: { yes: string; no?: string; on?: Decision; more?: React.ReactNode; children?: React.ReactNode }) => {
    // With others selected, the keys are about those.
    const now = targets(), keys = !on || (now.length === 1 && now[0] === on.issue.id);
    return <section className="decide" aria-label="Your decision">{children}
        <footer><button className="main" onClick={once(() => first(on))}>{yes} {keys && <Keys k="1" />}</button>{no && <button onClick={once(() => second(on))}>{no} {keys && <Keys k="2" />}</button>}{more}</footer>
    </section>;
};
function WhatWasSaid({ issue: i }: { issue: Issue }) {
    const d = decided(i);
    return d && <section className="verdict" data-verdict={d.verdict} aria-label="What was decided">
        <header><Icon is={d.verdict === 'approved' ? 'check' : 'reply'} /><b>{verdictName[d.verdict]} by {d.by_id === data.me ? 'you' : who(d.by_id, d.by_name)}</b>{d.at && <time className="note" title={new Date(d.at).toLocaleString()}>{ago(d.at)}</time>}<span className="gap" /><span className="note">for “{d.ritual_name}”</span></header>
        {d.note && <Prose md={d.note} />}
    </section>;
}
function Place({ issue: i }: { issue: Issue }) {
    const d = decisionOn(i);
    return d?.kind === 'triage' && <Choice yes="Accept" no="Cancel ticket" on={d} more={<button onClick={() => show(pickRepeat(i))}>A repeat of… <Keys k="m m" /></button>}><p className="note">{i.priority === 'no_priority' && !i.assignee_id ? 'New, and not placed yet. Accept moves it to Todo.' : 'Placed: it’s in the backlog, and leaves this list when you do. Accept moves it to Todo instead.'}</p></Choice>;
}

function Description({ issue: i }: { issue: Issue }) {
    /** What's been typed since the last save, and the text it was typed over. */
    const text = useRef<string | null>(null), over = useRef<string | null>(null), timer = useRef(0), sent = useRef<{ id?: string; base: string } | null>(null), base = useRef('');
    const save = () => {
        clearTimeout(timer.current);
        const t = text.current;
        text.current = null;
        if (t === null || t.trim() === over.current!.trim()) return;
        // An earlier part of these words that was refused: this has it all, so it takes its place.
        const was = sent.current;
        if (was?.id && was.base === base.current && changes.group(was.id).length) changes.discard(was.id);
        sent.current = { id: change([i.id], { description: t }, 'description edited', false, { description: over.current })?.changes[0]?.id, base: base.current };
        over.current = t;
    };
    const leave = () => { save(); over.current = null; sent.current = null; };
    useEffect(() => { flush.add(save); return () => { flush.delete(save); leave(); }; }, []);
    return <div className="description"><Writing value={i.description ?? ''} label="Description" hint="Add a description…" onLeave={leave} into={(h) => { current.describe = h.focus; }}
        onChange={(md, before) => { base.current = before; over.current ??= before; text.current = md; clearTimeout(timer.current); timer.current = window.setTimeout(save, 2500); }} /></div>;
}

/** Files on the ticket that nothing written on it shows. */
function Files({ issue: i }: { issue: Issue }) {
    const files = data.files.get(i.id), said = [i.description ?? '', ...(data.comments.get(i.id) ?? []).map((c) => c.content), ...(data.activity.get(i.id) ?? []).filter((a) => a.activity_type === 'ritual_attested').map((a) => a.new_value ?? '')].join('\n');
    const loose = files?.filter((f) => !said.includes(`/api/attachments/${f.id}/content`)) ?? [], key = loose.map((f) => f.id).join();
    const html = useMemo(() => {
        const box = new DOMParser().parseFromString('', 'text/html').body;
        for (const f of loose) {
            const el = box.ownerDocument.createElement(f.content_type.startsWith('image/') ? 'img' : 'a');
            if (el.tagName === 'IMG') { el.setAttribute('src', f.url); el.setAttribute('alt', f.filename); } else { el.setAttribute('href', f.url); el.textContent = f.filename; }
            box.append(el);
        }
        mark(box);
        return box.innerHTML;
    }, [key]);
    if (files === null) return <p className="note">The files on this ticket could not be loaded.</p>;
    return html ? <section className="files" aria-label="Files"><h2>Files</h2><Shown html={html} className="prose thumbs" /></section> : null;
}

/** A ticket in one line, on a page about something else. */
export const Row = ({ issue: k, note, onClick }: { issue: Issue; note?: string; onClick: () => void }) => (
    <button className="kid" onClick={onClick}><PriorityIcon is={k.priority} /><span className="key">{k.identifier}</span><StatusIcon is={k.status} /><span className="title">{k.title}</span><span className="gap" />{note && <span className="note">{note}</span>}<Face id={k.assignee_id} /></button>
);
function Kids({ kids, over }: { kids: Issue[]; over: number }) {
    const [every, setEvery] = useState(false);
    const list = every ? kids : kids.filter(isOpen).slice(0, 8);
    return (
        <section className="kids">
            <h2>Sub-issues <span className="note">{over} of {kids.length} finished</span></h2>
            {list.map((k) => <Row key={k.id} issue={k} onClick={() => openIssue(k.id, { ids: kids.map((x) => x.id), title: 'Sub-issues' })} />)}
            {list.length < kids.length && <button className="quiet" onClick={() => setEvery(true)}>Show all {kids.length}</button>}
        </section>
    );
}

export const who = (id: string | null, name?: string | null) => (id && data.known.get(id)?.name) || name || 'Someone';
function say(a: Activity): string | null {
    const quoted = (v: string | null) => (v ? v.replace(/_/g, ' ') : '');
    switch (a.activity_type) {
        case 'created': return 'created the issue';
        case 'status_changed': return `moved it from ${statusName[a.old_value as Issue['status']] ?? quoted(a.old_value)} to ${statusName[a.new_value as Issue['status']] ?? quoted(a.new_value)}`;
        case 'priority_changed': return a.new_value === 'no_priority' ? 'removed the priority' : `set the priority to ${priorityName[a.new_value as Issue['priority']] ?? quoted(a.new_value)}`;
        case 'assigned': return a.new_value === a.user_id ? 'took it on' : `assigned it to ${who(a.new_value)}`;
        case 'unassigned': return `took it off ${who(a.old_value)}`;
        case 'labeled': return `added the label ${a.new_value ?? ''}`;
        case 'unlabeled': return `removed the label ${a.old_value ?? ''}`;
        case 'moved_to_sprint': return `moved it to ${a.sprint_name ?? 'a sprint'}`;
        case 'removed_from_sprint': return `took it out of ${a.sprint_name ?? 'the sprint'}`;
        case 'ritual_attested': return a.field_name ? `answered ${a.field_name}` : 'said what was done';
        case 'ritual_approved': return `approved ${a.new_value ?? 'the work'}${a.field_name ? `: ${a.field_name}` : ''}`; // the other way round from the rest
        case 'ritual_rejected': return `sent it back${a.new_value ? `: ${a.new_value}` : ''}`;
        case 'lease_expired': return 'let the claim run out';
        case 'moved': return `moved it from ${a.old_value} to ${a.new_value}`;
        case 'updated': return a.field_name ? `changed the ${a.field_name.replace(/_id$/, '').replace(/^issue_/, '').replace('parent', 'epic').replace(/_/g, ' ')}` : 'edited it';
        default: return null;
    }
}
export const Remark = ({ said: c }: { said: Comment }) => (
    <div className="comment" data-unsent={c.unsent || undefined}><header><Face id={c.author_id ?? 'gone'} /><b>{who(c.author_id, c.author_name)}</b><time title={new Date(c.created_at).toLocaleString()}>{ago(c.created_at)}</time></header><Prose md={c.content} /></div>
);
type Bit = { at: string; c?: Comment; a?: Activity; text?: string };
/** Undone a moment later, it's one thing that happened: with the first half folded away, the second says something odd. */
function thereAndBack(all: Bit[]): Bit[] {
    const out: Bit[] = [];
    for (const b of all) {
        const was = out.at(-1), x = was?.a, y = b.a;
        const back = x && y && x.activity_type === 'status_changed' && y.activity_type === x.activity_type && x.user_id === y.user_id && x.old_value === y.new_value && x.new_value === y.old_value && Date.parse(b.at) - Date.parse(was!.at) < 10 * 60_000;
        if (back) out[out.length - 1] = { at: b.at, a: y, text: `moved it to ${statusName[y.old_value as Issue['status']] ?? y.old_value} and back to ${statusName[y.new_value as Issue['status']] ?? y.new_value}` };
        else out.push(b);
    }
    return out;
}

/** `above`: what somebody said that's shown already, in full. */
function Thread({ issue: i, above, shown }: { issue: Issue; above?: Line['words']; /** The report that's shown already. */ shown?: string | null }) {
    const comments = data.comments.get(i.id), activity = data.activity.get(i.id);
    const [every, setEvery] = useState(false);
    const [text, setText] = useState(() => reply.get(i.id));
    const editor = useRef<Hand>(null);
    const end = useRef<HTMLDivElement>(null);
    useEffect(() => { current.reply = () => { editor.current?.focus(); end.current?.scrollIntoView({ block: 'nearest' }); }; }, []);
    const bits = useMemo(() => {
        const all: Bit[] = [...(comments ?? []).map((c) => ({ at: c.created_at, c })), ...(activity ?? []).map((a) => ({ at: a.created_at, a, text: say(a) ?? undefined })).filter((b) => b.text)];
        return thereAndBack(all.sort((a, b) => a.at.localeCompare(b.at)));
    }, [comments, activity]);
    // Long runs of small changes fold; what people said never does.
    const folded = every ? bits : bits.filter((b, n) => b.c || (b.a?.activity_type === 'ritual_attested' && b.a.new_value) || n === 0 || !bits[n + 1]?.a || !bits[n - 1]?.a);
    // Nobody reads what's handed back to who isn't here any more.
    const gave = i.assignee_id === data.me ? [...(activity ?? [])].reverse().find((a) => a.activity_type === 'assigned' && a.new_value === data.me && a.user_id !== data.me)?.user_id : null, giver = gave && data.people.has(gave) ? gave : null;
    const send = (how: 'send' | 'send+') => {
        const say = text.trim();
        if (!say) return;
        setText(''); reply.set(i.id, '');
        editor.current?.clear();
        // Answered: the list may go on to the next one.
        place(listKey(where())).hold = null;
        (document.activeElement as HTMLElement)?.blur();
        // Answered is dealt with: its notices are put away.
        const asked = where().view === 'desk' ? data.inbox.filter((e) => e.issue_id === i.id && ['mention', 'assignment'].includes(e.kind)) : [];
        answerOn(i.id, say, (how === 'send+' && giver) || null, asked);
    };
    return (
        <section className="thread">
            <h2>Activity {bits.length > folded.length && <button className="quiet" onClick={() => setEvery(true)}>Show {bits.length - folded.length} more {bits.length - folded.length === 1 ? 'change' : 'changes'}</button>}</h2>
            {data.unread.has(i.id) && <p className="event" role="alert"><span>What was said here could not be loaded. Trying again…</span></p>}
            {!activity && !isNew(i.id) && !data.unread.has(i.id) && <p className="event loading"><span>Loading what was said…</span></p>}
            {folded.map((b) => b.c && above && b.c.author_id === above.by && b.c.content.trim() === above.text.trim() ? (
                <p key={b.c.id} className="event"><Face id={b.c.author_id ?? 'gone'} size={14} /><span><b>{who(b.c.author_id, b.c.author_name)}</b> wrote the words at the top of this page</span><time title={new Date(b.at).toLocaleString()}>{ago(b.at)}</time></p>
            ) : b.c ? (
                <Remark key={b.c.id} said={b.c} />
            ) : b.a!.activity_type === 'ritual_attested' && b.a!.new_value && b.a!.new_value !== shown ? (
                <div key={b.a!.id} className="comment"><header><Face id={b.a!.user_id ?? 'gone'} /><b>{who(b.a!.user_id, b.a!.user_name)}</b><span className="note">{b.text}</span><time title={new Date(b.at).toLocaleString()}>{ago(b.at)}</time></header><Prose md={b.a!.new_value} /></div>
            ) : (
                <p key={b.a!.id} className="event"><Face id={b.a!.user_id ?? 'gone'} size={14} /><span><b>{who(b.a!.user_id, b.a!.user_name)}</b> {b.text}</span><time title={new Date(b.at).toLocaleString()}>{ago(b.at)}</time></p>
            ))}
            <div className="reply" ref={end}>
                <Writing value={text} label="Reply" hint="Leave a comment…" into={(e) => { editor.current = e; }} onChange={(md) => { setText(md); reply.set(i.id, md); }} onSend={send} />
                <footer>
                    {!text.trim() && <span className="note"><Keys k="r" /> to reply</span>}
                    {giver && <button disabled={!text.trim()} onClick={() => send('send+')}>Reply and hand back to {who(giver).split(' ')[0]} <Keys k="mod+shift+enter" /></button>}
                    <button className="main" disabled={!text.trim()} onClick={() => send('send')}>Comment <Keys k="mod+enter" /></button>
                </footer>
            </div>
        </section>
    );
}

export function Properties({ issue: i, on }: { issue: Issue; on?: Subject }) {
    const s: Subject = on ?? { get issues() { return [data.issues.get(changes.real(i.id)) ?? i]; }, apply: (p, label) => { change([i.id], p, label); } };
    const sprint = data.sprints.find((x) => x.id === i.sprint_id), epic = i.parent_id ? data.issues.get(i.parent_id) : null;
    const row = (part: string, name: string, make: (s: Subject) => MenuSpec, icon: React.ReactNode, value: React.ReactNode, empty = false) => (
        <button className="prop" data-prop={part} data-empty={empty || undefined} title={name} onClick={(e) => show({ ...make(s), at: e.currentTarget.getBoundingClientRect(), about: undefined })}>{icon}<span>{value}</span></button>
    );
    return <>
        {row('status', 'Status', pickStatus, <StatusIcon is={i.status} />, statusName[i.status])}
        {row('priority', 'Priority', pickPriority, <PriorityIcon is={i.priority} />, i.priority === 'no_priority' ? 'Priority' : priorityName[i.priority], i.priority === 'no_priority')}
        {row('assignee', 'Assignee', pickAssignee, <Face id={i.assignee_id} />, i.assignee_id ? who(i.assignee_id) : 'Assignee', !i.assignee_id)}
        {row('kind', 'Type', pickKind, <Icon is="kind" />, kindName[i.issue_type], i.issue_type === 'task')}
        {row('labels', 'Labels', pickLabels, i.labels.length ? <span className="dots">{i.labels.slice(0, 3).map((l) => <Dot key={l.id} c={l.color} />)}</span> : <Icon is="tag" />, i.labels.length ? i.labels.map((l) => l.name).join(', ') : 'Labels', !i.labels.length)}
        {row('estimate', 'Estimate', pickEstimate, <Icon is="point" />, i.estimate === null ? 'Estimate' : points(i.estimate), i.estimate === null)}
        {row('sprint', 'Sprint', pickSprint, <Icon is="sprint" />, sprint?.name ?? 'Sprint', !sprint)}
        {i.issue_type !== 'epic' && row('epic', 'Epic', pickEpic, <Icon is="parent" />, epic?.title ?? 'Epic', !epic)}
    </>;
}

function Details({ issue: i }: { issue: Issue }) {
    const others = (how: How) => [...new Set(tiesOf(i.id, how))].map((o) => data.issues.get(o)).filter((x): x is Issue => !!x);
    return (
        <aside className="details">
            <Properties issue={i} />
            {([['blocked_by', 'Blocked by'], ['blocks', 'Blocks'], ['duplicated_by', 'Repeated by'], ['relates_to', 'Related']] as const).map(([type, name]) => others(type).length > 0 && (
                <div key={type} className="related"><h3>{name}</h3>{others(type).map((o) => <button key={o.id} className="prop tall" onClick={() => openIssue(o.id)}><StatusIcon is={o.status} /><span>{o.title}</span></button>)}</div>
            ))}
            <p className="note">{who(i.creator_id, i.creator_name)} created this {day(i.created_at)}</p>
        </aside>
    );
}
