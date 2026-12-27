// Makes the public sample Journal in public/sample from the private one.
// It opens the private sample (real Journal, made-up trades) in a hidden Chrome, goes through its screens and saves only what they
// show: finished HTML, where a click leads, and the styles those screens use. None of the Journal's code is copied.
// public/sample/player.js (ours, written for the site) shows the screens again.
// node tools/record-sample.mjs [private sample page]
import { mkdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path'; import { homedir, tmpdir } from 'node:os';
import { launch, sleep } from './chrome.mjs';
const page = process.argv[2] || join(homedir(), 'HQ/Products/void-site-2027/after-dark/journal.html');
const out = join(import.meta.dirname, '..', 'public', 'sample'); mkdirSync(out, { recursive: true });
const NARROW = [460, 700], WIDE = [1180, 780];
// One hidden Chrome for each part: charts only draw in a window that is in front.
const all = await Promise.all([1, 2, 3, 4].map(() => launch())); setTimeout(() => { console.log('took too long'); process.exit(1); }, 110000).unref();

/** Small helpers that live in the page while it is being recorded. */
const helpers = () => {
  const day = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }), nice = (d) => day.format(new Date(d + 'T12:00:00Z')).replace(',', '');
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit' });
  let d = '', n = 0; const byTime = {}, all = [];
  window.TRADES.forEach((t, i) => { if (t.d !== d) { n = 0; d = t.d; } const at = Date.parse(d + 'T14:47:00Z') + (n++ * 21 + i % 4) * 60000, k = `${nice(d)} ${time.format(at)}`; if (byTime[k] !== undefined) throw Error('two trades at ' + k); byTime[k] = i; all.push({ i, at }); });
  const newest = [...all].sort((a, b) => b.at - a.at).map((t) => t.i);
  const R = window.R = {
    view: () => document.querySelector('#view'), newest,
    tap(sel, text, root = document) { const e = [...root.querySelectorAll(sel)].find((x) => text === undefined || (x.textContent.trim() || x.title).startsWith(text)); if (!e) throw Error(`no ${sel} ${text}`); e.click(); },
    go: (name) => R.tap('#rail button', name),
    async drawn() { for (let i = 0; i < 60; i++) { await new Promise((r) => requestAnimationFrame(r)); if (i && ![...document.querySelectorAll('.chart-box')].some((b) => !b.childElementCount)) return; } throw Error('a chart never drew'); },
    trade() { const w = document.querySelector('.td-when')?.textContent, m = w && w.match(/^(\w+ \w+ \d+) · (\d\d:\d\d)/); return m ? byTime[`${m[1]} ${m[2]}`] : undefined; },
    html(el) {   // what the screen shows, with what is typed or ticked written into it
      const copy = el.cloneNode(true), a = el.querySelectorAll('input,textarea,select'), b = copy.querySelectorAll('input,textarea,select');
      a.forEach((x, i) => { const y = b[i]; if (x.tagName === 'SELECT') [...y.options].forEach((o, k) => o.toggleAttribute('selected', k === x.selectedIndex)); else if (x.tagName === 'TEXTAREA') y.textContent = x.value; else if (/checkbox|radio/.test(x.type)) y.toggleAttribute('checked', x.checked); else if (x.type !== 'file' && x.value) y.setAttribute('value', x.value); });
      copy.querySelectorAll('input[type=file]').forEach((x) => x.remove()); copy.querySelectorAll('[data-at]').forEach((x) => x.removeAttribute('data-at'));
      return copy.innerHTML;
    },
    dayCard() { const h2 = [...document.querySelectorAll('#view .card h2')].find((e) => /^\w{3} \w{3} \d+$/.test(e.textContent)), at = h2 && h2.closest('.card').parentElement; if (at) at.setAttribute('data-daycard', ''); return at; },
    /** Where did that click lead? */
    where() {
      const at = document.querySelector('#app').dataset.page, t = R.trade();
      if (at === 'trades') { if (t !== undefined && !document.querySelector('.desk-l')) return 'trade/' + t; return 'list:' + JSON.stringify({ s: [...document.querySelectorAll('.tbar select')].map((x) => x.value), n: [...document.querySelectorAll('.drow')].length }); }
      if (at === 'reviews') { const w = document.querySelector('h1.mono')?.textContent; return w ? 'week/' + w : 'reviews'; }
      return at;
    },
    rows() {     // the trades the list shows, by the day above them and their time
      const got = []; let head = ''; for (const e of document.querySelectorAll('.desk-l .desk-d, .desk-l .drow')) { if (e.classList.contains('desk-d')) head = e.firstChild.textContent; else { const m = e.textContent.match(/(\d\d:\d\d)/); got.push(byTime[`${head} ${m && m[1]}`]); } } return got;
    },
    async mark(back) {  // write on every clickable thing where it leads
      const list = () => [...document.querySelectorAll('#view .stat.click, #view button.so-r, #view tr.click, #view .cal-cell.wk[tabindex], #view .heat-c, #view .card .btn')].filter((e) => !/^(Today|Show |Clear)/.test(e.textContent));
      const text = () => list().map((e) => e.textContent).join('~'), was = text(), n = list().length, to = [], late = !!document.querySelector('.heat-c');   // the hour grid draws a moment after the page
      for (let i = 0; i < n; i++) {
        list()[i].click(); const w = R.where();
        to.push(w.startsWith('list:') ? `list/${R.rows().join('.')}/${JSON.parse(w.slice(5)).s.slice(0, 4).join('|')}` : w);
        if (document.querySelector('#app').dataset.page !== back.toLowerCase()) R.go(back);
        document.querySelector('#overlayRoot').replaceChildren(); if (late) await R.drawn();
      }
      if (text() !== was) throw Error('the screen changed: ' + was.slice(0, 200) + ' >> ' + text().slice(0, 200));
      list().forEach((e, i) => { if (to[i] !== back.toLowerCase()) e.setAttribute('data-go', to[i]); });
    },
  };
};
async function open(c, [w, h], large) {
  const p = await c.open('about:blank');
  await p.cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await p.cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await p.goto('file:///' + page); await p.until(() => document.querySelector('.acards') && true, 'the sample'); await sleep(300);
  await p.run((large) => window.postMessage({ sampleHost: true, action: 'resize', large }, '*'), large); await sleep(300); await p.run(helpers); return p;
}
const states = {}, save = (k, v) => { if (!v) throw Error('empty ' + k); states[k] = v; };

