// The part of the stand-in server that knows about sprints, pauses and rooms, in
// the real server's shapes. It tells story.js, and can be moved to any moment of
// it: `window.__story.to('pause')`.
(window.SHOP_MORE ??= []).push(({ D, me, who, find, full, uid, now, send, team, active }) => {
  const T = window.STORY, P = D.projects.find((p) => p.key === 'SHOP'), RIDE = D.projects.find((p) => p.key === 'RIDE');
  const H = 3600e3, M = 60e3, start = Date.now(), ago = (h) => new Date(start - h * H).toISOString();
  const roomy = P.limbo_room, idOf = (name) => D.people.find((p) => p.name === name).user_id, goal = (n) => (n ? find(D.issues.find((i) => i.identifier === `SHOP-${n}`).id).id : null);
  let number = Math.max(...D.issues.filter((i) => i.project_id === P.id).map((i) => i.number));
  const file = (title, x = {}) => {
    const n = ++number, i = { id: uid(), project_id: P.id, identifier: `SHOP-${n}`, number: n, title, description: null, status: 'todo', priority: 'medium', issue_type: 'feature', estimate: 3,
      assignee_id: null, creator_id: me.id, sprint_id: null, parent_id: null, completed_at: null, created_at: now(), updated_at: now(), labels: [], ...x };
    D.issues.unshift(i); return i;
  };
  const named = (title) => D.issues.find((i) => i.title === title && i.project_id === P.id);

  // What the shop had finished before any of this was before any of this, or a week would hold more than its sprints did.
  const before = T.sprints[0].from + 1;
  for (const i of D.issues) if (i.project_id === P.id && i.completed_at) for (const k of ['completed_at', 'created_at', 'updated_at']) i[k] = new Date(Date.parse(i[k]) - before * H).toISOString();

  // ---- the sprints that are over, and what became of what they said ----
  const planned = D.sprints.find((s) => s.project_id === P.id && s.status === 'planned'), current = active(P.id);
  D.sprints = D.sprints.filter((s) => s.project_id !== P.id);
  const sprint = (x) => ({ project_id: P.id, description: null, budget: T.budget, budget_explicit: false, limbo: false, closed_at: null, ...x });
  const spend = (s, n) => Object.assign(s, { points_spent: n, points_remaining: s.budget === null ? null : s.budget - n, in_arrears: s.budget !== null && n > s.budget, arrears_by: s.budget === null ? 0 : Math.max(0, n - s.budget) });
  const paid = (s, i, points, by, at) => ({ id: uid(), sprint_id: s.id, issue_id: i.id, user_id: by, points, tokens: null, created_at: at, issue_identifier: i.identifier, issue_title: i.title, url: `/issue/${i.identifier}`, sprint_name: s.name });
  const spent = [], answered = [], rooms = [], said = [];
  const rituals = T.rituals.map((r) => ({ id: uid(), project_id: P.id, trigger: 'every_sprint', note_required: true, conditions: null, is_active: true, created_at: ago(600), updated_at: ago(600), ...r }));
  const say = (room, by, content, at = now()) => { if (!room) return null; const c = { id: uid(), document_id: room.id, author_id: by, content, created_at: at, updated_at: at }; said.push(c); if (by !== me.id && /@ada\b/.test(content)) told_(room, c); return c; };
  // Named in a room, you hear of it in your inbox, as on the server.
  const told_ = (room, c) => { D.inbox.unshift({ id: uid(), kind: 'mention', issue_id: null, comment_id: c.id, document_id: room.id, document_title: room.reason, project_id: room.project_id, ritual_id: null, ritual_name: null, source_user_id: c.author_id, title: `${who(c.author_id).name} mentioned you in ${room.reason}`, body: c.content, created_at: c.created_at, read_at: null }); send('created', 'inbox', {}); };
  const person = (id, x) => ({ user_id: id, wanted: false, joined_at: null, here: false, ...x });
  const room = (x) => { const r = { id: uid(), team_id: team, project_id: P.id, about: null, sprint_id: null, opened_by_id: me.id, ended_at: null, ended_by_id: null, outcome: null, people: [], ...x }; r.url = `/document/${r.id}/chat`; rooms.unshift(r); return r; };
  // What's left of a pause: who takes what, and a line to keep. The ids in it are what lets anyone look up what came of it.
  const outcome = (line, mend) => `**What we’d fix first:**\n\n${mend.map(([t, w]) => `- ${named(t).identifier}, ${t}: ${w ?? 'nobody has it yet'}`).join('\n')}\n\n> ${line}`;

  T.sprints.forEach((x, n) => {
    const last = n === T.sprints.length - 1, s = sprint({ id: last ? current.id : uid(), name: x.name, status: last ? 'active' : 'completed', activated_at: ago(x.from), closed_at: last ? null : ago(x.open), created_at: ago(x.from + 1), updated_at: ago(x.to ?? 0) });
    D.sprints.unshift(s);
    for (const [h, points, g, by, from, title, kind] of x.went) {
      const i = named(title) ?? file(title, { created_at: ago(h + 20) });
      Object.assign(i, { status: 'done', estimate: points, issue_type: kind, parent_id: goal(g), creator_id: idOf(from), assignee_id: idOf(by), sprint_id: s.id, completed_at: ago(h), updated_at: ago(h) });
      spent.push(paid(s, i, points ?? 1, idOf(by), ago(h)));
    }
    spend(s, x.went.reduce((a, w) => a + (w[1] ?? 1), 0));
    if (last) return;
    // Said in the pause. Those nobody has done yet are tickets still.
    for (const [t, w] of x.mend ?? []) if (!named(t)) file(t, { assignee_id: w && idOf(w), created_at: ago(x.open), creator_id: idOf(w ?? 'Bramble') });
    const by = ['Heron', 'Dormouse', 'Bramble', 'Finch', 'Otter'];
    const r = roomy && rituals.length ? room({ reason: `${x.name}: limbo`, sprint_id: s.id, opened_at: ago(x.to), ended_at: ago(x.open), outcome: outcome(x.line, x.mend), people: by.map((p, k) => person(idOf(p), { joined_at: new Date(start - x.to * H + k * M).toISOString() })) }) : null;
    rituals.forEach((rite, k) => answered.push({ id: uid(), ritual_id: rite.id, sprint_id: s.id, issue_id: null, attested_by: idOf(by[(n + k) % 5]), attested_at: ago(x.open + 0.1), note: x.answers?.[k] ?? null, approved_by: rite.approval_mode === 'review' ? me.id : null, approved_at: ago(x.open), approval_note: null }));
    (x.talk ?? []).forEach(([m, who_, text]) => say(r, idOf(who_), text, new Date(start - x.to * H + m * M).toISOString()));
    if (r) say(r, idOf(by[n]), `**This room has ended.** ${r.outcome}`, r.ended_at);
  });
  D.sprints.unshift({ ...planned, name: `Sprint ${+T.sprints.at(-1).name.replace(/\D/g, '') + 1}`, budget: T.budget });

  // ---- a room that isn't a pause ----
  const O = T.other, began = start - (O?.since ?? 0) * M, other = O && room({ project_id: RIDE.id, reason: O.reason, about: O.about, opened_by_id: idOf(O.by), opened_at: new Date(began).toISOString(),
    people: [...O.people.map((p) => person(idOf(p), { joined_at: new Date(began).toISOString(), here: true, wanted: O.called.includes(p) })), person(me.id, { wanted: true })] });
  O?.said.forEach(([m, by, text]) => say(other, idOf(by), text, new Date(began + m * M).toISOString()));

  // ---- now, and any moment of what comes next ----
  const STEPS = ['filling', 'nearly', 'full', 'pause', 'settled', 'next'];
  // The moments there are, as this project is set up: with no budget nothing fills, and with no rituals nothing pauses.
  const MOMENTS = T.budget === null ? ['filling'] : STEPS.filter((s) => s === 'pause' ? rituals.length : s === 'settled' ? rituals.some((r) => r.approval_mode === 'review') : true);
  const live = D.sprints.find((s) => s.id === current.id), after = D.sprints[0], coming = T.sprints.at(-1).next.map(([points, title, by, g]) => ({ i: Object.assign(named(title) ?? file(title, { status: 'in_progress', assignee_id: idOf(by) }), { parent_id: goal(g), estimate: points }), points, by: idOf(by), was: { ...named(title) } }));
  for (const c of coming) if (c.i.status === 'in_progress') c.i.assignee_id = c.was.assignee_id = c.by; // Whoever has it is who finishes it.
  const map = named('Show the delivery map on the order page'); let dropped = null;
  const base = { spent: spent.length, said: said.length, answered: answered.length, rooms: rooms.length, live: { ...live }, after: { ...after }, number };
  const mended = T.pause.mend.flatMap(([t]) => (named(t) ? [[named(t), { ...named(t) }]] : []));
  const pauseId = uid(); // The same room each time you go back to it.
  let at = 0, claims = {}, pause = null, timers = [], replied = false, told = 0;
  const wait = (s, run) => timers.push(setTimeout(run, s * 1000));
  const tell = (entity, data = {}, type = 'updated') => send(type, entity, data);
  const finish = (c, when = now()) => {
    Object.assign(c.i, { status: 'done', estimate: c.points, assignee_id: c.by, completed_at: when, updated_at: when, sprint_id: live.id });
    spent.push(paid(live, c.i, c.points ?? 1, c.by, when)); spend(live, live.points_spent + (c.points ?? 1));
    D.asks = D.asks.filter((a) => a.issue_id !== c.i.id); D.inbox = D.inbox.filter((e) => e.issue_id !== c.i.id || e.kind !== 'review_requested');
    tell('issue', full(c.i)); tell('sprint', live); tell('inbox');
  };
  const heard = (r, c) => { if (!r) return; const p = r.people.find((x) => x.user_id === c.author_id); if (!p) r.people.push(person(c.author_id, { joined_at: c.created_at, here: true })); else if (!p.here) Object.assign(p, { here: true, joined_at: c.created_at }); tell('comment', talk(c), 'created'); };
  const talk = (c) => ({ ...c, author: who(c.author_id), author_name: who(c.author_id)?.name ?? null, recipients: [] });
  const rite = (name) => rituals.find((r) => r.name === name);
  function act([by, text, kind, which], when = now()) {
    const id = idOf(by);
    if (kind === 'claim') { if (claims[rite(which).id]) return; claims[rite(which).id] = { user_id: id, expires_at: new Date(Date.parse(when) + H).toISOString() }; heard(pause, say(pause, id, `I've got **${which}**.`, when)); tell('ritual'); return; }
    if (kind === 'answer') return void attest(rite(which).id, id, text, when);
    heard(pause, say(pause, id, text, when));
  }
  const pendingOf = () => rituals.filter((r) => { const a = answered.find((x) => x.ritual_id === r.id && x.sprint_id === live.id); return !a || (r.approval_mode === 'review' && !a.approved_at); });
  function attest(ritual, by, note, when = now()) {
    if (!live.limbo || answered.some((a) => a.ritual_id === ritual && a.sprint_id === live.id)) return [409, { detail: 'It has been answered already.' }];
    const a = { id: uid(), ritual_id: ritual, sprint_id: live.id, issue_id: null, attested_by: by, attested_at: when, note, approved_by: null, approved_at: null, approval_note: null };
    answered.push(a); delete claims[ritual]; tell('attestation'); if (!pendingOf().length) open();
    return shown(a);
  }
  /** The last answer opens the next sprint, and ends the room. */
  function open() {
    at = 5; Object.assign(live, { limbo: false, status: 'completed', closed_at: now() }); Object.assign(after, { status: 'active', activated_at: now() });
    const s = sprint({ id: uid(), name: `Sprint ${+after.name.replace(/\D/g, '') + 1}`, status: 'planned', activated_at: null, created_at: now(), updated_at: now() }); spend(s, 0); D.sprints.unshift(s);
    for (const [t, w] of T.pause.mend) { const i = named(t) ?? file(t, { creator_id: idOf(w), estimate: 5 }); Object.assign(i, { assignee_id: idOf(w), sprint_id: after.id }); tell('issue', full(i)); }
    // They decided against the map, so nobody's yes is waited for.
    if (T.pause.mend.some(([t]) => /leave the map out/.test(t)) && map?.status === 'in_review') { dropped = { was: { ...map }, asks: D.asks.filter((a) => a.issue_id === map.id), inbox: D.inbox.filter((e) => e.issue_id === map.id) }; map.status = 'canceled'; D.asks = D.asks.filter((a) => a.issue_id !== map.id); D.inbox = D.inbox.filter((e) => e.issue_id !== map.id); tell('issue', full(map)); tell('inbox'); tell('attestation', { issue_id: map.id }); }
    if (pause) Object.assign(pause, { ended_at: now(), outcome: outcome(T.pause.line, T.pause.mend), people: pause.people.map((p) => ({ ...p, here: false })) });
    if (pause) tell('comment', talk(say(pause, idOf('Heron'), `**This room has ended.** ${pause.outcome}`)), 'created'); tell('sprint', after); dispatchEvent(new Event('story'));
  }
  function shut(sofar = false) {
    if (!rituals.length) return void open(); // Nothing to answer, so the next one opens at once.
    at = 3; const X = T.pause, began = sofar ? Date.now() - X.since * M : Date.now(), t = (m) => new Date(began + m * M).toISOString();
    Object.assign(live, { limbo: true });
    pause = !roomy ? null : room({ id: pauseId, reason: `${live.name}: limbo`, sprint_id: live.id, opened_at: t(0), people: X.called.map((p) => person(idOf(p), { wanted: true })),
      about: (live.in_arrears ? `${live.name} is full, so` : `${live.name} was stopped early, at ${live.points_spent} of ${live.budget} points, and`) + ' the shop has stopped to look at itself. Three questions want one answer each, for all of us.' });
    if (sofar) {
      if (pause) for (const [p, m] of Object.entries(X.come)) pause.people.push(person(idOf(p), { joined_at: t(m), here: true }));
      X.before.forEach(([m, ...what]) => act(what, t(m)));
      talkOn(0);
    } else { // It has only just begun: they come in one by one.
      let s = 2; X.before.forEach(([, ...what]) => { wait(s, () => act(what)); s += 5; }); wait(s, () => talkOn(0));
    }
    tell('sprint', live);
  }
  function talkOn(n) { told = n; const x = T.pause.after[n]; if (!x) return void (at = Math.max(at, 4)); wait(x[0], () => { act(x.slice(1)); talkOn(n + 1); }); }
  function to(step) {
    if (pause) { D.inbox = D.inbox.filter((e) => e.document_id !== pause.id); tell('inbox'); }
    const n = STEPS.indexOf(step); timers.forEach(clearTimeout); timers = []; claims = {}; pause = null; replied = false; at = n;
    spent.length = base.spent; said.length = base.said; answered.length = base.answered; rooms.splice(0, rooms.length - base.rooms);
    while (D.sprints[0].id !== after.id) D.sprints.shift();
    Object.assign(live, base.live); Object.assign(after, base.after);
    for (const [i, was] of mended) Object.assign(i, was);
    if (dropped) { Object.assign(map, dropped.was); D.asks.push(...dropped.asks); D.inbox.push(...dropped.inbox); dropped = null; tell('issue', full(map)); tell('inbox'); tell('attestation', { issue_id: map.id }); }
    for (const c of coming) { Object.assign(c.i, c.was); tell('issue', full(c.i)); }
    coming.slice(0, n >= 2 ? coming.length : n ? coming.length - 1 : 0).forEach((c, k, all) => finish(c, ago((all.length - k) * 0.25 + (n > 2 ? T.pause.since / 60 : 0))));
    if (n >= 3) shut(true);
    if (n >= 4) { timers.forEach(clearTimeout); timers = []; T.pause.after.forEach((x) => act(x.slice(1), now())); at = 4; }
    if (n >= 5 && live.status === 'active') { const a = answered.at(-1); Object.assign(a, { approved_by: me.id, approved_at: now() }); open(); }
    tell('sprint', live);
    dispatchEvent(new Event('story'));
  }
  window.__story = { STEPS: MOMENTS, to, get at() { return STEPS[at]; }, get room() { return pause?.id; }, get paused() { return !!pause; }, /** The next thing under way gets finished. */ more() { const c = coming.find((x) => x.i.status !== 'done'); if (c && !live.limbo && live.status === 'active' && !live.in_arrears) { finish(c); at = live.in_arrears ? 2 : Math.max(at, MOMENTS.includes('nearly') ? 1 : 0); dispatchEvent(new Event('story')); } return !!c; } };

  // ---- the addresses ----
  const shown = (a) => ({ ...a, attested_by_name: who(a.attested_by)?.name, attester: who(a.attested_by), approved_by_name: who(a.approved_by)?.name ?? null, approver: who(a.approved_by), artifact_ref: null, claimed_unapproved_at: null, asked: [], warnings: [] });
  const WHO = { auto: 'anyone on the team can answer, agent or person', review: 'anyone on the team can answer, agent or person, and then a person approves: a team admin' };
  const show = (r) => { const mine = said.filter((c) => c.document_id === r.id); return { ...r, opened_by: who(r.opened_by_id), ended_by: who(r.ended_by_id), said: r.said ?? mine.length, last_said_at: mine.at(-1)?.created_at ?? null, people: r.people.map((p) => ({ ...p, user: who(p.user_id) })) }; };
  const U = '([0-9a-f-]{36})', roomOf = (id) => rooms.find((r) => r.id === id), none = [404, { detail: 'Room not found' }];
  // The Courier app's sprint has no story of its own: what was finished while it ran, which is what the server charges it for. crew.js comes later, and moves some of it.
  if (RIDE) setTimeout(() => {
    const s = active(RIDE.id), from = ago(130); s.activated_at = from;
    for (const i of D.issues) if (i.project_id === RIDE.id && i.status === 'done' && i.completed_at > from) spent.push(paid(s, i, i.estimate ?? 1, i.assignee_id, i.completed_at));
    spend(s, spent.filter((t) => t.sprint_id === s.id).reduce((n, t) => n + t.points, 0)); base.spent = spent.length;
  });
  let wren = false;
  return [
    ['GET', `/sprints/${U}/transactions`, (q, b, id) => spent.filter((t) => t.sprint_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at)).map((t) => ({ ...t, user: who(t.user_id) }))],
    ['POST', `/sprints/${U}/close`, (q, b, id) => { if (id !== live.id) return [409, { detail: 'Only the running sprint can be closed.' }]; if (!live.limbo) shut(); return live; }],
    ['GET', '/rituals/limbo', (q) => {
      const on = q.get('project_id') === P.id && live.limbo, still = pendingOf();
      return { in_limbo: on, sprint_id: on ? live.id : null, room_id: on ? pause?.id ?? null : null,
        pending_rituals: on ? still.map((r) => { const a = answered.find((x) => x.ritual_id === r.id && x.sprint_id === live.id), c = claims[r.id]; return { ...r, who_may_answer: WHO[r.approval_mode], artifact: null, claim_before_approval: false, attestation: a ? shown(a) : null, claim: c ? { ...c, user: who(c.user_id) } : null, last_rejection: null }; }) : [],
        completed_rituals: on ? rituals.filter((r) => !still.includes(r)).map((r) => ({ ...r, attestation: shown(answered.find((x) => x.ritual_id === r.id && x.sprint_id === live.id)) })) : [] };
    }],
    ['GET', '/rituals', (q) => (q.get('project_id') === P.id ? rituals : [])],
    ['GET', '/rituals/history', (q) => answered.filter(() => q.get('project_id') === P.id).map((a) => { const r = rituals.find((x) => x.id === a.ritual_id); return { ...shown(a), ritual_name: r.name, ritual_trigger: r.trigger, approval_mode: r.approval_mode, sprint_name: D.sprints.find((s) => s.id === a.sprint_id)?.name ?? null }; })],
    ['POST', `/rituals/${U}/claim`, (q, b, id) => { const c = claims[id]; if (c && c.user_id !== me.id) return [409, { detail: `${who(c.user_id).name} is answering it.` }]; claims[id] = { user_id: me.id, expires_at: new Date(Date.now() + H).toISOString() }; heard(pause, say(pause, me.id, `I've got **${rituals.find((r) => r.id === id).name}**.`)); tell('ritual'); return { ...claims[id], user: who(me.id), room_id: pause?.id ?? null }; }],
    ['DELETE', `/rituals/${U}/claim`, (q, b, id) => { const had = claims[id]?.user_id === me.id; if (had) { delete claims[id]; heard(pause, say(pause, me.id, `I've let go of **${rituals.find((r) => r.id === id).name}**: anyone can take it.`)); tell('ritual'); } return { released: had }; }],
    ['POST', `/rituals/${U}/attest`, (q, b, id) => attest(id, me.id, b.note)],
    ['POST', `/rituals/${U}/approve`, (q, b, id) => { const a = answered.find((x) => x.ritual_id === id && x.sprint_id === live.id); if (!a) return [404, { detail: 'Nothing to approve.' }]; Object.assign(a, { approved_by: me.id, approved_at: now(), approval_note: b?.note ?? null }); tell('attestation'); if (!pendingOf().length) open(); return shown(a); }],
    ['GET', `/projects/${U}/rooms`, (q, b, p) => rooms.filter((r) => r.project_id === p && !!r.ended_at === (q.get('ended') === 'true')).map(show)],
    ['GET', `/rooms/${U}`, (q, b, id) => (roomOf(id) ? show(roomOf(id)) : none)],
    ['POST', `/rooms/${U}/join`, (q, b, id) => { const r = roomOf(id); if (!r) return none; if (r.ended_at) return [409, { detail: 'This room has ended.' }]; const p = r.people.find((x) => x.user_id === me.id); if (p) Object.assign(p, { here: true, joined_at: p.joined_at ?? now() }); else r.people.push(person(me.id, { joined_at: now(), here: true })); tell('document', { id }); return show(r); }],
    ['POST', `/rooms/${U}/leave`, (q, b, id) => { const r = roomOf(id), p = r?.people.find((x) => x.user_id === me.id); if (!r) return none; if (p) p.here = false; tell('document', { id }); return show(r); }],
    ['POST', `/rooms/${U}/end`, (q, b, id) => { const r = roomOf(id); if (!r) return none; if (r === pause && live.limbo) return [409, { detail: "This room settles a sprint's limbo. It ends by itself when the next sprint opens." }]; Object.assign(r, { ended_at: now(), ended_by_id: me.id, outcome: b.outcome, people: r.people.map((p) => ({ ...p, here: false })) }); heard(r, say(r, me.id, `**This room has ended.** ${b.outcome}`)); r.people.forEach((p) => { p.here = false; }); return show(r); }],
    ['GET', `/documents/${U}/comments`, (q, b, id) => said.filter((c) => c.document_id === id).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(talk)],
    ['POST', `/documents/${U}/comments`, (q, b, id) => {
      const r = roomOf(id); if (!r) return none;
      const c = say(r, me.id, b.content); heard(r, c);
      if (r === pause && !replied) { replied = true; const [by, text] = T.pause.reply; wait(4, () => { if (!pause) return; if (!named(T.pause.mend[0][0])) tell('issue', full(file(T.pause.mend[0][0], { creator_id: idOf(by), assignee_id: idOf(by), estimate: 5, parent_id: goal(1) }))); heard(pause, say(pause, idOf(by), text)); }); }
      if (r === other && !wren) { wren = true; const [s, by, text] = O.after[0]; setTimeout(() => heard(other, say(other, idOf(by), text)), s * 600); }
      return [201, { ...talk(c), warnings: [] }];
    }],
  ];
});
