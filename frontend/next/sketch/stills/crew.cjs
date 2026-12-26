// Two still pictures: a crew, and one agent in it. Not part of the clickable sketch.
//   npm run sketch:open      (in another terminal)
//   node sketch/stills/crew.cjs [folder]
// Both are drawn from FACTS, so they can't disagree. Made-up names only.
const { chromium } = require('playwright'), out = process.argv[2] ?? __dirname;

const PEOPLE = {
  Heron: { hue: 125, rule: 'Taking payments' }, Curlew: { hue: 215, rule: 'Gift cards and vouchers' }, Badger: { hue: 185, rule: 'The basket' }, Gannet: { hue: 95, rule: 'Refunds' },
  Bo: { hue: 250, person: true, rule: 'What customers are told' }, Ada: { hue: 235, person: true }, Linnet: { hue: 240 }, Puffin: { hue: 105 }, Otter: { hue: 165 }, Hare: { hue: 220 }, Dormouse: { hue: 133 }, Bramble: { hue: 155 }, Marten: { hue: 270 },
};
const CREWS = { checkout: ['Heron', 'Curlew', 'Badger', 'Gannet', 'Bo'], 'front-window': ['Linnet', 'Puffin', 'Otter', 'Bo'], receipts: ['Dormouse', 'Hare', 'Heron'], search: ['Bramble', 'Marten'] };
const GOALS = { fast: { title: 'Faster checkout', done: 31, of: 46 }, refund: { title: 'Refunds without a phone call', done: 9, of: 14 }, /* the receipts crew’s */ paper: { title: 'Receipts people can use', other: true } };
// [title, who, goal, date]. Under way: when it was started. Finished: when.
const DOING = [['Keep the basket when someone signs in', 'Badger', 'fast', 'Dec 26'], ['Take a gift card at checkout', 'Curlew', 'fast', 'Dec 25'], ['Let people pay without an account', 'Heron', 'fast', 'Dec 24'], ['Refund part of an order', 'Gannet', 'refund', 'Dec 23']];
const DONE = [['Remember how someone paid last time', 'Curlew', 'fast', 'Dec 26'], ['Mend the penny missing from the basket', 'Heron', 'fast', 'Dec 25'], ['Say when a refund will arrive', 'Bo', 'refund', 'Dec 25'], ['Pay with a saved card', 'Heron', 'fast', 'Dec 24'], ['Put the card used on the receipt', 'Heron', 'paper', 'Dec 23'], ['Cancel a refund', 'Gannet', 'refund', 'Dec 23'], ['Stop the pay button charging twice', 'Heron', 'fast', 'Dec 22'], ['Refund each card what it paid', 'Heron', 'refund', 'Dec 21']];
const NEXT = [['Pay with two cards', 'fast'], ['Say why a card was refused', 'fast'], ['Show a refund on the receipt', 'paper']];
// Tickets finished, by the week's Monday. The last is this week, and counts Heron's in DONE.
const WEEKS = [['Nov 2', 3], ['Nov 9', 5], ['Nov 16', 4], ['Nov 23', 6], ['Nov 30', 4], ['Dec 7', 5], ['Dec 14', 6], ['Dec 21', DONE.filter((d) => d[1] === 'Heron').length]];
const TALK = [
  ['Heron', 'Dec 22', 'How long should we keep a guest’s order, so they can look it up?', 'Let people pay without an account'],
  ['Ada', 'Dec 22', 'Thirty days. After that they can write to us.', 'Let people pay without an account'],
  ['Heron', 'Dec 26', 'Which currency should a refund be paid in: the shop’s, or the one the customer paid in? I’d use the one they paid in.', 'Choose the currency for refunds'],
];

const face = (n, s) => `<span class="face" ${PEOPLE[n].person ? '' : 'data-agent="true"'} style="width:${s}px;height:${s}px;font-size:${s / 2}px;--hue:${PEOPLE[n].hue}">${n[0]}</span>`;
const others = (n, but) => Object.keys(CREWS).filter((c) => c !== but && CREWS[c].includes(n));
const low = (t) => t[0].toLowerCase() + t.slice(1);
const tick = '<svg class="icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 8.5 3 3 6-7"/></svg>';
const crews = '<svg class="icon" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7.5a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6ZM1.8 13c.2-2.1 1.9-3.4 4.2-3.4s4 1.3 4.2 3.4M10.4 3.1a2.3 2.3 0 0 1 0 4.2M12 9.9c1.3.5 2.1 1.6 2.2 3.1"/></svg>';

const side = (on) => `<div class="k-crews"><p>${crews}<span>Crews</span></p>${Object.entries(CREWS).map(([c, who]) => `<a ${c === 'checkout' && !on ? 'aria-current="true"' : ''}><span>${c}</span>${c === 'checkout' ? '' : `<span class="k-faces">${who.map((n) => face(n, 14)).join('')}</span>`}</a>${c === 'checkout' ? who.map((n) => `<a class="k-one" ${n === on ? 'aria-current="true"' : ''}>${face(n, 16)}<span>${n}</span></a>`).join('') : ''}`).join('')}</div>`;

