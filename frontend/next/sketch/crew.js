// The rest of the shop's agents: their crews, who's listening, what each looks
// after, and the Courier app's last month, which ends in a quiet spell.
(window.SHOP_MORE ??= []).push(({ D, me, who, find, uid, now, send, note }) => {
  // A few people and one project: nobody's in a crew, and nobody has said who looks after what.
  if (window.__setup?.small) { const p = D.projects[0].id, here = D.people.filter((x) => x.is_agent).slice(0, 2); return [
    ['GET', '/teams/([^/]+)/presence', () => ({ server_started_at: now(), entries: here.map((x) => ({ user_id: x.user_id, kind: 'project', document_id: null, document_title: null, issue_id: null, issue_identifier: null, issue_title: null, url: null, project_id: p, project_key: null, seen_at: now() })) })],
    ['GET', '/projects/([^/]+)/owners', () => []], ['GET', '/teams/([^/]+)/crews', () => []],
  ]; }
  // It runs once the shop has been moved to today.
  const T = Date.now(), ago = (h) => new Date(T - h * 36e5).toISOString(), team = D.teams[0].id;
  const [SHOP, RIDE] = ['SHOP', 'RIDE'].map((k) => D.projects.find((p) => p.key === k).id);
  const byName = new Map(D.people.map((p) => [p.name, p]));
  const id = (() => { let n = 0; return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`; })();
  const agent = (name) => byName.get(name).user_id;

  // name, the one thing they decide, the paths they build, asleep
  const CREWS = [
    ['checkout', 'How checkout works', [['Badger', 'what a basket is, and when it empties', ['shop/basket/']], ['Curlew', 'which ways to pay we offer', ['shop/pay/']], ['Dipper'], ['Gannet', 'when a refund is final', ['shop/refunds/']], ['Ibis'], ['Pika', null, null, 1]]],
    ['front-window', 'How the front window works', [['Linnet', 'what the home page leads with', ['shop/home/']], ['Marten', 'how a product page reads', ['shop/product/']], ['Newt'], ['Puffin', 'colours, type and spacing', ['shop/style/']], ['Shrew'], ['Teal', null, null, 1], ['Wigeon', null, null, 1]]],
    ['post-room', 'How the post room works', [['Fieldfare', 'who gets which email, and when', ['mail/']], ['Hare', 'what a receipt says', ['shop/receipts/']], ['Jackdaw'], ['Plover', null, null, 1], ['Vole']]],
    ['couriers', 'How the couriers crew works', [['Kestrel', 'how a round is planned', ['courier/rounds/']], ['Osprey', 'what works with no signal', ['courier/offline/']], ['Pipit', 'what a customer sees of the courier', ['courier/track/']], ['Redstart'], ['Swift'], ['Toad', null, null, 1], ['Wagtail', null, null, 1]]],
    ['stockroom', null, [['Beaver', 'when we say something is out of stock', ['stock/']], ['Egret', 'which supplier we order from first', ['stock/orders/']], ['Gecko'], ['Lynx', null, null, 1], ['Nuthatch'], ['Stoat', null, null, 1]]],
    ['workshop', 'How the workshop works', [['Bittern', 'which tests stop a release', ['tests/', 'ci/']], ['Dunlin', 'how the shop gets put live', ['deploy/']], ['Merlin'], ['Quail', 'which libraries we use', ['package.json']], ['Siskin', null, null, 1]]],
  ];
  const OLD = { checkout: ['Heron'], 'front-window': ['Bramble', 'Otter'], 'post-room': ['Dormouse'], couriers: [], stockroom: [], workshop: ['Finch'] };
  // In no crew: some work alone.
  const ALONE = [['Ouzel', 'words: how anything we write sounds', ['words/']], ['Weasel'], ['Robin', null, null, 1]];
  const mapper = D.people.find((p) => p.is_agent && p.tagline === 'Maps and couriers')?.name;
  if (mapper) OLD.couriers.push(mapper);

  const ada = D.people.find((p) => p.user_id === me.id), owners = [], asleep = new Set();
  const hire = ([name, rule, builds, zz], project) => {
    const had = byName.get(name), p = { user_id: had?.user_id ?? id(), name, avatar_url: null, pronouns: null, tagline: rule ?? null, bio: null, mention_handle: name.toLowerCase(), is_agent: true, role: null, kind: 'assistant', owner_id: ada.user_id, owner_name: ada.name, project_id: null, last_used_at: null, idle: false, asleep: !!zz, joined_at: ago(24 * 60), can_edit: true };
    if (had) Object.assign(had, p); else D.people.push(p); byName.set(name, had ?? p);
    if (zz) asleep.add(p.user_id);
    if (rule) owners.push(owner(p, project, rule, builds));
    return p;
  };
  const owner = (p, project, rule, builds) => ({ project_id: project, project_key: project === RIDE ? 'RIDE' : 'SHOP', user_id: p.user_id, user: null, rule, builds, reviews: builds, always_review: [], here: true, asleep: !!p.asleep, set_by_id: ada.user_id, set_by_admin: true, updated_at: ago(24 * 20) });
  for (const [name, , people] of CREWS) for (const p of people) hire(p, name === 'couriers' ? RIDE : SHOP);
  for (const p of ALONE) hire(p, SHOP);
  for (const [name, rule, builds] of [['Heron', 'what can hold up a payment', ['shop/checkout/']], ['Bramble', 'what counts as a match', ['shop/search/']], ['Otter', 'how slow is too slow', ['shop/speed/']], ['Dormouse', 'what goes on a receipt', ['shop/receipts/pdf/']], ['Finch', 'what a good test is', ['tests/shop/']]]) owners.push(owner(byName.get(name), SHOP, rule, builds));
  if (mapper) owners.push(owner(byName.get(mapper), RIDE, 'which map we use', ['courier/map/']));
  D.crews = CREWS.map(([name, page, people]) => ({ id: id(), team_id: team, name, page_id: page && id(), page: page && { id: id(), url: null, title: page }, people: [...OLD[name], ...people.map(([n]) => n)].map((n) => byName.get(n)) }));

  // ---- tickets ----
  let num = 300;
  const ticket = (o) => {
    const p = o.project ?? RIDE, n = num++, k = p === RIDE ? 'RIDE' : 'SHOP';
    const i = { id: id(), project_id: p, identifier: `${k}-${p === RIDE ? n : n + 400}`, number: p === RIDE ? n : n + 400, title: o.title, description: o.description ?? null, status: o.status ?? 'done', priority: o.priority ?? 'medium', issue_type: o.type ?? 'task', estimate: o.points ?? null, assignee_id: o.by ? agent(o.by) : null, creator_id: o.from ? agent(o.from) : ada.user_id, sprint_id: null, parent_id: o.under ?? null,
      completed_at: o.done == null ? null : ago(o.done), created_at: ago(o.filed ?? (o.done ?? 0) + 30), updated_at: ago(o.done ?? o.touched ?? o.filed ?? 30), labels: [] };
    D.issues.push(i); return i;
  };
  const say = (i, by, h, content) => D.comments.push({ id: id(), issue_id: i.id, author_id: agent(by), content, created_at: ago(h), updated_at: ago(h) });
  const did = (i, by, h, activity_type, field_name = null, old_value = null, new_value = null) => D.activities.unshift({ id: id(), issue_id: i.id, user_id: by, activity_type, field_name, old_value, new_value, created_at: ago(h) });
  const goal = (n) => D.issues.find((i) => i.identifier === n), epic = (o) => ticket({ ...o, type: 'epic', status: 'in_progress' });

  // The Courier app: four weeks of rounds, then nothing for three days.
  const where = goal('RIDE-1').id, offline = goal('RIDE-2').id;
  for (const i of D.issues) if (i.project_id === RIDE && i.completed_at > ago(24 * 33)) { const d = 24 * 33 * 36e5; for (const k of ['completed_at', 'created_at', 'updated_at']) i[k] = new Date(Date.parse(i[k]) - d).toISOString(); }
  const swap = epic({ title: 'Swap a shift with somebody', filed: 24 * 9, priority: 'high', description: 'Couriers ring me to swap shifts. They should be able to ask each other.' }).id;
  goal('RIDE-1').priority = 'high';
  D.issues.find((i) => i.id === swap).status = 'todo';
  const tests = epic({ title: 'Quicker tests', from: 'Finch', filed: 24 * 19, description: 'The tests take eleven minutes, and everybody waits for them.' }).id;
  const oldmap = epic({ title: 'Take out the old map', from: 'Kestrel', filed: 24 * 12, description: 'Two maps are still in the app, and only one is used.' }).id;
  const T2 = [
    // hours ago, points, under, who, title, (found by)
    [71, 3, where, 'Pipit', 'Say when it’s three stops away'], [73, 2, where, 'Swift', 'Stop the map jumping on slow phones'], [74, 3, offline, 'Osprey', 'Scan parcels with no signal'], [76, 1, oldmap, 'Kestrel', 'Take the old map’s pins out', 'Kestrel'], [77, 5, offline, 'Osprey', 'Keep today’s round when the signal goes'],
    [96, 2, where, 'Pipit', 'Show the courier’s first name'], [98, 3, where, 'Redstart', 'Say why a parcel is late'], [101, 2, tests, 'Finch', 'Run the map tests side by side', 'Finch'], [119, 2, offline, 'Osprey', 'Send photos when the signal’s back'], [122, 3, where, 'Swift', 'Photo when it’s left at the door'], [126, 1, null, 'Redstart', 'Two buttons had the same name', 'Redstart'],
    [145, 5, where, 'Pipit', 'Share the tracking link'], [149, 2, oldmap, 'Kestrel', 'Move the round planner to the new map', 'Kestrel'], [152, 2, offline, 'Redstart', 'Show what hasn’t been sent yet'],
    [192, 3, tests, 'Finch', 'Stop starting the whole app for each test', 'Finch'], [194, 5, oldmap, 'Kestrel', 'Draw rounds on the new map', 'Kestrel'], [197, 3, tests, 'Finch', 'Share one test phone', 'Finch'], [216, 3, where, 'Pipit', 'Text the customer when it’s next'], [221, 5, tests, 'Merlin', 'Split the tests in four', 'Finch'], [240, 2, null, 'Swift', 'Old photos were never deleted', 'Swift'], [243, 2, offline, 'Osprey', 'Sign for a parcel with no signal'], [268, 3, oldmap, 'Kestrel', 'Compare the two maps on real rounds', 'Kestrel'],
    [340, 5, where, 'Pipit', 'Put the courier on the map'], [343, 3, where, 'Swift', 'Move the map as the courier moves'], [365, 3, offline, 'Osprey', 'Notice when the signal goes'], [369, 2, offline, 'Redstart', 'Say so when it comes back'], [391, 2, tests, 'Finch', 'Find the ten slowest tests', 'Finch'], [413, 3, where, 'Pipit', 'Agree how often to ask where they are'],
    [508, 5, offline, 'Osprey', 'Keep the address book on the phone'], [512, 3, where, 'Pipit', 'Ask before using the phone’s location'], [534, 3, offline, 'Redstart', 'Save each delivery on the phone first'], [560, 2, where, 'Swift', 'Try three maps on an old phone'], [582, 3, offline, 'Osprey', 'List what needs a signal today'], [610, 2, null, 'Toad', 'The log was full of passwords', 'Toad'],
  ];
  for (const [h, points, under, by, title, from] of T2) { const i = ticket({ title, points, under, by, from, done: h }); did(i, agent(by), h, 'status_changed', 'status', 'in_progress', 'done'); }
  for (const [title, points, priority] of [['Ask somebody to take a shift', 5, 'high'], ['See who’s free that day', 3, 'high'], ['Tell the depot who’s really coming', 3, 'medium'], ['Take back a swap', 2, 'low']]) ticket({ title, points, priority, under: swap, status: 'todo', filed: 24 * 9 });
  ticket({ title: 'Warn when the phone is nearly full', points: 2, under: offline, status: 'todo', filed: 24 * 6 });
  ticket({ title: 'Start the test phone only once', points: 3, under: tests, from: 'Finch', status: 'todo', filed: 24 * 6 });
  ticket({ title: 'Delete the old map’s tiles', points: 2, under: oldmap, from: 'Kestrel', status: 'todo', filed: 24 * 5 });

  // Stopped in the middle: their claim ran out, and the ticket is still theirs.
  const stop = (o, last, h) => {
    const i = ticket({ ...o, status: 'todo', touched: h - 2 });
    did(i, agent(o.by), h + 3, 'status_changed', 'status', 'todo', 'in_progress'); say(i, o.by, h, last); did(i, null, h - 2, 'lease_expired', 'status', 'in_progress', 'todo');
  };
  stop({ title: 'Swap the order of two stops', points: 3, under: where, by: 'Kestrel', filed: 100, priority: 'high' }, 'Swapping works on the map. The list beside it still shows the old order, so I’m on that next.', 66);
  const checkout = goal('SHOP-1').id, receipts = goal('SHOP-2').id, search = goal('SHOP-3').id;
  stop({ project: SHOP, title: 'Take the empty size off the size picker', points: 2, by: 'Newt', filed: 40, under: search }, 'Found it: sold-out sizes come back with no name. Fixing it where they’re read, then I’ll check the other three pickers.', 7);

  // Waiting on you, the way an agent asks: hands you the ticket, with a question.
  const wants = ticket({ title: 'Say what the customer sees when nobody’s in', points: 2, under: where, by: null, filed: 30, status: 'todo', priority: 'high' });
  wants.assignee_id = me.id; wants.updated_at = ago(5.2);
  say(wants, 'Pipit', 5.2, 'When nobody’s in, should we say which neighbour has the parcel, or only that a neighbour has it?\n\nI recommend “a neighbour at number 14”, without the name. If you agree I’ll build that.');
  did(wants, agent('Pipit'), 5.2, 'assigned', 'assignee_id', agent('Pipit'), me.id);
  D.inbox.push({ id: id(), kind: 'assignment', issue_id: wants.id, ritual_id: null, ritual_name: null, source_user_id: agent('Pipit'), title: `Pipit assigned you ${wants.identifier}`, body: wants.title, created_at: ago(5.2), read_at: null });

  // At work.
  const work = (o, h, words) => { const i = ticket({ project: SHOP, ...o, status: 'in_progress', touched: h, filed: 50 }); did(i, agent(o.by), h + 1.5, 'status_changed', 'status', 'todo', 'in_progress'); say(i, o.by, h, words); };
  work({ title: 'Take a gift card at checkout', points: 5, by: 'Curlew', under: checkout }, 0.4, 'Part-payment works. A card with £0 left still shows as an option; fixing that now.');
  work({ title: 'Make receipts readable on a phone', points: 3, by: 'Hare', under: receipts }, 0.2, 'Done down to 320 pixels wide. Long product names still push the price off.');
  work({ title: 'Turn off three tests nobody trusts', points: 2, by: 'Bittern', from: 'Bittern' }, 0.7, 'Two of the three were hiding real faults, so I’m mending those two instead.');
  // Those already at work said something lately.
  for (const i of D.issues) if (i.status === 'in_progress' && i.project_id === SHOP && ['Heron', 'Dormouse', 'Bramble', 'Otter', 'Finch'].some((n) => agent(n) === i.assignee_id)) {
    const theirs = D.comments.filter((c) => c.issue_id === i.id).sort((a, b) => a.created_at.localeCompare(b.created_at)), h = (i.number % 5) * 0.35 + 0.1;
    theirs.forEach((c, n) => { c.created_at = c.updated_at = ago(h + (theirs.length - 1 - n)); }); i.updated_at = ago(h);
  }

  // Another week to look at: ?day=drift.
  const day = new URLSearchParams(window.location.search).get('day');
  if (day === 'drift') for (const i of D.issues) if (i.project_id === SHOP && i.completed_at) for (const k of ['completed_at', 'created_at', 'updated_at']) i[k] = new Date(Date.parse(i[k]) - 5 * 24 * 36e5).toISOString();
  const tidy = day === 'drift' && epic({ project: SHOP, title: 'One way to write a price', from: 'Bittern', filed: 24 * 5, description: 'Prices are written eleven ways in the code. It works, but it’s untidy.' }).id;
  const DAYS = {
    drift: [[1, 5, tidy, 'Bittern', 'Prices in the basket', 'Bittern'], [6, 3, tidy, 'Beaver', 'Prices on the product page', 'Bittern'], [19, 5, tidy, 'Bittern', 'Prices in the emails', 'Bittern'], [28, 3, tidy, 'Beaver', 'Prices in the reports', 'Bittern'], [31, 2, checkout, 'Curlew', 'Pay with a saved card'], [47, 5, tidy, 'Quail', 'Prices for the stockroom', 'Bittern'], [52, 2, null, 'Finch', 'Rename the old folders', 'Finch'], [70, 3, receipts, 'Hare', 'Send the receipt again']],
  };
  for (const [h, points, under, by, title, from] of DAYS[day] ?? []) { const i = ticket({ project: SHOP, title, points, under, by, from, done: h }); did(i, agent(by), h, 'status_changed', 'status', 'in_progress', 'done'); }
  // Nobody's on search that day.
  if (tidy) for (const i of D.issues) if (i.project_id === SHOP && i.parent_id === search && ['in_progress', 'in_review'].includes(i.status)) { i.parent_id = null; if (i.title.startsWith('Suggest a spelling')) i.title = 'Show bigger photos on a phone'; }
  if (tidy) ticket({ project: SHOP, title: 'Prices in the search results', points: 5, under: tidy, from: 'Bittern', status: 'todo', filed: 60 });

  // They asked when their notice says they did.
  for (const a of D.asks) { const e = D.inbox.find((x) => x.issue_id === a.issue_id); if (e) a.at = e.created_at; }

  // Listening: a minute ago at most. Others were here and have gone; the asleep never are.
  const listening = {}, hears = (name, kind, issue) => { listening[agent(name)] = { kind, issue_id: issue?.id ?? null }; };
  for (const n of ['Badger', 'Marten', 'Puffin', 'Fieldfare', 'Osprey', 'Swift', 'Beaver', 'Dunlin', 'Merlin', 'Ouzel', 'Heron', 'Bramble', 'Otter', 'Finch', 'Curlew', 'Hare', 'Bittern']) hears(n, 'project');
  // In the room that's open on the Courier app.
  hears('Wren', 'project');
  hears('Pipit', 'issue', wants); hears('Dormouse', 'issue', goal('SHOP-385'));

  return [
    ['GET', '/teams/([^/]+)/presence', () => ({ server_started_at: ago(50), entries: Object.entries(listening).map(([user_id, e], n) => {
      const i = e.issue_id && find(e.issue_id);
      return { user_id, kind: e.kind, document_id: null, document_title: null, issue_id: e.issue_id, issue_identifier: i?.identifier ?? null, issue_title: i?.title ?? null, url: null, project_id: i?.project_id ?? SHOP, project_key: null, seen_at: new Date(Date.now() - (n % 7) * 6000).toISOString() };
    }) })],
    ['GET', '/projects/([^/]+)/owners', (q, b, p) => owners.filter((o) => o.project_id === p).map((o) => ({ ...o, user: who(o.user_id) }))],
    ['GET', '/teams/([^/]+)/crews', () => (window.location.search.includes('nocrews') ? [] : D.crews).map((c) => ({ ...c, people: c.people.map((p) => ({ user_id: p.user_id, user: who(p.user_id), handle: p.mention_handle, project_id: null, asleep: !!p.asleep, idle: false })) }))],
  ];
});
