// The right: what you're on.
import { createEffect, createMemo, createSignal, For, type JSX, on, Show } from 'solid-js';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { ask, follow, left, goIn, inside, part, parts, readAhead, said, setInside, setPart, trail, viewing, goOut } from './nav';
import { arrived, children, data, labelOf, person } from './store';
import { ago, Cap, Face, Field as Text, PriorityIcon, Row, StatusIcon } from './parts';
import { IssueRow } from './List';
import { openBox, valueOf } from './box';
import type { Activity } from './types';
import type { Field } from './words';
import { backTo, draft, keepDraft, send, stopWriting, writing, type Writing } from './writing';
import { CTRL } from './keys';

const html = (md: string) => DOMPurify.sanitize(marked.parse(md, { async: false, gfm: true, breaks: true }) as string, { FORBID_TAGS: ['form', 'input', 'style'] });
const Words = (p: { md: string }) => { const h = createMemo(() => html(p.md)); return <div class="words" innerHTML={h()} />; };

/** Where you write: a reply, a reason, a ticket's text. */
export function Write(p: { w: Writing }) {
  const [text, setText] = createSignal(draft(p.w));
  const back = () => backTo(p.w), first = (id?: string) => person(id ?? null)?.name.split(' ')[0];
  const label = () => ({ say: p.w.ask?.kind === 'mention' ? `Answer ${p.w.ask.who}` : 'Say something', no: `Why it's going back to ${p.w.ask?.who}`, body: 'What is it about?', title: 'Title', comment: 'Change your comment' })[p.w.kind];
  const leave = () => { keepDraft(p.w, text()); stopWriting(); };
  const at = (el: HTMLTextAreaElement) => el.value.slice(0, el.selectionStart).match(/@([\w-]*)$/);
  const [who, setWho] = createSignal<string | null>(null);
  const guess = (el: HTMLTextAreaElement) => { const m = at(el); setWho(m ? data.people.find((x) => x.user_id !== data.me.id && x.mention_handle?.startsWith(m[1].toLowerCase()))?.mention_handle ?? null : null); };
  const key = (e: KeyboardEvent, el: HTMLTextAreaElement) => {
    const ctrl = e.ctrlKey || e.metaKey;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); leave(); }
    else if (e.key === 'Enter' && (ctrl || p.w.kind === 'title')) { e.preventDefault(); send(p.w, text(), e.shiftKey); }
    else if (e.key === 'Tab') {
      e.preventDefault(); const m = at(el);
      if (m && who()) { const s = el.selectionStart; el.setRangeText(`@${who()} `, s - m[0].length, s, 'end'); setText(el.value); setWho(null); }
    }
  };
  return (
    <div class="write" classList={{ dock: p.w.kind === 'say' || p.w.kind === 'no', big: p.w.kind === 'title' }}>
      <Show when={p.w.kind === 'say' || p.w.kind === 'no'}><label>{label()}</label></Show>
      <Text value={text()} label={p.w.kind === 'no' ? 'Say what needs to change' : p.w.kind === 'say' ? 'Write…' : label()} onInput={(v) => { setText(v); guess(document.activeElement as HTMLTextAreaElement); }} onKey={key} />
      <div class="ends">
        <Show when={who()}><span class="hint"><Cap k="Tab" /> @{who()}</span></Show>
        <button class="hint" disabled={!text().trim() && p.w.kind !== 'body'} onClick={() => send(p.w, text())}><Cap k={p.w.kind === 'title' ? '↵' : `${CTRL}↵`} /> {p.w.kind === 'no' ? 'send back' : p.w.kind === 'say' ? 'send' : 'save'}</button>
        <Show when={back()}><button class="hint" disabled={!text().trim()} onClick={() => send(p.w, text(), true)}><Cap k={`${CTRL}Shift ↵`} /> send, and hand back to {first(back())}</button></Show>
        <button class="hint" onClick={leave}><Cap k="Esc" /> keep for later</button>
      </div>
    </div>
  );
}