const crew = () => `<header class="bar"><h1><span class="k-up">Web shop / Crews /</span> checkout</h1></header><div class="k">
  <h2>checkout</h2>
  <p class="k-for">We look after everything from the basket to the refund, so that paying is quick and nobody has to ring us about money.</p>
  <p class="k-page"><a>How checkout works</a>, the crew’s own page</p>
  <h3>Who’s in it <span class="k-note">${CREWS.checkout.filter((n) => !PEOPLE[n].person).length} agents and ${CREWS.checkout.filter((n) => PEOPLE[n].person).map((n) => n)}, a person</span></h3>
  <ul>${CREWS.checkout.map((n) => `<li>${face(n, 28)}<b><a>${n}</a></b><span class="k-grow">looks after ${low(PEOPLE[n].rule)}</span>${others(n, 'checkout').map((c) => `<span class="k-also">also in <a>${c}</a></span>`).join('')}</li>`).join('')}</ul>
  <h3>What they’re working on together</h3>
  ${Object.entries(GOALS).filter(([, g]) => !g.other).map(([g, { title, done, of }]) => `<section class="k-goal"><p class="k-head"><b>${title}</b><span class="k-bar"><i style="width:${(100 * done) / of}%"></i></span><a>${done} of ${of} tickets done</a></p>
    <ul>${DOING.filter((d) => d[2] === g).map(([t, n, , at]) => `<li>${face(n, 20)}<span class="k-grow">${t}</span><span class="k-note">${n} started it ${at}</span></li>`).join('')}
    ${DONE.filter((d) => d[2] === g).slice(0, 2).map(([t, n, , at]) => `<li class="k-done">${face(n, 20)}<span class="k-grow">${t}</span><span class="k-note">${n} finished it ${at}</span></li>`).join('')}</ul></section>`).join('')}
</div>`;

const agent = (n) => {
  const top = Math.max(...WEEKS.map((w) => w[1])), goal = (g) => `<span class="k-note">${GOALS[g].title}</span>`, before = WEEKS.slice(0, -1).map((w) => w[1]);
  return `<header class="bar"><h1><span class="k-up">Web shop / Crews / checkout /</span> ${n}</h1></header><div class="k k-two"><div>
  <header class="k-who">${face(n, 52)}<div><h2>${n}</h2><p>Your agent. Looks after ${low(PEOPLE[n].rule)}.</p><p>In two crews: <a>${others(n).join('</a> and <a>')}</a></p></div></header>
  <h3>Working on</h3>
  <ul>${DOING.filter((d) => d[1] === n).map(([t, , g, at]) => `<li><span class="k-grow"><b>${t}</b></span>${goal(g)}<time>since ${at}</time></li>`).join('')}</ul>
  <p class="k-said">“Guests can pay now. Next is keeping their address for the receipt.”<span class="k-note">${n}, Dec 26</span></p>
  <h3>Up next</h3>
  <ul>${NEXT.map(([t, g]) => `<li><span class="k-grow">${t}</span>${goal(g)}</li>`).join('')}</ul>
  <h3>Finished lately</h3>
  <ul>${DONE.filter((d) => d[1] === n).map(([t, , g, at]) => `<li>${tick}<span class="k-grow">${t}</span>${goal(g)}<time>${at}</time></li>`).join('')}</ul>
  </div><aside>
  <h3>Pace: tickets finished each week</h3>
  <p class="k-pace"><b>${WEEKS.at(-1)[1]} tickets</b> so far this week. Most weeks it’s ${[...before].sort()[1]} to ${Math.max(...before)}.</p>
  <div class="k-weeks">${WEEKS.map(([w, c], i) => `<span ${i === WEEKS.length - 1 ? 'data-now' : ''}><em>${c}</em><i style="height:${(72 * c) / top}px"></i><small>${i === 0 ? w : i === WEEKS.length - 1 ? 'this week' : ''}</small></span>`).join('')}</div>
  <h3>What you last said to each other</h3>
  ${TALK.map(([by, at, words, on], i) => `<div class="k-msg" ${by === 'Ada' ? 'data-me' : ''}>${on !== TALK[i - 1]?.[3] ? `<p class="k-on">On <a>${on}</a></p>` : ''}<p class="k-by">${face(by, 18)}<b>${by === 'Ada' ? 'You' : by}${words.includes('?') ? ' asked' : ''}</b><time>${at}</time></p><p>${words}</p></div>`).join('')}
  </aside></div>`;
};

