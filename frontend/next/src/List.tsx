// The left: where you are.
import { createEffect, createMemo, createSignal, For, on, onMount, Show } from 'solid-js';
import { askMap, cursor, goIn, groups, goTo, ids, inside, lines, moved, narrow, picked, pickedIds, place, setInside, setNarrow, step, to, togglePick } from './nav';
import { openBox, valueOf } from './box';
import { data, decided, inProject, inTheWayOf, person, project, sprintNow } from './store';
import { ago, Cap, Face, PriorityIcon, Row, StatusIcon } from './parts';
import type { Ask } from './types';
import { isOpen, points } from './words';

const H = 32;

function AskRow(p: { a: Ask }) {
  const title = () => p.a.entries[0]?.issue_title ?? p.a.entries[0]?.document_title ?? p.a.entries[0]?.title;
  return (
    <Row on={cursor() === p.a.id} lead={<Face id={p.a.whoId} name={p.a.who} />} title={<><b>{p.a.who?.split(' ')[0]} {p.a.verb}</b><span>{title()}</span></>} tail={<time>{ago(p.a.at)}</time>}
      onPress={() => { to(p.a.id); setInside(false); }} onEnter={() => goIn(p.a.id)} onMenu={() => { to(p.a.id); openBox('do'); }} />
  );
}
export function IssueRow(p: { id: string; part?: string; on?: boolean; pick?: boolean; press: () => void; enter?: () => void }) {
  const i = () => data.issues[p.id];
  // Rows stay put when they change, so one that belongs under another heading says so.
  const now = () => { const g = p.pick && place() === 'issues' ? groups().find((x) => x.ids.includes(p.id))?.name : undefined, s = valueOf(i(), 'status'); return g && g !== s && g !== 'Says it inside' ? s : undefined; };
  return (
    <Show when={i()}>
      <Row on={p.on} part={p.part} picked={!!picked[p.id]} quiet={!isOpen(i().status)} id={i().identifier} title={i().title}
        lead={<><PriorityIcon p={i().priority} /><StatusIcon s={i().status} /></>}
        tail={<><Show when={now()}><span>now {now()}</span></Show><Show when={isOpen(i().status) && decided[p.id] ? decided[p.id] : place() === 'sprint' ? inTheWayOf(i()) : data.blocked[p.id] && isOpen(i().status) && 'blocked'}>{(why) => <em classList={{ good: why() === 'approved' }}>{why()}</em>}</Show><Show when={i().estimate != null}><span class="pts">{i().estimate}</span></Show><Face id={i().assignee_id} /></>}
        onPick={p.pick ? (e) => { if (e.shiftKey) { const all = ids(), a = all.indexOf(cursor()), b = all.indexOf(p.id); all.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((x) => !picked[x] && togglePick(x)); } else togglePick(p.id); to(p.id); } : undefined}
        onPress={p.press} onEnter={p.enter} onMenu={p.pick ? () => { if (!picked[p.id]) to(p.id); openBox('do'); } : undefined} />
    </Show>
  );
}

/** How the sprint is going: one sentence, one bar. */
function SprintLine() {
  const all = createMemo(() => inProject().filter((i) => i.sprint_id === sprintNow()?.id && i.issue_type !== 'epic'));
  const left = () => all().filter((i) => isOpen(i.status)).reduce((n, i) => n + (i.estimate ?? 1), 0);
  const s = () => sprintNow()!;
  const over = () => s().budget != null && s().points_spent > s().budget!;
  const word = () => (s().limbo ? 'Closed, and waiting on its rituals' : over() ? `Over by ${points(s().points_spent - s().budget!)}. Close the sprint to go on`
    : s().budget == null ? 'No budget set' : left() + s().points_spent > s().budget! ? `What's left won't fit: ${points(left())} to do, room for ${s().budget! - s().points_spent}` : 'On course: what’s left fits');
  return (
    <Show when={sprintNow()} fallback={<div class="sprint">No sprint is running</div>}>
      <div class="sprint" classList={{ bad: over() }}>
        <p><b>{word()}</b><span>{s().name} · {s().points_spent}{s().budget != null ? ` of ${s().budget}` : ''} points spent, {left()} to do</span></p>
        <Show when={s().budget}><div class="bar"><i style={{ width: `${Math.min(100, (100 * s().points_spent) / s().budget!)}%` }} /><i class="left" style={{ width: `${Math.max(0, Math.min(100 - (100 * s().points_spent) / s().budget!, (100 * left()) / s().budget!))}%` }} /></div></Show>
      </div>
    </Show>
  );
}