const DID: Record<string, (a: Activity) => string | null> = {
  created: () => 'created this', status_changed: (a) => `moved it to ${labelOf('status', a.new_value)}`, priority_changed: (a) => `made it ${labelOf('priority', a.new_value)}`,
  assigned: (a) => `gave it to ${person(a.new_value)?.name ?? a.new_value ?? 'someone'}`, unassigned: () => 'took the owner off', labeled: (a) => `labelled it ${a.new_value ?? ''}`, unlabeled: (a) => `took off ${a.old_value ?? 'a label'}`,
  moved_to_sprint: (a) => `put it in ${a.sprint_name ?? 'a sprint'}`, removed_from_sprint: () => 'took it out of the sprint', ritual_attested: () => 'asked for a review',
  ritual_approved: () => 'approved the work', ritual_rejected: (a) => `sent it back${a.new_value ? `: “${a.new_value}”` : ''}`, lease_expired: () => 'let the claim run out',
};
const REL: Record<string, string> = { blocked_by: 'Blocked by', blocks: 'Blocks', relates_to: 'Related', duplicates: 'Duplicate of', duplicated_by: 'Duplicated by' };

export function Reader() {
  let el!: HTMLElement;
  const issue = () => { const v = viewing(); return v ? data.issues[v] : undefined; };
  const thread = () => { const v = viewing(); return v ? data.threads[v] : undefined; };
  createEffect(on(viewing, (id, was) => { if (was) left.set(was, { part: lastPart, top: lastTop }); el.scrollTop = left.get(id ?? '')?.top ?? 0; if (id && !data.issues[id]) void readAhead(); readAhead(); }));
  // Kept as it changes: by the time the ticket has, it's too late to ask.
  let lastTop = 0, lastPart = 'title';
  createEffect(on([part, inside], () => { if (inside()) { const p = part(); queueMicrotask(() => { if (part() === p) lastPart = p; }); } else lastPart = 'title'; }));
  // Someone may have changed under you: stay on a part that exists.
  createEffect(() => { const all = parts(); if (all.length && !all.includes(part())) setPart(all[0]); });
  const Part = (p: { k: string; class?: string; children: JSX.Element }) => (
    <div class={`part ${p.class ?? ''}`} classList={{ on: inside() && part() === p.k }} data-part={p.k} onClick={() => { if (getSelection()?.toString()) return; setInside(true); setPart(p.k); }}>{p.children}</div>
  );
  const Fact = (p: { k: Field; icon?: JSX.Element; none?: boolean }) => <button class="fact" classList={{ none: p.none }} onClick={(e) => { e.stopPropagation(); openBox(p.k, [issue()!.id]); }}>{p.icon}{valueOf(issue()!, p.k)}</button>;
  const talk = createMemo(() => {
    const t = thread();
    if (!t) return [];
    const quiet = t.activity.filter((a) => DID[a.activity_type]?.(a)).map((a) => ({ at: a.created_at, a, c: undefined }));
    // Changed your mind within a couple of minutes: only where it ended up.
    const kind = (a: Activity) => a.activity_type.replace('unassigned', 'assigned').replace('unlabeled', 'labeled');
    const kept = quiet.filter((x, n) => !quiet.slice(n + 1).some((y) => y.a.user_name === x.a.user_name && kind(y.a) === kind(x.a) && kind(x.a) !== 'labeled' && +new Date(y.at) - +new Date(x.at) < 120000));
    return [...kept, ...said(viewing()!).map((c) => ({ at: c.created_at, c, a: undefined }))].sort((x, y) => x.at.localeCompare(y.at));
  });
  const w = (kind: string) => (writing()?.kind === kind && writing()!.issue === viewing() ? writing()! : undefined);
  return (
    <section class="right" classList={{ dim: !inside() && !writing() }}>
      <div class="reader" ref={el as HTMLDivElement} onScroll={() => (lastTop = el.scrollTop)}>
        <Show when={ask()?.text ? ask() : undefined}>{(a) => (
          <Part k="ask" class="ask">
            <header><Face id={a().whoId} name={a().who} /><b>{a().who} {a().verb}</b><Show when={a().ritual}><span>{a().ritual}</span></Show><time>{a().at && ago(a().at)}</time></header>
            <Words md={a().text!} />
          </Part>
        )}</Show>
        <Show when={issue()}>{(i) => (
          <article>
            <Show when={trail().length}><button class="hint" onClick={() => goOut()}><Cap k="Esc" /> back to {data.issues[trail().at(-2) ?? '']?.identifier ?? 'where you were'}</button></Show>
            <Part k="title">
              <Show when={w('title')} fallback={<h1>{i().title}</h1>}>{(x) => <Write w={x()} />}</Show>
              <div class="facts">
                <span class="id">{i().identifier}</span>
                <Fact k="status" icon={<StatusIcon s={i().status} />} /><Fact k="priority" icon={<PriorityIcon p={i().priority} />} none={i().priority === 'no_priority'} />
                <Fact k="assignee_id" icon={<Face id={i().assignee_id} />} none={!i().assignee_id} /><Fact k="estimate" none={i().estimate == null} /><Fact k="issue_type" />
                <Fact k="parent_id" none={!i().parent_id} /><Fact k="sprint_id" none={!i().sprint_id} /><Fact k="label" none={!i().labels.length} />
              </div>
            </Part>
            <Part k="body">
              <Show when={w('body')} fallback={<Show when={i().description} fallback={<p class="nothing">{arrived[i().id] ? 'No text yet.' : ' '}</p>}><Words md={i().description!} /></Show>}>{(x) => <Write w={x()} />}</Show>
            </Part>
            <Show when={children(i().id).length}>
              <h3>Parts<span>{children(i().id).filter((c) => c.status === 'done').length} of {children(i().id).length} done</span></h3>
              <For each={children(i().id).map((c) => c.id)}>{(id) => <IssueRow id={id} part={'child:' + id} on={inside() && part() === 'child:' + id} press={() => { setInside(true); setPart('child:' + id); }} enter={() => follow(id)} />}</For>
            </Show>
            <Show when={thread()?.relations.length}>
              <For each={thread()!.relations}>{(r) => <Row part={'rel:' + r.related_issue_id} on={inside() && part() === 'rel:' + r.related_issue_id} lead={<StatusIcon s={r.related_issue_status} />} id={r.related_issue_identifier} title={<><b>{REL[r.relation_type] ?? r.relation_type}</b><span>{r.related_issue_title}</span></>} onPress={() => { setInside(true); setPart('rel:' + r.related_issue_id); }} onEnter={() => follow(r.related_issue_id)} />}</For>
            </Show>
            <div class="talk">
              <For each={talk()}>{(t) => (
                <Show when={t.c} fallback={<p class="did" classList={{ verdict: /approved|rejected/.test(t.a!.activity_type) }}><b>{t.a!.user_name}</b> {DID[t.a!.activity_type](t.a!)}<time>{ago(t.at)}</time></p>}>{(c) => (
                  <Part k={'say:' + c().id} class="say">
                    <header><Face id={c().author_id} name={c().author_name} /><b>{c().author_name}</b><time>{c().waiting ? 'sending' : ago(c().created_at)}</time></header>
                    <Show when={writing()?.comment?.id === c().id} fallback={<Words md={c().content} />}><Write w={writing()!} /></Show>
                  </Part>
                )}</Show>
              )}</For>
            </div>
          </article>
        )}</Show>
      </div>
      <Show when={w('say') ?? w('no')} keyed>{(x) => <Write w={x} />}</Show>
    </section>
  );
}
void goIn; void on;
