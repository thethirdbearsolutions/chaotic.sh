// The one box, always in the same place, always saying who it's talking about.
import { createEffect, For, Show } from 'solid-js';
import { box, boxGo, boxOut, choose, closeBox, openBox, options, sel, setSel, setText, setWords, subject, text, words, type Mode, type Option } from './box';
import { data, project, source, tell } from './store';
import { cursor, ids, narrow, step } from './nav';
import { Cap, Face, Field, PriorityIcon, Row, StatusIcon } from './parts';
import { FIELD, read, type Field as Kind, type Word } from './words';
import { CTRL } from './keys';
import { startWriting } from './writing';

const Lead = (p: { o: Option }) => <>{(() => {
  const x = p.o.word, i = p.o.id ? data.issues[p.o.id] : undefined;
  if (i) return <StatusIcon s={i.status} />;
  if (x?.kind === 'status') return <StatusIcon s={x.value} />;
  if (x?.kind === 'priority') return <PriorityIcon p={x.value} />;
  if (x?.kind === 'assignee_id') return <Face id={x.value} />;
  if (x?.kind === 'label') return <i class="dot" style={{ background: data.labels.find((l) => l.id === x.value)?.color }} />;
  return null;
})()}</>;
const Said = (p: { said: Word[]; rest: string[]; lost: string }) => (
  <p class="said">
    <For each={p.said}>{(x) => <span>{x.not ? 'not ' : ''}<Lead o={{ title: '', word: x, run() {} }} />{x.text}</span>}</For>
    <Show when={p.rest.length}><em classList={{ bad: p.lost === 'unknown' }}>{p.lost === 'unknown' ? `not a word I know: ${p.rest.join(' ')}` : `says “${p.rest.join(' ')}”`}</em></Show>
  </p>
);
const SECTION: Record<string, string> = { go: 'Anywhere', open: 'Open', new: 'Or' };
const ASK: Partial<Record<Mode, string>> = { do: 'Say what it should be, or find anything', find: 'Narrow the list: urgent wren, not done, in webhooks, or any words', new: 'What needs doing?' };

export function Box() {
  let input: HTMLTextAreaElement | undefined, menu: HTMLDivElement | undefined, second: HTMLTextAreaElement | undefined;
  // The field is always on the page, so the key after the one that opens the box has somewhere to go.
  createEffect(() => { const b = box(); if (b) { input?.focus(); } else { input?.blur(); } });
  createEffect(() => { sel(); menu?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); });
  const key = (e: KeyboardEvent) => {
    e.stopPropagation();
    const ctrl = e.ctrlKey || e.metaKey, b = box()!;
    const stop = () => e.preventDefault();
    if (e.key === 'Escape') { stop(); boxOut(); }
    else if (e.key === 'Enter') { stop(); if (e.isComposing) return; boxGo(ctrl ? (issue) => startWriting({ kind: 'body', issue }) : undefined); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { stop(); const by = e.key === 'ArrowDown' ? 1 : -1; if (b.mode === 'find') step(by); else if (options().length) setSel((sel() + by + options().length) % options().length); }
    else if (e.key === 'Tab') { stop(); if (b.mode === 'new') (document.activeElement === input ? second : input)?.focus(); }
    else if (e.key === 'Backspace' && !text() && !b.door) { stop(); boxOut(); }
    else if (ctrl && e.key.toLowerCase() === 'k') { stop(); if (b.mode === 'do') closeBox(); else openBox('do', b.ids); }
    else if (/^[1-9]$/.test(e.key) && !ctrl && !text() && b.mode !== 'do') { const o = options().find((x) => x.key === e.key); if (o) { stop(); choose(o); } }
  };
  const about = () => { const s = subject(); if (!s) return ''; return s.many ? `${s.many} tickets` : `${s.one!.identifier}  ${s.one!.title}`; };
  const name = () => { const m = box()?.mode; return m && m in FIELD ? FIELD[m as Kind] : ''; };
  return (
    <>
      <Show when={box()}><div class="veil" onMouseDown={(e) => { e.preventDefault(); if (box()?.mode === 'find') closeBox(); else { closeBox(); } }} /></Show>
      <div class="box" classList={{ open: !!box() }} onMouseDown={(e) => { if (!box()) { e.preventDefault(); openBox('do'); } }}>
        <Show when={box() && box()!.mode !== 'find'}><p class="about-it">{box()!.mode === 'new' ? `New ticket in ${project()?.name}` : about() || 'Nothing chosen'}</p></Show>
        <div class="line">
          <Show when={name()}><b>{name()}</b></Show>
          <Field one lazy el={(x) => (input = x)} value={text()} label={box() ? ASK[box()!.mode] ?? 'Which?' : 'Say or find anything'} onInput={setText} onKey={key} />
          <Show when={!box()}><Cap k="Space" /></Show>
        </div>
        <Show when={box()?.mode === 'new'}>
          <div class="line second">
            <Field one lazy el={(x) => (second = x)} value={words()} label="bug  high  wren  3  in audit log" onInput={setWords} onKey={key} />
            <Show when={!words()}><Cap k="Tab" /></Show>
          </div>
          <Show when={words().trim()}>{(() => { const r = () => read(words(), source()); return <Said said={r().said} rest={r().rest} lost="unknown" />; })()}</Show>
          <div class="ends"><button class="hint" onClick={() => boxGo()}><Cap k="↵" /> create</button><button class="hint" onClick={() => boxGo((issue) => startWriting({ kind: 'body', issue }))}><Cap k={`${CTRL}↵`} /> create, and write more</button></div>
        </Show>
        <Show when={box()?.mode === 'find'}>
          <Show when={!text().trim()}><p class="said">Try <For each={['new', 'mine', 'blocked', 'urgent todo', 'not done nobody']}>{(t) => <button onClick={() => { setText(t); input!.focus(); }}>{t}</button>}</For></p></Show>
          <Show when={text().trim()}>{(() => { const r = () => read(text(), source(), true); return <Said said={r().said} rest={r().rest} lost="search" />; })()}</Show>
          <div class="ends"><span class="n">{ids().length.toLocaleString()} {ids().length === 1 ? 'ticket' : 'tickets'}</span><button class="hint" onClick={closeBox}><Cap k="↵" /> keep</button><button class="hint" onClick={boxOut}><Cap k="Esc" /> never mind</button></div>
        </Show>
        <Show when={options().length}>
          <div class="menu" ref={menu}>
            <For each={options()}>{(o, n) => (
              <>
                <Show when={o.section && n() > 0 && options()[n() - 1].section !== o.section && SECTION[o.section]}><h2>{SECTION[o.section!]}</h2></Show>
                <Row on={sel() === n()} lead={<Lead o={o} />} id={o.id && data.issues[o.id]?.identifier} title={o.title} tail={o.on ? <span>{o.word?.kind === 'label' ? 'on, takes it off' : 'now'}</span> : o.tail} cap={o.key} onHover={() => sel() !== n() && setSel(n())} onPress={() => choose(o)} />
              </>
            )}</For>
          </div>
        </Show>
        <Show when={box() && !['new', 'find'].includes(box()!.mode) && !options().length}><p class="empty">Nothing called that.</p></Show>
      </div>
    </>
  );
}
void cursor; void narrow; void tell;
