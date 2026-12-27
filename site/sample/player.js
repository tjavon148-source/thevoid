// Plays the sample Journal: shows recorded screens (made-up trades) and answers clicks. It holds no Journal code and saves nothing.
// The screens come from tools/record-sample.mjs. The page around it talks to it with small messages (see "The page around it").
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $('#app'), view = $('#view'), over = $('#overlayRoot'), toasts = $('#toasts');
  const post = (m) => { if (parent !== window) parent.postMessage({ sampleJournal: true, ...m }, location.origin); };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {}, coming = {};
  const need = (f) => coming[f] ??= fetch(`${f}.json?v=${app.dataset.v}`).then((r) => { if (!r.ok) throw Error(r.status); return r.json(); }).then((d) => { for (const k in d.s) store[k] = [d.t, d.s[k]]; if (d.facts) store.facts = d.facts; });
  const screen = (k) => { const v = store[k]; return v && v[1].map((i) => v[0][i]).join(''); };
  const make = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };

  const fresh = { page: 'accounts', group: '', layout: 'overview', range: 'month', unit: '$', filter: null, nov: false, tview: 'desk', period: 'all', f: ['', '', '', '', ''], q: '', ids: null, trade: null, reviews: '', week: null, list: '', set: 0 };
  const S = { ...fresh }, ticks = {}; let large = false, blind = false, account = 1, engaged = false, touched = false, turn = 0;
  const ROOMS = JSON.parse(app.dataset.rooms), wide = () => view.clientWidth >= 900, size = () => (large ? 'w' : 'n');

  function toast(text) {
    const el = document.createElement('div'); el.className = 'toast'; el.append(Object.assign(document.createElement('span'), { textContent: text }));
    toasts.replaceChildren(el); setTimeout(() => el.remove(), 3400);
  }
  const off = () => toast('This action is off in the sample Journal.');

  // ---------- the label on the page's button ----------
  function label() {
    const done = [0, 1, 2, 3, 4].filter((i) => ticks[i]).length;
    post({ type: 'sample-label', text: blind ? 'HIDDEN' : S.page === 'checklist' && done < 5 ? `PRE-SESSION ${done}/5` : `ROOM ${ROOMS[account]}` });
    post({ type: 'preview-state', account: `Sim ${account + 1}`, ticks: [0, 1, 2, 3, 4].map((i) => !!ticks[i]) });
    for (const b of $$('#rail button')) { const on = b.getAttribute('aria-label') === NAMES[S.page]; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }
    const dot = $('#rail .dot'); if (dot) dot.hidden = done === 5;
  }
  const NAMES = { dashboard: 'Dashboard', trades: 'Trades', accounts: 'Accounts', reviews: 'Weekly reviews', checklist: 'Checklist', news: 'News', import: 'Import', settings: 'Settings' };
  const pageOf = (name) => Object.keys(NAMES).find((k) => NAMES[k] === name);

  // ---------- which screen is showing ----------
  const file = () => (S.page === 'dashboard' ? `dash-${size()}` : S.page === 'trades' ? `trades-${wide() ? 'w' : 'n'}` : 'core');
  function key() {
    if (S.page === 'dashboard') return `${size()}:dash/` + (S.filter ? `filter/${S.filter[0]}/${S.filter[1]}` : S.nov ? 'nov' : `${S.layout}/${S.range}/${S.unit}`);
    if (S.page === 'trades') { const w = wide() ? 'w' : 'n'; return S.trade !== null && !(wide() && S.tview === 'desk') ? `${w}:trade/${S.trade}` : `${w}:trades${S.tview === 'desk' ? '' : '/' + S.tview}`; }
    if (S.page === 'accounts') return 'accounts' + S.group;
    if (S.page === 'reviews') return S.week ? `week/${S.week}` : 'reviews' + S.reviews;
    if (S.page === 'checklist') return 'checklist' + S.list;
    return S.page === 'settings' ? `settings/${S.set}` : S.page;
  }
  async function show(patch = {}, { keep = false } = {}) {
    const from = S.page, mine = ++turn; Object.assign(S, patch); app.dataset.page = S.page; label();
    if (!store[key()]) { try { await need('core'); await need(file()); if (S.page === 'trades' && !wide()) await need('trades-n'); } catch { delete coming[file()]; if (mine === turn) toast('That part didn’t load. Check your connection and try again.'); return; } }
    if (mine !== turn) return;
    const html = screen(key()); if (!html) return off();
    const top = view.scrollTop; view.replaceChildren(make(html)); view.scrollTop = keep ? top : 0;
    $$('.chart.pick', view).forEach((c) => c.classList.remove('pick'));
    if (S.page === 'checklist') drawTicks();
    if (S.page === 'trades') { if ($('.tsum', view)) drawList(); else drawNav(); }
    if (S.page !== from) enter();
  }
  function enter() {
    const page = $('.page', view); if (still || !page) return;
    page.classList.add('mo'); $$('.card, .kpi, .stat', page).slice(0, 14).forEach((e, i) => e.style.setProperty('--i', i)); $$('.cal-cell', page).forEach((e, i) => e.style.setProperty('--i', i));
    setTimeout(() => page.classList.remove('mo'), 2200);
  }
  const go = (page, patch = {}) => { if (page === 'vault') return off(); close(); return show({ ...fresh, group: S.group, layout: S.layout, range: S.range, unit: S.unit, tview: S.tview, set: S.set, ...patch, page }); };

  // ---------- trades: the list, its filters and its numbers ----------
  // facts: one row per trade, [day, side, setup, tag, account, net, R]
  const money = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const tone = (n) => (n > 0 ? 'win' : n < 0 ? 'loss' : ''), sum = (a) => a.reduce((x, y) => x + y, 0);
  const TODAY = '2026-12-26', PERIOD = { all: () => true, today: (d) => d === TODAY, week: (d) => d >= '2026-12-21', lastweek: (d) => d >= '2026-12-14' && d < '2026-12-21', month: (d) => d >= '2026-12-01' };
  const RESULT = { win: (t) => t[5] > 0, loss: (t) => t[5] < 0, open: () => false, review: () => false, mistake: (t) => t[3] !== 'Followed plan', plan: (t) => t[3] === 'Followed plan', video: () => false };
  const fits = (t, i) => (S.ids ? S.ids.includes(i) : PERIOD[S.period](t[0])) && (!S.f[0] || t[4] === S.f[0]) && (!S.f[1] || t[2] === S.f[1]) && (!S.f[2] || t[3] === S.f[2]) && (!S.f[3] || t[1] === S.f[3]) && (!S.f[4] || RESULT[S.f[4]](t))
    && (!S.q || `${t[2]} ${t[3]} ${t[1]} MNQH7`.toLowerCase().includes(S.q.toLowerCase()));
  const picked = () => store.facts.map((t, i) => (fits(t, i) ? i : -1)).filter((i) => i >= 0).reverse();
  function drawList() {
    const ids = picked(), has = new Set(ids), rows = ids.map((i) => store.facts[i]), net = rows.map((t) => t[5]), won = net.filter((n) => n > 0), lost = net.filter((n) => n < 0), n = rows.length;
    const mean = n ? sum(rows.map((t) => t[6])) / n : 0, pf = lost.length ? (sum(won) / -sum(lost)).toFixed(2) : won.length ? 'No losses' : '—';
    const put = [[n ? money(sum(net)) : '—', tone(sum(net))], [String(n)], [n ? `${Math.round(won.length / (won.length + lost.length || 1) * 100)}%` : '—'], [n ? money(sum(net) / n) : '—'], [pf], [n ? `${mean > 0 ? '+' : mean < 0 ? '−' : ''}${Math.abs(mean).toFixed(2)}R` : '—'], [String(new Set(rows.map((t) => t[0])).size)]];
    $$('.tsum .v', view).forEach((e, i) => { e.textContent = put[i][0]; e.className = `v num ${put[i][1] || ''}`; });
    $$('.tbar .seg button', view).forEach((b, i) => b.classList.toggle('on', !S.ids && Object.keys(PERIOD)[i] === S.period));
    $$('.tbar select', view).forEach((s, i) => { s.value = S.f[i]; s.classList.toggle('on', !!S.f[i]); });
    const q = $('.tsearch', view); if (q && q.value !== S.q) q.value = S.q;
    $$('[data-trade]', view).forEach((e) => { (e.closest('[role=listitem]') || e).hidden = !has.has(+e.dataset.trade); });
    // a day (or a week) with no trades left goes, and its total follows what is still listed
    for (const d of $$('.desk-d', view)) { const mineIds = []; for (let e = d.nextElementSibling; e && !e.classList.contains('desk-d'); e = e.nextElementSibling) if (!e.hidden) mineIds.push(+$('[data-trade]', e).dataset.trade); const t = sum(mineIds.map((i) => store.facts[i][5])); d.hidden = !mineIds.length; d.lastChild.textContent = money(t); d.lastChild.className = `num ${tone(t)}`; }
    if (S.tview === 'days') { const days = new Set(rows.map((t) => t[0])), whole = n === 110; $$('.dcard', view).forEach((c) => { c.hidden = !days.has(c.dataset.day); }); $$('section.wk', view).forEach((w) => { w.hidden = !$$('.dcard', w).some((c) => !c.hidden); }); if (!whole) $$('.dcard:not([hidden])', view).forEach((c) => dayCard(c, rows.filter((t) => t[0] === c.dataset.day))); }
    $('.none', view)?.remove(); const holder = $('.desk, .days, .card:has(> table.t), .tt-w', view)?.closest('.page > div:last-child');
    if (holder) holder.hidden = !n;
    if (!n) $('.page', view).append(make('<div class="none"><div class="card row between wrap" style="gap:10px"><span class="muted">No trades match these filters.</span><button class="btn" data-do="clear">Clear filters</button></div></div>'));
    const pane = $('.desk-r', view); if (pane && n) { if (S.trade === null || !has.has(S.trade)) S.trade = ids[0]; openPane(); }
  }
  function dayCard(c, rows) {
    const v = $$('.v, .dc-t', c), t = sum(rows.map((x) => x[5])), won = rows.filter((x) => x[5] > 0).length;
    v[0].textContent = rows.length; v[1].textContent = `${Math.round(won / rows.length * 100)}%`; v[2].textContent = money(t);
  }
  function openPane() {
    const pane = $('.desk-r', view); pane.replaceChildren(make(screen(`w:trade/${S.trade}`))); pane.scrollTop = 0;
    $$('.drow', view).forEach((r) => { const on = +r.dataset.trade === S.trade; r.classList.toggle('on', on); on ? r.setAttribute('aria-current', 'true') : r.removeAttribute('aria-current'); });
    drawNav();
  }
  const near = (d) => { const ids = picked(), at = ids.indexOf(S.trade); return ids[at + d]; };
  function drawNav() { const [, up, down] = $$('.td-nav .ibtn', view); if (down) { up.disabled = near(-1) === undefined; down.disabled = near(1) === undefined; } }
  function openTrade(i) {
    if (i === undefined) return; if (!($('.desk-r', view))) return show({ page: 'trades', trade: i });
    S.trade = i; openPane(); $('.drow.on', view)?.scrollIntoView({ block: 'nearest' });
  }

  // ---------- checklist ----------
  function drawTicks() {
    const boxes = $$('.ck', view), on = S.list ? S.on ||= {} : ticks; let done = 0, need5 = 0, req = 0;
    boxes.forEach((b, i) => { const r = !!$('.req', b); b.classList.toggle('done', !!on[i]); $('input', b).checked = !!on[i]; req += r; done += !!on[i]; need5 += r && !!on[i]; });
    const count = $('.runner .mono', view), bar = $('.runner .progress i', view); if (!count) return;
    count.textContent = `${need5}/${req} required · ${done}/${boxes.length} total`; if (bar) bar.style.width = `${Math.round(need5 / (req || 1) * 100)}%`;
  }

  // ---------- pop-ups ----------
  let before = null;
  const close = () => { if (!over.firstChild && !$('.cmenu')) return; over.replaceChildren(); $('.cmenu')?.remove(); before?.focus?.({ preventScroll: true }); before = null; };
  async function popup(k) { before = document.activeElement; try { await need('core'); } catch { return off(); } over.replaceChildren(make(screen(k))); const f = $('input, button', over); f?.focus({ preventScroll: true }); if (k === 'log') $$('input[type=datetime-local]', over)[0].value = '2026-12-24T09:30'; }
  const rowsOf = () => $$('.kp-it', over).filter((r) => !r.hidden);
  const aim = (r) => { $$('.kp-it', over).forEach((x) => { x.classList.toggle('on', x === r); x.setAttribute('aria-selected', String(x === r)); }); if (r) { r.scrollIntoView({ block: 'nearest' }); $('.kp-in', over).setAttribute('aria-activedescendant', r.id); } };
  function run(row) {
    const name = $('.kp-l', row).textContent.trim(), page = pageOf(name); close();
    if (page) go(page); else if (name === 'Log a trade') popup('log'); else if (name.startsWith('Show or hide the side')) rail(); else off();
  }
  const rail = (shut = app.dataset.rail !== 'collapsed') => { if (shut) app.dataset.rail = 'collapsed'; else delete app.dataset.rail; const b = $('.rail-fold'), t = shut ? 'Show names in the menu' : 'Collapse the menu'; b.dataset.tip = `${t}   [`; b.setAttribute('aria-label', t); b.setAttribute('aria-expanded', String(!shut)); };

  // ---------- clicks ----------
  const nth = (b) => [...b.parentElement.children].indexOf(b), mark = (b) => $$('button', b.parentElement).forEach((x) => x.classList.toggle('on', x === b));
  function follow(to) {
    const [kind, a, b] = to.split('/');
    if (kind === 'trade') return go('trades', { trade: +a });
    if (kind === 'list') return go('trades', { ids: a.split('.').map(Number), f: [...b.split('|'), ''] });
    if (kind === 'week') return go('reviews', { week: to.slice(5) });
    return go(kind);
  }
  function calendar(day) {     // the day's trades change beside (or under) the calendar; the rest of the page stays
    const cell = $(`.cal-cell[data-day="${day}"]`, view), at = $('[data-daycard]', view), html = screen(`${size()}:day/${day}/${S.unit}`); if (!at || !html || S.filter) return off();
    $$('.cal-cell.sel', view).forEach((c) => c.classList.remove('sel')); cell.classList.add('sel'); at.replaceChildren(make(html));
  }
  document.addEventListener('click', (e) => {
    const t = e.target, el = (s) => t.closest(s), menu = $('.cmenu');
    if (menu && !el('.cmenu')) { menu.remove(); if (!el('#dashLayout')) return; else return; }
    if (t.matches('.scrim, .kp-scrim')) return close();
    let b;
    if (b = el('.kp-it')) return run(b);
    if (el('.kp')) return;
    if (el('.modal')) { const x = el('button'); if (x?.matches('.ql-side')) { mark(x); $$('.ql-side', over).forEach((s) => s.setAttribute('aria-pressed', String(s === x))); } else if (x) { if (x.textContent.trim() !== 'Cancel') off(); close(); } return; }
    if (b = el('.cm-i')) { const i = $$('.cm-i', menu).indexOf(b); close(); return i < 4 ? show({ layout: ['overview', 'edge', 'risk', 'habits'][i], filter: null, nov: false }) : off(); }
    if (el('#hsearch')) return popup('search');
    if (el('#hmenu')) return rail(false);
    if (el('.rail-fold')) return rail();
    if (b = el('#rail button')) return b.classList.contains('door') ? off() : go(pageOf(b.getAttribute('aria-label')));
    if (el('.bk-light')) return toast('Sample data only. Reload the page to reset.');
    if (el('.sess-b')) return go('settings', { set: 1 });
    if (b = el('#barActions button')) { const i = $$('#barActions .ibtn').indexOf(b); if (i === 0) { blind = !blind; b.classList.toggle('on', blind); b.setAttribute('aria-pressed', String(blind)); return label(); } if (i === 1) return popup('log'); return post({ type: i === 2 ? 'tj-toggle-large' : i === 3 ? 'sample-expand' : 'tj-close' }); }
    if (!el('#view') || el('.info')) return;
    if (el('[data-do=clear]')) return show({ period: 'all', f: ['', '', '', '', ''], q: '', ids: null });
    if (el('.tt-pick')) { e.preventDefault(); return off(); }
    if (b = el('.wk-rev')) return go('reviews', { week: weekOf(b) });
    if (b = el('.wk-toggle')) { const open = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', String(open)); $('.wk-caret', b).classList.toggle('open', open); b.closest('.wk').querySelector('.dgrid').hidden = !open; return; }
    if (b = el('[data-go]')) return follow(b.dataset.go);
    if (b = el('[data-trade]')) return openTrade(+b.dataset.trade);
    if (b = el('.td-tabs button')) { const i = nth(b), body = $('.media-body', view); mark(b); if (i) body.replaceChildren(make(screen(['', 'shots', 'videos'][i]))); else body.replaceChildren(...$('.media-body', make(screen(`${wide() ? 'w' : 'n'}:trade/${S.trade}`))).childNodes); return; }
    if (b = el('.td-nav .ibtn')) { const i = nth(b); return i === 0 ? off() : openTrade(near(i === 1 ? -1 : 1)); }
    if (el('.td-h1 .ibtn')) return show({ trade: null });
    if (b = el('.td .chips .chip')) { const on = b.classList.toggle('on'); b.setAttribute('aria-pressed', String(on)); return; }
    if (b = el('.card .chips .chip')) { const on = b.classList.contains('on'); mark(b); if (on) b.classList.remove('on'); return; }
    if (b = el('.tt-sort')) return sortBy(b);
    if (b = el('.cal-cell')) return b.classList.contains('has') ? calendar(b.dataset.day) : undefined;
    if (b = el('.cal-head .ibtn')) { const back = nth(b) === 0; if (S.filter || S.layout !== 'overview' || S.range !== 'month' || S.unit !== '$' || S.nov === back) return toast('The sample only has trades from Nov 30 to Dec 24.'); return show({ nov: back }, { keep: true }); }
    if (S.page === 'dashboard') {
      if (el('#dashLayout')) { const r = el('#dashLayout').getBoundingClientRect(); before = el('#dashLayout'); document.body.append(make(screen('menu'))); const m = $('.cmenu'); m.style.left = `${Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8))}px`; m.style.top = `${r.bottom + 6}px`; $('.cm-i', m).focus({ preventScroll: true }); return; }
      const text = el('button')?.textContent.trim();
      if ((b = el('.page-head .seg button'))) return ['$', 'R'].includes(text) ? show({ unit: text, filter: null, nov: false }) : show({ range: text.toLowerCase(), filter: null, nov: false });
      if (text === 'Clear filters') return show({ filter: null }); if (text === 'Today' && S.nov) return show({ nov: false }, { keep: true }); if (text === 'Show $') return show({ unit: '$' });
      if (text === 'Show all time' || text === 'All time') return show({ range: 'all' });
    }
    if (S.page === 'trades' && (b = el('.page-head .seg button'))) return show({ tview: ['desk', 'days', 'table'][nth(b)], trade: null });
    if (S.page === 'trades' && (b = el('.tbar .seg button'))) { S.period = Object.keys(PERIOD)[nth(b)]; S.ids = null; return drawList(); }
    if (S.page === 'trades' && el('.page-head .btn')) return popup('log');
    if (S.page === 'accounts' && (b = el('.seg button'))) return show({ group: ['', '/status', '/none'][nth(b)] }, { keep: true });
    if (S.page === 'reviews') {
      if (b = el('.wcard')) return show({ week: weekOf(b) });
      if (b = el('.page-head .seg button')) return show({ reviews: ['', '/due', '/recap'][nth(b)] });
      if (S.week && (b = el('.page-head .ibtn'))) { if (/Back/.test(b.title)) return show({ week: null }); const at = WEEKS.indexOf(S.week) + (/Older/.test(b.title) ? 1 : -1); return WEEKS[at] ? show({ week: WEEKS[at] }) : off(); }
    }
    if (S.page === 'checklist') { if (b = el('.page-head .seg button')) return show({ list: nth(b) ? '/trade' : '' }); if (el('.runner .btn')?.textContent.trim() === 'Reset') { const on = S.list ? S.on : ticks; for (const k in on) delete on[k]; drawTicks(); return label(); } }
    if (S.page === 'settings' && (b = el('.set-link'))) return show({ set: $$('.set-link', view).indexOf(b) });
    if (S.page === 'import' && el('.btn')) return go('trades');
    if (el('button, a, [role=button], .click')) { e.preventDefault(); off(); }
  });
  const WEEKS = JSON.parse(app.dataset.weeks), weekOf = (el) => WEEKS.find((w) => (el.closest('.wk') || el).textContent.replace(/\s/g, '').includes(w.replace(/\s/g, '')));
  function sortBy(b) {
    const th = b.closest('th'), i = nth(th), down = th.getAttribute('aria-sort') !== 'descending', body = $('#view tbody'), was = $('.tt-sort.on', view);
    if (was && was !== b) { was.classList.remove('on'); b.classList.add('on'); const a = $('.tt-arrow', was), c = $('.tt-arrow', b); [a.innerHTML, c.innerHTML] = [c.innerHTML, a.innerHTML]; was.closest('th').setAttribute('aria-sort', 'none'); }
    th.setAttribute('aria-sort', down ? 'descending' : 'ascending'); const arrow = $('.tt-arrow', b); if (/[↑↓]/.test(arrow.textContent)) arrow.textContent = down ? '↓' : '↑';
    const val = (r) => { const s = r.children[i].textContent.trim(); if (b.textContent.trim().startsWith('Date')) return +r.dataset.trade; const m = s.match(/^(\d+)m (\d+)s$/); if (m) return m[1] * 60 + +m[2]; const n = parseFloat(s.replace('−', '-').replace(/[+$,R×]/g, '')); return Number.isNaN(n) ? s : n; };
    body.append(...[...body.children].sort((x, y) => { const a = val(x), c = val(y), d = typeof a === 'string' ? a.localeCompare(c) : a - c; return down ? -d : d; }));
  }
  view.addEventListener('change', (e) => {
    const t = e.target, ck = t.closest('.ck');
    if (ck) { const i = $$('.ck', view).indexOf(ck); (S.list ? S.on : ticks)[i] = t.checked; drawTicks(); return label(); }
    if (t.matches('.tbar select')) {
      const i = $$('.tbar select', view).indexOf(t);
      if (S.page === 'trades') { S.f[i] = t.value; S.ids = null; return drawList(); }
      if (t.value && S.filter && S.filter[0] !== i) { t.value = ''; return toast('The sample shows one filter at a time.'); }
      const next = t.value ? [i, t.value] : null; if (next && (S.layout !== 'overview' || S.range !== 'month' || S.unit !== '$')) toast('Filters in the sample show December in dollars.');
      return show(next ? { filter: next, layout: 'overview', range: 'month', unit: '$', nov: false } : { filter: null }, { keep: true });
    }
    if (S.page === 'settings' || t.matches('.switch input')) { if (/checkbox|radio/.test(t.type)) t.checked = !t.checked; off(); if (S.page === 'settings') show({}, { keep: true }); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.matches('.tsearch')) { S.q = e.target.value; S.ids = null; return drawList(); }
    if (!e.target.matches('.kp-in')) return;
    const q = e.target.value.trim().toLowerCase(); $$('.kp-it', over).forEach((r) => { r.hidden = !$('.kp-l', r).textContent.toLowerCase().includes(q); });
    $$('.kp-g', over).forEach((g) => { let any = false; for (let n = g.nextElementSibling; n && !n.matches('.kp-g'); n = n.nextElementSibling) any ||= !n.hidden; g.hidden = !any; }); aim(rowsOf()[0]);
  });
  document.addEventListener('submit', (e) => { e.preventDefault(); off(); close(); });
  for (const ev of ['drop', 'dragover', 'paste']) document.addEventListener(ev, (e) => { if (ev === 'paste' && !e.clipboardData?.types?.includes('Files')) return; e.preventDefault(); if (ev !== 'dragover') off(); });

  // ---------- keys ----------
  let g = 0; const JUMP = { d: 'dashboard', t: 'trades', a: 'accounts', r: 'reviews', c: 'checklist', n: 'news', i: 'import', s: 'settings', v: 'vault' };
  document.addEventListener('keydown', (e) => {
    const typing = e.target.matches('input:not([type=checkbox]),textarea,select'), list = $('.kp', over);
    if (e.altKey && e.code === 'KeyJ') { e.preventDefault(); return post({ type: 'tj-close' }); }
    if (e.key === 'Escape') { e.preventDefault(); return over.firstChild || $('.cmenu') ? close() : post({ type: 'sample-escape' }); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); return list ? close() : popup('search'); }
    if (list && ['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) { e.preventDefault(); const r = rowsOf(), at = r.findIndex((x) => x.classList.contains('on')); return e.key === 'Enter' ? r[at] && run(r[at]) : aim(r[(at + (e.key === 'ArrowDown' ? 1 : -1) + r.length) % r.length]); }
    const m = $('.cmenu'); if (m && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const r = $$('.cm-i', m); return r[(r.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1) + r.length) % r.length].focus(); }
    if (over.firstChild && e.key === 'Tab') { const f = $$('input:not([disabled]),textarea,button:not([hidden])', over), last = f[f.length - 1]; if (e.shiftKey ? document.activeElement === f[0] : document.activeElement === last) { e.preventDefault(); (e.shiftKey ? last : f[0]).focus(); } return; }
    if (e.key === 'Enter' && e.target.matches('[tabindex]:not(button):not(a)')) { e.preventDefault(); return e.target.click(); }
    if (e.target.matches('.hit') && /^Arrow(Left|Right)$/.test(e.key)) { const h = $$('.hit', e.target.closest('svg')), n = h[h.indexOf(e.target) + (e.key === 'ArrowRight' ? 1 : -1)]; if (n) { e.preventDefault(); e.target.tabIndex = -1; n.tabIndex = 0; n.focus(); } return; }
    if (typing || over.firstChild || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (Date.now() - g < 1200 && JUMP[k]) { g = 0; return go(JUMP[k]); } if (k === 'g') { g = Date.now(); return; }
    if (k === '[') rail(); if (k === 'l') { e.preventDefault(); popup('log'); }
    if (S.page === 'trades' && S.trade !== null) { if (k === 'j') openTrade(near(1)); if (k === 'k') openTrade(near(-1)); }
  });

  // ---------- small cards that explain a number or a point on a chart ----------
  const tip = Object.assign(document.createElement('div'), { className: 'info-tip', hidden: true }); tip.setAttribute('role', 'tooltip'); document.body.append(tip);
  function explain(el) {
    if (!el) { tip.hidden = true; return; }
    tip.textContent = el.dataset.info; tip.hidden = false; const r = el.getBoundingClientRect(), w = Math.min(260, innerWidth - 16); tip.style.width = `${w}px`;
    tip.style.left = `${Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2))}px`; tip.style.top = `${r.bottom + 8 + tip.offsetHeight > innerHeight - 8 ? r.top - tip.offsetHeight - 8 : r.bottom + 8}px`;
  }
  let point = null;
  function pointAt(hit) {
    if (hit === point) return; if (point) { const w = point.closest('.chart-w'); if (w) { $('.tooltip', w).hidden = true; $$('.on', $('svg', w)).forEach((x) => x.classList.remove('on')); } } point = hit; if (!hit) return;
    const w = hit.closest('.chart-w'), card = $('.tooltip', w); if (!card) return; $(`.mk[data-i="${hit.dataset.i}"]`, w)?.classList.add('on');
    const text = hit.getAttribute('aria-label'), cut = text.indexOf(': '), title = document.createElement('div'); title.className = 'tip-t'; title.textContent = cut < 0 ? text : text.slice(0, cut);
    card.replaceChildren(title, ...(cut < 0 ? [] : text.slice(cut + 2).split(', ')).map((row) => { const m = row.match(/^(.*?) ([−+$\d].*)$/) || [0, row, ''], d = document.createElement('div'), v = document.createElement('span'); d.className = 'tip-r'; d.innerHTML = '<span class="muted"></span>'; d.firstChild.textContent = m[1]; v.textContent = m[2]; v.className = /^\+\$/.test(m[2]) ? 'win' : /^−/.test(m[2]) ? 'loss' : ''; d.append(v); return d; })); card.hidden = false;
    const box = w.getBoundingClientRect(), r = hit.getBoundingClientRect(), x = r.left + r.width / 2 - box.left; card.style.left = `${Math.max(0, x + 12 + card.offsetWidth <= box.width ? x + 12 : x - 12 - card.offsetWidth)}px`; card.style.top = `${Math.max(-6, r.top - box.top + 12)}px`;
  }
  const over1 = (e) => { const t = e.target.closest ? e.target : null; explain(t?.closest('[data-info]')); pointAt(t?.closest('.hit') || null); };
  document.addEventListener('pointerover', over1, { passive: true }); document.addEventListener('focusin', over1); document.addEventListener('scroll', () => explain(null), true);
  document.documentElement.addEventListener('pointerleave', () => { explain(null); pointAt(null); });

  // ---------- the clock, and a quiet starfield ----------
  const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' }), local = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function tick() {   // the sample's one trading window: weekdays 8:30 to 11:00 in Chicago
    const p = Object.fromEntries(local.formatToParts(new Date()).map((x) => [x.type, x.value])), d = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), m = +p.hour * 60 + +p.minute, work = d > 0 && d < 6, inside = work && m >= 510 && m < 660;
    let left = 660 - m; if (!inside) { let add = work && m < 510 ? 0 : 1; while ([0, 6].includes((d + add) % 7)) add++; left = add * 1440 + 510 - m; }
    const span = left >= 1440 ? `${Math.floor(left / 1440)}d ${Math.floor(left % 1440 / 60)}h` : left >= 60 ? `${Math.floor(left / 60)}h ${String(left % 60).padStart(2, '0')}m` : `${left}m`;
    $('.st-time').textContent = clock.format(new Date()); $('.st-txt').textContent = inside ? `NY open, ${span} left` : `NY open in ${span}`; $('.sess-b').className = `sess-b ${inside ? 'good' : 'idle'}`;
  }
  tick(); setInterval(tick, 15000);
  const sky = $('#bg'), pen = sky.getContext('2d'); let stars = [], sw = 0, sh = 0, last = 0;
  function paint(now) {
    if (!still) requestAnimationFrame(paint); if (document.hidden || now - last < 40) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
    const w = sky.clientWidth, h = sky.clientHeight; if (!w || !h) return;
    if (w !== sw || h !== sh) { const d = Math.min(2, devicePixelRatio || 1); sw = w; sh = h; sky.width = w * d; sky.height = h * d; pen.setTransform(d, 0, 0, d, 0, 0); stars = Array.from({ length: Math.max(50, Math.min(240, w * h / 4500 | 0)) }, () => [Math.random() * w, Math.random() * h, .6 + Math.random() * 1.1, .4 + Math.random() * .6, Math.random() * 6.3, 1.2 + Math.random() * 3, Math.random() < .12]); }
    pen.clearRect(0, 0, w, h); for (const s of stars) { if (!still) { s[1] -= s[5] * dt; if (s[1] < -2) s[1] = h + 2; } pen.globalAlpha = s[3] * (still ? .75 : .6 + .4 * Math.sin(now / 1000 + s[4])); pen.fillStyle = s[6] ? '#ff3b47' : '#f3eeee'; pen.beginPath(); pen.arc(s[0], s[1], s[2], 0, 7); pen.fill(); }
  }
  requestAnimationFrame(paint); if (still) new ResizeObserver(() => { last = -99; paint(performance.now()); }).observe(sky);

  // ---------- the page around it ----------
  const rooms = () => { const c = $('.acards', view); if (c) view.scrollTop += c.getBoundingClientRect().top - view.getBoundingClientRect().top - 14; };   // the room left on each account is the first thing you see
  let hover, wasWide = null; for (const ev of ['pointerdown', 'wheel', 'keydown']) document.addEventListener(ev, () => { touched = true; }, true);
  document.addEventListener('pointerenter', () => { clearTimeout(hover); hover = setTimeout(() => { engaged = true; }, 420); }); document.addEventListener('pointerleave', () => clearTimeout(hover)); document.addEventListener('pointerdown', () => { engaged = true; }, true);
  document.addEventListener('wheel', (e) => { if (parent !== window && !engaged && !large && !e.ctrlKey) { e.preventDefault(); post({ type: 'scroll', dy: e.deltaY * (e.deltaMode === 1 ? 18 : 1) }); } }, { passive: false });
  $('#bar').addEventListener('dblclick', (e) => { if (!e.target.closest('button')) post({ type: 'tj-toggle-large' }); });
  new ResizeObserver(() => { if (!touched && S.page === 'accounts') rooms(); const w = wide(); if (wasWide !== null && w !== wasWide && S.page === 'trades') show(); wasWide = w; }).observe(view);
  addEventListener('message', (e) => {
    if (e.source !== parent || e.origin !== location.origin || !e.data?.sampleHost) return; const { action, index } = e.data, whole = Number.isInteger(index) && index >= 0;
    if (action === 'chooseAccount' && whole && index < 4) { account = index; blind = false; label(); }
    if (action === 'checkStep' && whole && index < 5) { ticks[index] = !!e.data.done; if (S.page === 'checklist' && !S.list) drawTicks(); label(); }
    if (action === 'openView') { const to = { accounts: {}, trades: { trade: 109 }, reviews: { week: WEEKS[1] }, checklist: {} }[e.data.view]; if (to) { engaged = touched = true; rail(false); Promise.resolve(go(e.data.view, to)).then(() => { if (e.data.view === 'accounts') rooms(); }); } }
    if (action === 'engage') { engaged = true; $('#rail button.on')?.focus({ preventScroll: true }); } if (action === 'leave') engaged = false;
    if (action === 'settings') { engaged = true; go('settings'); } if (action === 'log') { engaged = true; popup('log'); }
    if (action === 'resize' && large !== !!e.data.large) { large = !!e.data.large; app.dataset.layout = large ? 'large' : 'panel'; swap(); show({}, { keep: true }); }
  });
  function swap() { const t = large ? 'Back to normal size' : 'Make larger (double-click the title bar)'; const b = $$('#barActions .ibtn')[2]; b.title = t; b.setAttribute('aria-label', t); b.innerHTML = $(large ? '#shrink' : '#grow').innerHTML; }
  label(); rooms(); post({ type: 'ready' }); (window.requestIdleCallback || setTimeout)(() => need('core').catch(() => { delete coming.core; }));
  window.sample = { S, picked, ready: () => need('core') };
})();