export function List() {
  let el!: HTMLDivElement;
  const [top, setTop] = createSignal(0), [height, setHeight] = createSignal(900);
  onMount(() => new ResizeObserver(() => setHeight(el.clientHeight)).observe(el));
  const from = createMemo(() => Math.max(0, Math.floor(top() / H) - 6));
  const seen = createMemo(() => lines().slice(from(), from() + Math.ceil(height() / H) + 12).map((l) => l.id));
  const lineAt = createMemo(() => new Map(lines().map((l, i) => [l.id, i])));
  // Keep the row you're on in sight, with one to spare; a group's name comes along with its first row.
  createEffect(on([cursor, place, lines], () => {
    const i = lineAt().get(cursor());
    if (i === undefined) { if (!cursor()) el.scrollTop = 0; return; }
    const y = i * H, room = el.clientHeight, head = lines()[i - 1]?.head ? 2 : 1;
    if (y - head * H < el.scrollTop) el.scrollTop = y - head * H;
    else if (y + 2 * H > el.scrollTop + room) el.scrollTop = y + 2 * H - room;
    setTop(el.scrollTop);
  }));
  const press = (id: string) => { to(id); setInside(false); };
  return (
    <section class="list" classList={{ dim: inside() }}>
      <Show when={place() === 'sprint'}><SprintLine /></Show>
      <Show when={place() === 'issues' && (narrow() || moved() || pickedIds().length)}>
        <div class="about">
          <Show when={pickedIds().length} fallback={<Show when={narrow()} fallback={<span />}><button onClick={() => openBox('find')}>{narrow()}</button><span class="n">{ids().length.toLocaleString()}</span><button class="off" onClick={() => setNarrow('')}>show all</button></Show>}>
            <b>{pickedIds().length} picked</b>
          </Show>
          <Show when={moved()}><button class="off end" onClick={() => goTo('issues')}><Cap k="2" /> sort again: {moved()} changed</button></Show>
        </div>
      </Show>
      <div class="scroll" ref={el} onScroll={() => setTop(el.scrollTop)}>
        <div style={{ height: `${lines().length * H + 8}px` }}>
          <For each={seen()}>{(id) => {
            const line = () => lines()[lineAt().get(id) ?? -1];
            return (
              <Show when={line()}>
                <div class="at" style={{ transform: `translateY(${lineAt().get(id)! * H}px)` }}>
                  <Show when={!line().head} fallback={<h2>{line().head}<span>{line().count}</span></h2>}>
                    <Show when={place() === 'needs'} fallback={<IssueRow id={id} on={cursor() === id} pick press={() => press(id)} enter={() => goIn(id)} />}>
                      <Show when={askMap().get(id)}>{(a) => <AskRow a={a()} />}</Show>
                    </Show>
                  </Show>
                </div>
              </Show>
            );
          }}</For>
        </div>
        <Show when={!ids().length}>
          <p class="empty">{place() === 'needs' ? 'Nothing needs you.' : place() === 'sprint' ? 'Nothing in this sprint yet.' : narrow() ? `Nothing says “${narrow()}”.` : `No tickets in ${project()?.name} yet.`}
            <br /><Show when={place() === 'needs'} fallback={<button onClick={() => openBox('new')}>Create one <Cap k="c" /></button>}><button onClick={() => goTo('issues')}>See the tickets <Cap k="2" /></button></Show></p>
        </Show>
      </div>
    </section>
  );
}
void step; void person;