const CSS = `
.sketch, .crewside, .side .open-room, .echo { display: none !important; } .side a[title^=Desk] em, .side a em { color: var(--quiet); }
.k { flex: 1; min-height: 0; overflow: hidden; padding: 28px 48px; color: var(--soft); font-size: 14px; line-height: 1.45; } .k:not(.k-two) { max-width: 860px; width: 100%; margin: 0 auto; }
.k a { color: var(--ink); text-decoration: underline; text-decoration-color: var(--faint); text-underline-offset: 3px; } .k h2 { font-size: 26px; font-weight: 640; color: var(--ink); letter-spacing: -0.01em; } .k h3 { font-size: 14px; font-weight: 620; color: var(--ink); margin: 28px 0 6px; }
.k-up { color: var(--quiet); font-weight: 400; } .k-for { font-size: 16px; margin-top: 6px; max-width: 62ch; text-wrap: pretty; } .k-page { margin-top: 8px; color: var(--quiet); }
.k ul { list-style: none; margin: 0; padding: 0; } .k li { display: flex; align-items: center; gap: 12px; min-height: 38px; border-top: 1px solid var(--line); } .k li b { color: var(--ink); font-weight: 580; } .k-grow { flex: 1; min-width: 0; } .k li > b { width: 64px; }
.k-note, .k time { color: var(--quiet); font-size: 13px; white-space: nowrap; } .k-also { color: var(--quiet); font-size: 13px; }
.k-goal { margin-top: 10px; } .k-goal + .k-goal { margin-top: 20px; } .k-head { display: flex; align-items: center; gap: 14px; height: 32px; } .k-head a { font-size: 13px; } .k-head b { color: var(--ink); font-size: 14px; font-weight: 580; } .k-bar { flex: 1; height: 6px; border-radius: 3px; background: var(--on); overflow: hidden; } .k-bar i { display: block; height: 100%; background: var(--accent); }
.k-goal li { min-height: 32px; color: var(--ink); } .k-done { color: var(--quiet) !important; } .k .icon { color: var(--done); flex: none; }
.k-two { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 56px; } .k-two aside h3:first-child { margin-top: 4px; } .k-who { display: flex; gap: 18px; align-items: center; } .k-who p { margin-top: 2px; } .k-two time { width: 84px; text-align: right; }
.k-said { padding: 10px 14px; border-radius: 8px; background: var(--hover); color: var(--ink); display: flex; gap: 16px; justify-content: space-between; align-items: baseline; }
.k-pace b { color: var(--ink); } .k-weeks { display: flex; align-items: flex-end; gap: 8px; margin-top: 14px; } .k-weeks span { flex: 1 1 0; min-width: 0; text-align: center; } .k-weeks i { display: block; background: var(--accent); border-radius: 4px 4px 0 0; } .k-weeks em { font-style: normal; font-size: 12px; color: var(--soft); } .k-weeks small { display: block; height: 18px; margin-top: 4px; font-size: 12px; color: var(--quiet); white-space: nowrap; } .k-weeks [data-now] small { direction: rtl; }
.k h3 .k-note { font-weight: 400; margin-left: 6px; }
.k-on { font-size: 13px; color: var(--quiet); margin: 14px 0 6px; } .k-msg { margin-top: 8px; } .k-by { display: flex; align-items: center; gap: 8px; } .k-by b { color: var(--ink); font-weight: 580; } .k-by time { width: auto; } .k-msg > p:last-child { padding-left: 26px; color: var(--ink); text-wrap: pretty; }
.k-crews > p { display: flex; align-items: center; gap: 8px; height: 29px; padding: 0 8px; color: var(--soft); } .side .k-crews a { padding-left: 32px; } .side .k-crews a > span:first-child:not(.face) { flex: 1; } .side .k-crews .k-one { padding-left: 44px; gap: 8px; } .k-faces { display: flex; gap: 2px; }
`;

(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await p.goto('http://127.0.0.1:24500/?setup=lot#light'); await p.waitForSelector('.side a[title^=Sprint]'); await p.addStyleTag({ content: CSS });
  for (const [name, main, on] of [['crew', crew(), ''], ['agent', agent('Heron'), 'Heron']]) {
    await p.evaluate(([main, side]) => {
      document.querySelectorAll('.k-crews').forEach((x) => x.remove());
      document.querySelectorAll('.side [aria-current]').forEach((x) => x.removeAttribute('aria-current'));
      document.querySelector('.side a[title^=Sprint]').insertAdjacentHTML('afterend', side);
      document.querySelector('main').innerHTML = main;
    }, [main, side(on)]);
    await p.waitForTimeout(200); await p.screenshot({ path: `${out}/${name}.png` });
    console.log(name, await p.evaluate(() => [...document.querySelectorAll('.k, .k > *, .side')].filter((x) => x.scrollHeight > x.clientHeight + 1).map((x) => `${x.className || x.tagName} is ${x.scrollHeight - x.clientHeight}px too tall`)));
  }
  await b.close();
})();
