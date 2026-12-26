// How the project is set up. Most have no budget, no rituals and no epics, so a
// screen has to be right for them too: ?setup=bare, budget, lot or busy, or
// window.SKETCH_SETUP before this is loaded. It changes shop.js and story.js
// before the server reads them; "The lot" is the shop as those files have it.
(() => {
  const D = window.SHOP, S = window.STORY, q = new URLSearchParams(window.location.search);
  const NAMES = { bare: 'Nothing set up', budget: 'A budget only', lot: 'The lot', busy: 'Big and busy' };
  const asked = q.get('setup') ?? window.SKETCH_SETUP, id = NAMES[asked] ? asked : 'lot';
  window.__setup = {
    id, NAMES, /** One project, a few people, no crews. */ small: id === 'bare' || id === 'budget', at: q.get('at'),
    /** The page again, set up another way, with whatever else the address should say. */
    to(next, more = {}) { const u = new URL(window.location.href); for (const [k, v] of Object.entries({ ...more, setup: next })) u.searchParams.set(k, v); window.location.replace(u); },
  };
  const shop = D.projects.find((p) => p.key === 'SHOP');
  for (const p of D.projects) p.limbo_room = id === 'lot';
  if (id === 'lot') return;

  // Those who aren't there: what was theirs is somebody else's, and what they said is gone.
  const only = (names, agents) => {
    const keep = names.map((n) => D.people.find((p) => p.name === n)), ids = new Set(keep.map((p) => p.user_id)), hands = agents.map((n) => D.people.find((p) => p.name === n).user_id), person = (x) => D.people.find((p) => p.user_id === x);
    let n = 0; const to = (x) => (!x || ids.has(x) ? x : person(x)?.is_agent ? hands[n++ % hands.length] : D.me.id);
    D.projects = [shop];
    const doing = ['Let people pay without an account', 'Load the basket in one request'];
    // A backlog people wrote, not the one a machine made to fill a list.
    const open = D.issues.filter((i) => i.project_id === shop.id && i.issue_type !== 'epic' && (doing.includes(i.title) || (['todo', 'backlog'].includes(i.status) && !/^(Handle|Speed up|Add paging|Test|Simplify|Document|Split up|Fix|Rewrite|Tidy|Check input|Retry) /.test(i.title))));
    D.issues = open.slice(0, 16); for (const t of doing) { const i = open.find((x) => x.title === t); if (!D.issues.includes(i)) D.issues.push(i); }
    const has = new Set(D.issues.map((i) => i.id));
    for (const i of D.issues) Object.assign(i, { parent_id: null, creator_id: to(i.creator_id), assignee_id: to(i.assignee_id), labels: [] });
    D.people = keep; D.sprints = D.sprints.filter((s) => s.project_id === shop.id);
    D.comments = D.comments.filter((c) => has.has(c.issue_id) && ids.has(c.author_id)); D.activities = D.activities.filter((a) => has.has(a.issue_id) && (!a.user_id || ids.has(a.user_id)));
    D.relations = D.relations.filter((r) => has.has(r.issue_id) && has.has(r.related_issue_id)); D.inbox = D.inbox.filter((e) => e.kind !== 'review_requested' && has.has(e.issue_id) && ids.has(e.source_user_id));
    D.asks = []; D.review = {}; // Nothing here needs anybody's yes.
  };
  Object.assign(S, { rituals: [], pause: { since: 0, come: {}, called: [], before: [], after: [], line: '', mend: [] }, other: null });

  if (id === 'bare') {
    only(['Ada', 'Heron', 'Dormouse'], ['Heron', 'Dormouse']);
    Object.assign(shop, { default_sprint_budget: null });
    S.budget = null;
    // Nobody has to say how big a thing is, and mostly nobody has.
    S.sprints = [{ name: 'Sprint 1', from: 460, went: [
      [452, null, 0, 'Heron', 'Ada', 'Put the shop on its own address', 'chore'],
      [449, null, 0, 'Heron', 'Ada', 'A page for each product', 'feature'],
      [447, 3, 0, 'Dormouse', 'Ada', 'Send an email when somebody orders', 'feature'],
      [430, null, 0, 'Heron', 'Ada', 'Put more than one thing in the basket', 'feature'],
      [427, null, 0, 'Dormouse', 'Dormouse', 'Emails go to the junk folder', 'bug'],
      [404, null, 0, 'Heron', 'Ada', 'Pay by card', 'feature'],
      [401, 1, 0, 'Heron', 'Heron', 'The pay button works twice', 'bug'],
      [335, null, 0, 'Dormouse', 'Ada', 'Mark an order as sent', 'feature'],
      [332, null, 0, 'Dormouse', 'Ada', 'Print the address on a label', 'feature'],
      [310, null, 0, 'Heron', 'Ada', 'Say when something is sold out', 'feature'],
      [262, 5, 0, 'Heron', 'Ada', 'Search the shop', 'feature'],
      [258, null, 0, 'Dormouse', 'Dormouse', 'Labels print sideways', 'bug'],
      [239, null, 0, 'Heron', 'Ada', 'Charge less to send small things', 'feature'],
      [167.5, null, 0, 'Dormouse', 'Ada', 'Show my last ten orders', 'feature'],
      [166, null, 0, 'Dormouse', 'Ada', 'Refund an order without ringing the bank', 'feature'],
      [142, null, 0, 'Heron', 'Heron', 'Back the shop up every night', 'chore'],
      [96, 2, 0, 'Heron', 'Ada', 'Bigger pictures on a phone', 'feature'],
      [94, null, 0, 'Dormouse', 'Dormouse', 'A refund sends two emails', 'bug'],
      [93, null, 0, 'Heron', 'Ada', 'Change the price of several things at once', 'feature'],
      [27, null, 0, 'Dormouse', 'Ada', 'Add a note to an order', 'feature'],
      [25.5, null, 0, 'Heron', 'Heron', 'The basket forgets what’s in it', 'bug'],
      [4.2, null, 0, 'Heron', 'Ada', 'Take orders for collection', 'feature'],
      [2.4, 1, 0, 'Dormouse', 'Ada', 'Put the opening hours on the first page', 'feature'],
    ], next: [[null, 'Load the basket in one request', 'Heron', 0], [3, 'Let people pay without an account', 'Dormouse', 0]] }];
  }

  if (id === 'budget') {
    only(['Ada', 'Bo', 'Heron', 'Dormouse', 'Bramble'], ['Heron', 'Dormouse', 'Bramble']);
    // Sizes are S, M and L here, which the server keeps as 2, 3 and 5.
    Object.assign(shop, { default_sprint_budget: 20, estimate_scale: 'tshirt' });
    S.budget = 20;
    S.sprints = [
      { name: 'Sprint 6', from: 330, to: 246, open: 243, went: [
        [327, 5, 0, 'Heron', 'Ada', 'Show the delivery price early', 'feature'], [322, 2, 0, 'Dormouse', 'Bo', 'Put the order number on the receipt', 'feature'], [304, 3, 0, 'Bramble', 'Ada', 'Search by colour', 'feature'],
        [300, 3, 0, 'Heron', 'Heron', 'A double click pays twice', 'bug'], [278, 1, 0, 'Dormouse', 'Dormouse', 'Receipts lose their last line', 'bug'], [255, 5, 0, 'Bramble', 'Bo', 'Show similar things', 'feature'], [246, 3, 0, 'Heron', 'Ada', 'Keep two addresses', 'feature'] ] },
      { name: 'Sprint 7', from: 243, to: 148, open: 147.5, went: [
        [238, 3, 0, 'Dormouse', 'Ada', 'Receipts in two languages', 'feature'], [231, 2, 0, 'Bramble', 'Bramble', 'Search stops at the third letter', 'bug'], [212, 5, 0, 'Heron', 'Bo', 'Pay by phone', 'feature'],
        [206, null, 0, 'Dormouse', 'Ada', 'Change the shop’s phone number', 'chore'], [189, 3, 0, 'Bramble', 'Ada', 'Filter by price', 'feature'], [164, 2, 0, 'Heron', 'Heron', 'The pay button hides behind the keyboard', 'bug'], [148, 5, 0, 'Dormouse', 'Bo', 'Send back part of an order', 'feature'] ] },
      { name: 'Sprint 8', from: 147.5, to: 52, open: 51, went: [
        [143, 5, 0, 'Bramble', 'Ada', 'Remember which size you take', 'feature'], [139, 3, 0, 'Heron', 'Ada', 'Leave a note with an order', 'feature'], [118, 2, 0, 'Dormouse', 'Dormouse', 'Two emails for one order', 'bug'],
        [115, 3, 0, 'Heron', 'Bo', 'Use a voucher', 'feature'], [94, 1, 0, 'Bramble', 'Ada', 'Show sold-out things last', 'feature'], [70, 3, 0, 'Dormouse', 'Bo', 'A receipt for a gift', 'feature'], [52, 5, 0, 'Heron', 'Ada', 'Split a payment over two cards', 'feature'] ] },
      { name: 'Sprint 9', from: 51, went: [
        [47, 3, 0, 'Bramble', 'Ada', 'Find a product by its old name', 'feature'], [44, null, 0, 'Dormouse', 'Bo', 'Put the opening hours on receipts', 'feature'], [27, 5, 0, 'Heron', 'Ada', 'Pay with a saved card', 'feature'],
        [23, 2, 0, 'Dormouse', 'Dormouse', 'Receipts are a penny out', 'bug'], [3.1, 3, 0, 'Bramble', 'Bo', 'Compare two sizes', 'feature'] ],
        next: [[3, 'Load the basket in one request', 'Bramble', 0], [5, 'Let people pay without an account', 'Heron', 0]] },
    ];
  }

  if (id === 'busy') {
    Object.assign(shop, { default_sprint_budget: 180 });
    S.budget = 180;
    const more = ['Badger', 'Curlew', 'Dipper', 'Gannet', 'Ibis', 'Linnet', 'Marten', 'Newt', 'Puffin', 'Shrew', 'Fieldfare', 'Hare', 'Jackdaw', 'Vole', 'Kestrel', 'Osprey', 'Pipit', 'Redstart', 'Swift', 'Ouzel', 'Weasel', 'Bittern', 'Beaver', 'Quail', 'Merlin'];
    more.forEach((name, n) => { if (!D.people.some((p) => p.name === name)) D.people.push({ ...D.people.find((p) => p.is_agent), user_id: `00000000-0000-4000-9000-${String(n + 1).padStart(12, '0')}`, name, tagline: null, mention_handle: name.toLowerCase(), owner_id: D.me.id, owner_name: D.me.name }); });
    const agents = D.people.filter((p) => p.is_agent && p.name !== 'Wren').map((p) => p.name), top = Math.max(...D.issues.filter((i) => i.project_id === shop.id).map((i) => i.number)), first = D.issues.find((i) => i.identifier === 'SHOP-1');
    const goals = [1, 2, 3, ...['Sell in five countries', 'One stock list for every shop', 'Everybody can use it'].map((title, k) => { const n = top + 1 + k; D.issues.push({ ...first, id: `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`, number: n, identifier: `SHOP-${n}`, title, description: null }); return n; })];
    // What each goal's work is called: so many of a thing, each needing the same few jobs, as it is when many agents share one.
    const WORK = [
      [['Open {} faster', 'Keep {} when the page is closed', 'Say what went wrong with {}', 'Undo a mistake in {}'], ['the basket', 'the address step', 'the voucher box', 'the card form', 'the saved cards', 'the delivery step', 'the gift note', 'the order review', 'the wallet button', 'the total', 'the sign-in step', 'the phone number box']],
      [['Show {} on receipts', 'Send {} in the email too', 'Print {} on one line', 'Explain {} to new customers'], ['the tax', 'the delivery price', 'the voucher', 'the refund', 'the order number', 'the shop’s address', 'the gift note', 'the size', 'the colour', 'the card used', 'the return date', 'the courier']],
      [['Search {} by old names', 'Forgive a wrong letter in {}', 'Put the best match first in {}', 'Filter {} by price'], ['shoes', 'coats', 'hats', 'bags', 'toys', 'books', 'lamps', 'chairs', 'plates', 'garden tools', 'paint', 'blankets']],
      [['Translate {}', 'Use local prices in {}', 'Fit long words into {}', 'Use local dates in {}'], ['the first page', 'the basket', 'the checkout', 'receipts', 'order emails', 'the size guide', 'product pages', 'the returns page', 'the sign-up form', 'the help page', 'the search page', 'gift cards']],
      [['Read stock from {} every minute', 'Reserve stock at {}', 'Warn when {} runs low', 'Count returns at {}'], ['the high street shop', 'the station shop', 'the harbour shop', 'the market stall', 'the north warehouse', 'the south warehouse', 'the returns desk', 'the airport shop', 'the outlet', 'the pop-up shop', 'the mill shop', 'the bridge shop']],
      [['Make {} work by keyboard', 'Name every button in {}', 'Raise the contrast in {}', 'Let text grow in {}'], ['the menu', 'the basket', 'the picture viewer', 'the size picker', 'the date picker', 'the filters', 'the checkout', 'the sign-up form', 'the map', 'the order list', 'the help box', 'the footer']],
      [['Take the old code out of {}', 'Test {} on a slow phone', 'Split {} in two', 'Write down how to restart {}'], ['the order page', 'the price list', 'the nightly report', 'the email queue', 'the picture store', 'the stock count', 'the login check', 'the search index', 'the tax table', 'the address book', 'the voucher list', 'the audit log']],
    ];
    const HOW = [2, 3, 1, 5, 2, 3, 2, 1, 8, 3, 2, 5, 1, 3, 2, 3, 5, 2], people = ['Ada', 'Bo', 'Cleo']; let n = 0;
    const job = () => { const k = n++; let w = (k * 5 + (k % 11)) % 7; while (used[w] >= 47) w = (w + 1) % 7; const [verbs, things] = WORK[w], turn = (used[w] = (used[w] ?? -1) + 1), g = w === 6 ? 0 : goals[w], by = agents[(k * 7 + (k % 5)) % agents.length];
      return [HOW[k % HOW.length], g, by, k % 3 ? agents[(k * 11) % agents.length] : people[k % 9 / 3], verbs[(turn + Math.floor(turn / 12)) % 4].replace('{}', things[turn % 12]), ['feature', 'feature', 'bug', 'chore'][k % 4]]; }, used = {};
    const sprint = (name, from, to, open, until) => { const went = []; let sum = 0; while (sum < until) { const j = job(); went.push(j); sum += j[0]; } const hours = from - (to ?? 0.3); return { name, from, to, open, went: went.map((j, k) => [+(from - 0.5 - (hours - 0.5) * ((k + 1) / went.length) ** 0.93).toFixed(2), ...j]) }; };
    S.sprints = [sprint('Sprint 40', 196, 141, 140.8, 181), sprint('Sprint 41', 140.8, 92, 91.7, 181), sprint('Sprint 42', 91.7, 45, 44.9, 181), sprint('Sprint 43', 44.9, undefined, undefined, 163)];
    S.sprints.at(-1).next = Array.from({ length: 7 }, () => { const [points, g, by, , title] = job(); return [points, title, by, g]; });
    S.rituals = [
      { name: 'what-changed', prompt: 'What does the shop do now that it didn’t before? Three lines at most.', approval_mode: 'auto' },
      { name: 'what-broke', prompt: 'What did we break, and is it mended? Name the tickets.', approval_mode: 'auto' },
    ];
    const says = [['Four of the seven stock counts are read every minute. The checkout is in three more languages.', 'Receipts printed twice for an hour. Mended the same day.'], ['Every step of the checkout says what went wrong. Search forgives a wrong letter in six more departments.', 'The size picker lost its smallest size. It’s back.'], ['The basket, the menu and the filters work by keyboard. Two more shops reserve stock.', 'Nothing that a customer saw.']];
    says.forEach((notes, k) => { S.sprints[k].answers = notes; });
    // Nobody waits for a person: they answer it, and the next sprint opens.
    S.pause = { since: 1, come: {}, called: [], before: [[0.5, 'Kestrel', null, 'claim', 'what-changed']], line: '', mend: [], after: [
      [14, 'Badger', null, 'claim', 'what-broke'], [10, 'Kestrel', 'Prices are local in four more places, and the harbour shop warns when it runs low.', 'answer', 'what-changed'],
      [16, 'Badger', 'The voucher box refused good vouchers for twenty minutes. Mended, with a test.', 'answer', 'what-broke']] };
  }
})();