async function dash(c, size, large, tag) {
  const p = await open(c, size, large), keep = async (k, mark = true) => { if (mark) await p.run(async () => { await R.drawn(); await R.mark('Dashboard'); }); save(`${tag}:dash/${k}`, await p.run(async () => { await R.drawn(); R.dayCard(); return R.html(R.view()); })); };
  await p.run(() => R.go('Dashboard')); await sleep(200);
  const seg = (t) => p.run((t) => R.tap('.page-head .seg button', t), t), names = { overview: 'Overview', edge: 'Where it comes from', risk: 'Risk', habits: 'Habits' };
  // the trades of every day in the calendar, in dollars and in R; then each filter on its own, then last month
  const days = await p.run(() => [...document.querySelectorAll('.cal-cell.has')].map((e) => e.dataset.day));
  for (const unit of ['R', '$']) {
    await seg(unit);
    for (const d of days) save(`${tag}:day/${d}/${unit}`, await p.run((d) => {
      const pick = () => { document.querySelector(`.cal-cell[data-day="${d}"]`).click(); const at = R.dayCard(); if (!at) throw Error('no card for ' + d); return [...at.querySelectorAll('tr.click')]; }, to = [];
      for (let i = 0, n = pick().length; i < n; i++) { pick()[i].click(); const t = R.trade(); if (t === undefined) throw Error('no trade behind ' + d); to.push(t); R.go('Dashboard'); }
      pick().forEach((e, i) => e.setAttribute('data-go', 'trade/' + to[i])); return R.html(R.dayCard());
    }, d));
  }
  await p.run(() => { R.go('Trades'); R.go('Dashboard'); });
  const picks = await p.run(() => [...document.querySelectorAll('.tbar select')].map((s) => [...s.options].slice(1).map((o) => o.value)));
  for (const [i, list] of picks.entries()) for (const v of list) {
    const set = (v) => p.run((i, v) => { const s = document.querySelectorAll('.tbar select')[i]; s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, i, v);
    await set(v); await keep(`filter/${i}/${v}`); await set('');
  }
  await p.run(() => document.querySelector('.cal-head .ibtn').click()); await keep('nov'); await p.run(() => document.querySelectorAll('.cal-head .ibtn')[1].click());
  for (const [id, name] of Object.entries(names)) {
    await p.run((name) => { document.querySelector('#dashLayout').click(); R.tap('.cm-i', name); }, name);
    for (const unit of ['$', 'R']) for (const range of ['Today', 'Week', 'Month', 'All']) { await seg(unit); await seg(range); await keep(`${id}/${range.toLowerCase()}/${unit}`); }
    await seg('$'); await seg('Month');
  }
  if (p.errors.length) throw Error(p.errors[0]);
}
async function trades(c, size, large, tag) {
  const p = await open(c, size, large); await p.run(() => R.go('Trades')); await sleep(250);
  const wide = await p.run(() => !!document.querySelector('.desk-r'));
  await p.run(() => { const r = R.rows(); if (r.length !== 110 || r.some((x, i) => x !== R.newest[i])) throw Error('the list is not in the expected order'); document.querySelectorAll('.drow').forEach((e, i) => e.setAttribute('data-trade', r[i])); });
  const list = await p.run(() => R.html(R.view()));
  if (wide) { const got = await p.run(filters); checks = got.checks; save('facts', got.facts); }
  if (wide) {
    save(`${tag}:trades`, await p.run(() => { document.querySelector('.desk-r').replaceChildren(); document.querySelectorAll('.drow').forEach((e, i) => e.setAttribute('data-trade', R.newest[i])); return R.html(R.view()); }));
    for (let i = 0; i < 110; i++) { const r = await p.run(async (i) => { document.querySelectorAll('.drow')[i].click(); await R.drawn(); const pane = document.querySelector('.desk-r'); return [R.trade(), R.html(pane)]; }, i); if (r[0] === undefined) throw Error('no trade ' + i); save(`${tag}:trade/${r[0]}`, r[1]); }
    save('shots', await p.run(() => { R.tap('.td-tabs button', 'Screenshots'); return R.html(document.querySelector('.media-body')); })); save('videos', await p.run(() => { R.tap('.td-tabs button', 'Videos'); return R.html(document.querySelector('.media-body')); }));
  } else {
    save(`${tag}:trades`, list);
    for (let i = 0; i < 110; i++) { const r = await p.run(async (i) => { document.querySelectorAll('.drow')[i].click(); await R.drawn(); const v = [R.trade(), R.html(R.view())]; R.tap('.td-h1 .ibtn'); return v; }, i); if (r[0] === undefined) throw Error('no trade ' + i); save(`${tag}:trade/${r[0]}`, r[1]); }
  }
  await p.run(() => R.tap('.page-head .seg button', 'Days')); await sleep(150);
  await p.run(() => { for (let e; (e = document.querySelector('.wk-toggle[aria-expanded=false]'));) e.click(); });
  await p.run(() => { const n = document.querySelectorAll('.dcard').length, to = []; for (let i = 0; i < n; i++) { document.querySelectorAll('.dcard')[i].click(); to.push(R.trade()); R.go('Trades'); } document.querySelectorAll('.dcard').forEach((e, i) => { if (to[i] === undefined) throw Error('day card'); e.setAttribute('data-go', 'trade/' + to[i]); e.setAttribute('data-day', window.TRADES[to[i]].d); }); });
  save(`${tag}:trades/days`, await p.run(() => R.html(R.view())));
  await p.run(() => R.tap('.page-head .seg button', 'Table')); await sleep(150);
  await p.run(() => { const r = [...document.querySelectorAll('#view tbody tr')]; if (r.length !== 110) throw Error('table rows ' + r.length); r.forEach((e, i) => e.setAttribute('data-trade', R.newest[i])); });
  save(`${tag}:trades/table`, await p.run(() => R.html(R.view())));
  if (p.errors.length) throw Error(p.errors[0]);
}
/** Facts about each trade, and the list's own numbers for every filter: tools/check-sample.mjs compares the player with them. */
let checks;
function filters() {
  const pick = (i, v) => { const s = document.querySelectorAll('.tbar select')[i]; s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, acct = [], checks = [];
  const read = (f, period) => ({ f, period, ids: R.rows(), sum: [...document.querySelectorAll('.tsum .v')].map((e) => e.textContent) });
  [...document.querySelectorAll('.tbar select')].map((s) => [...s.options].slice(1).map((o) => o.value)).forEach((list, i) => list.forEach((v) => { pick(i, v); const c = read([i, v], 'all'); if (!i) c.ids.forEach((t) => { acct[t] = v; }); checks.push(c); pick(i, ''); }));
  ['all', 'today', 'week', 'lastweek', 'month'].forEach((p, i) => { document.querySelectorAll('.tbar .seg button')[i].click(); checks.push(read(null, p)); }); document.querySelectorAll('.tbar .seg button')[0].click();
  return { checks, facts: window.TRADES.map((t, i) => [t.d, t.s, t.u, t.f, acct[i], t.n, t.n / (24 * t.q)]) };
}
async function rest(c) {
  const p = await open(c, NARROW, false), get = () => p.run(async () => { await R.drawn(); return R.html(R.view()); });
  save('accounts', await get()); for (const g of ['Status', 'None']) { await p.run((g) => R.tap('.seg button', g), g); save('accounts/' + g.toLowerCase(), await get()); }
  await p.run(() => R.go('Weekly')); save('reviews', await get());
  for (const [t, k] of [['Needs', 'due'], ['Has recap', 'recap']]) { await p.run((t) => R.tap('.page-head .seg button', t), t); save('reviews/' + k, await get()); }
  await p.run(() => R.tap('.page-head .seg button', 'All')); const n = await p.run(() => document.querySelectorAll('.wcard').length);
  for (let i = 0; i < n; i++) { const k = await p.run((i) => { document.querySelectorAll('.wcard')[i].click(); return document.querySelector('h1.mono').textContent; }, i); save('week/' + k, await get()); await p.run(() => R.tap('.page-head .ibtn')); }
  await p.run(() => R.go('Checklist')); save('checklist', await get());
  states.ticked = await p.run(() => { document.querySelector('.ck input').click(); return new Promise((r) => setTimeout(() => r(document.querySelector('.ck').outerHTML + document.querySelector('.runner').innerHTML.slice(0, 700)), 150)); });
  await p.run(() => document.querySelector('.ck input').click()); await sleep(150); await p.run(() => R.tap('.page-head .seg button', 'In-trade')); save('checklist/trade', await get());
  await p.run(() => R.go('News')); save('news', await get()); await p.run(() => R.go('Import')); save('import', await get());
  await p.run(() => R.go('Settings')); await sleep(150); const links = await p.run(() => document.querySelectorAll('.set-link').length);
  for (let i = 0; i < links; i++) { await p.run((i) => document.querySelectorAll('.set-link')[i].click(), i); await sleep(80); save('settings/' + i, await get()); }
  await p.run(() => R.go('Accounts'));
  await p.run(() => document.querySelector('#hsearch').click()); await sleep(400); save('search', await p.run(() => R.html(document.querySelector('#overlayRoot')))); await p.run(() => document.querySelector('#overlayRoot').replaceChildren());
  await p.run(() => document.querySelector('#barActions button[title="Log a trade"]').click()); await sleep(400); save('log', await p.run(() => R.html(document.querySelector('#overlayRoot')))); await p.run(() => document.querySelector('#overlayRoot').replaceChildren());
  save('menu', await p.run(() => { R.go('Dashboard'); document.querySelector('#dashLayout').click(); return document.querySelector('.cmenu').outerHTML; }));
  await p.run(() => { document.body.click(); R.go('Accounts'); });
  const shell = await p.run(() => { const a = document.querySelector('#app').cloneNode(true); a.querySelector('#view').replaceChildren(); a.querySelector('#bg')?.remove(); a.querySelector('.rail .on')?.classList.remove('on'); return a.outerHTML; });
  await p.run(() => window.postMessage({ sampleHost: true, action: 'resize', large: true }, '*')); await sleep(300); save('barLarge', await p.run(() => document.querySelector('#barActions').innerHTML));
  if (p.errors.length) throw Error(p.errors[0]);
  return { shell, css: await p.run(() => [...document.querySelectorAll('style')].map((e) => e.textContent).join('\n')), html: await p.run(() => document.documentElement.getAttributeNames().map((n) => `${n}="${document.documentElement.getAttribute(n)}"`).join(' ')) };
}
const t0 = Date.now();
const [, , , r] = await Promise.all([dash(all[0], NARROW, false, 'n'), dash(all[1], WIDE, true, 'w'), trades(all[2], WIDE, true, 'w'), rest(all[3]).then(async (r) => { await trades(all[3], NARROW, false, 'n'); return r; })]);
console.log(Object.keys(states).length, 'screens', Math.round((Date.now() - t0) / 1000) + 's', Math.round(JSON.stringify(states).length / 1024) + ' KB raw');
process.env.RAW ||= join(tmpdir(), 'void-sample-raw.json'); writeFileSync(process.env.RAW, JSON.stringify({ states, checks, ...r }));
await Promise.all(all.map((c) => c.close()));
await import('./pack-sample.mjs'); process.exit(0);
