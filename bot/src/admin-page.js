// The page behind /admin. It holds no data: everything comes after signing in. Buyers' names and emails are only ever set as text, never as HTML.
import { FONTS } from './admin-fonts.js';

const CSS = Object.entries(FONTS).map(([w, f]) => `@font-face{font-family:Instrument;font-weight:${w};src:url(data:font/woff2;base64,${f})}`).join('') + String.raw`
:root{--bg:#101316;--panel:#171b1e;--raise:#1f2428;--line:#ffffff1c;--ink:#f3f3f0;--mut:#a9afb3;--cta:#f2ede1;--gold:#b68b38;--track:#2a2f33;--good:#5fb98a;--bad:#ec8177;--warn:#e0b252;color-scheme:dark}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.45 Instrument,Arial,sans-serif;-webkit-font-smoothing:antialiased}
h1,h2,p{margin:0}h1{font-size:30px;font-weight:500;letter-spacing:-.04em;line-height:1.1;overflow-wrap:anywhere}h2{font-size:18px;font-weight:600;letter-spacing:-.02em}
button,input,textarea{font:inherit;color:inherit}button{background:none;border:0;cursor:pointer;padding:0;text-align:left}button:disabled{opacity:.55;cursor:default}a{color:inherit}
:focus-visible{outline:2px solid var(--cta);outline-offset:2px}.mut{color:var(--mut)}.sm{font-size:14px}.num{font-variant-numeric:tabular-nums}.err{color:var(--bad)}
.seg{display:inline-flex;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:3px}.seg button{padding:7px 14px;border-radius:7px;font-size:14px;color:var(--mut)}.seg button[aria-pressed=true]{background:var(--raise);color:var(--ink);font-weight:600}
.btn{display:inline-block;border:1px solid #ffffff33;border-radius:9px;padding:9px 15px;font-size:15px;font-weight:600;white-space:nowrap;text-decoration:none}.btn:hover{background:var(--raise)}.btn.go{background:var(--cta);color:#0b0c0e;border-color:var(--cta)}.btn.go:hover{background:#fff}.link{color:var(--mut);font-size:14px;padding:9px 6px}.link:hover{color:var(--ink)}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:20px}.panel>.mut{margin-top:10px}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px 16px;flex-wrap:wrap;margin-bottom:22px}.top.in{margin-bottom:14px}
.st{display:inline-flex;align-items:center;gap:7px;font-size:14px;white-space:nowrap}.st i{width:8px;height:8px;border-radius:50%;background:var(--mut);flex:none}.st.active i{background:var(--good)}.st.late i{background:var(--bad);border-radius:2px}.st.ending i{background:var(--warn);border-radius:2px;transform:rotate(45deg)}.st.hello i{background:var(--good)}
.stats{display:grid;grid-template-columns:repeat(4,1fr)}.stats div{padding:2px 22px;border-left:1px solid var(--line)}.stats div:first-child{padding-left:0;border:0}.stats b{display:block;font-size:30px;font-weight:600;letter-spacing:-.04em;line-height:1.25}.stats span{font-size:14px;color:var(--mut)}
.cols{position:relative;height:150px;display:flex;align-items:flex-end;gap:2px;margin:18px 0 0 34px;border-bottom:1px solid var(--line)}.cols u{position:absolute;left:0;right:0;bottom:var(--h);height:1px;background:#ffffff12;text-decoration:none}.cols em{position:absolute;right:calc(100% + 8px);top:-9px;font:400 12px/18px Instrument,Arial;color:var(--mut);font-variant-numeric:tabular-nums}
.cols span{flex:1;height:100%;display:flex;align-items:flex-end;justify-content:center;position:relative}.cols span:before{content:"";width:100%;max-width:24px;height:var(--h);background:var(--gold);border-radius:4px 4px 0 0}.cols span:hover:before{background:#d8ad5c}.cols span:hover:after{content:attr(data-t);position:absolute;bottom:calc(var(--h) + 6px);background:#000;border:1px solid var(--line);border-radius:7px;padding:4px 9px;font-size:13px;white-space:nowrap;z-index:3}.cols span:nth-child(-n+6):hover:after{left:0}.cols span:nth-last-child(-n+4):hover:after{left:auto;right:0}.ax{display:flex;justify-content:space-between;margin:6px 0 0 34px;font-size:12px;color:var(--mut)}
.bars{display:grid;gap:12px;margin-top:16px}.bars div{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;font-size:15px;overflow-wrap:anywhere}.bars s{grid-column:1/-1;height:8px;border-radius:4px;background:var(--track);overflow:hidden}.bars s:before{content:"";display:block;height:100%;width:var(--w);background:var(--gold);border-radius:0 4px 4px 0}
table{width:100%;border-collapse:collapse}th{font-size:13px;font-weight:500;color:var(--mut);text-align:left;padding:0 12px 10px 0}td{padding:11px 12px 11px 0;border-top:1px solid var(--line);font-size:15px;overflow-wrap:anywhere}td button{font-weight:600}tr.r{cursor:pointer}tr.r:hover td{background:#ffffff08}
.shell{display:grid;grid-template-columns:190px minmax(0,1fr);min-height:100vh}.side{border-right:1px solid var(--line);padding:24px 14px;display:flex;flex-direction:column}.brand{font-weight:600;font-size:18px;letter-spacing:-.03em;padding:0 10px 20px}.side nav{display:grid;gap:3px}.side nav button{padding:10px 12px;border-radius:9px;color:var(--mut);font-weight:500}.side nav button[aria-current]{background:var(--raise);color:var(--ink)}.side .low{margin-top:auto;display:grid;justify-items:start;padding-left:6px}
main{padding:28px clamp(18px,3vw,44px) 60px;max-width:1280px;width:100%}.gap{display:grid;gap:18px}.two{display:grid;grid-template-columns:1.6fr 1fr;gap:18px}.three{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.four{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.todo{display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:4px 14px;align-items:center;padding:13px 0;border-top:1px solid var(--line)}h2+.todo{border:0;margin-top:6px}.todo:last-child{padding-bottom:0}.todo p{font-size:15px;overflow-wrap:anywhere}.todo .n{font-weight:600}
input,textarea{width:100%;background:var(--panel);border:1px solid #ffffff2e;border-radius:9px;padding:10px 12px}label{display:block;font-size:14px;color:var(--mut)}label input,label textarea{color:var(--ink);font-size:16px;margin-top:6px}textarea{min-height:92px;resize:vertical;display:block}.look{max-width:360px;margin-bottom:18px}
.gate{max-width:380px;margin:0 auto;padding:18vh 20px 40px}.gate h1{margin-bottom:22px}.gate .btn{margin-top:16px}.gate p{margin-top:16px;min-height:24px}
dialog{margin:0 0 0 auto;height:100vh;height:100dvh;max-height:none;width:min(520px,100vw);max-width:none;background:var(--bg);color:var(--ink);border:0;border-left:1px solid var(--line);padding:18px clamp(18px,3vw,32px) 50px;overflow:auto}dialog::backdrop{background:#000a}dialog h2{margin:28px 0 10px}dialog form{display:grid;gap:14px;margin-top:22px}dialog form .btn{justify-self:start}.x{float:right;margin-left:14px}
.has{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-top:10px;display:grid;grid-template-columns:1fr auto;gap:2px 12px;background:var(--panel)}.has>:nth-child(even){justify-self:end}.has b{font-weight:600}.has .btn{margin-top:8px;justify-self:start}.acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.half{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px;align-items:end}
.time{list-style:none;margin:14px 0 0;padding:0}.time li{display:grid;grid-template-columns:62px minmax(0,1fr) auto;gap:10px;padding:9px 0;border-top:1px solid var(--line);font-size:15px;white-space:pre-wrap;overflow-wrap:anywhere}.time .link{padding:0}
details{margin-top:14px;font-size:14px;color:var(--mut)}summary{cursor:pointer}details table{margin-top:10px}details td,details th{padding:4px 12px 4px 0;font-size:13px}.toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:var(--cta);color:#0b0c0e;padding:11px 18px;border-radius:10px;font-weight:600;font-size:15px;z-index:99;max-width:calc(100vw - 32px)}
@media(max-width:1000px){.two,.three{grid-template-columns:1fr}}
@media(max-width:700px){.shell{display:block}.side{border:0;padding:12px 12px 0;display:grid;grid-template-columns:1fr auto;align-items:center}.side .brand{padding:0 10px 8px}.side nav{display:flex;overflow:auto;grid-column:1/-1;grid-row:2}.side nav button{white-space:nowrap}.side .low{display:flex;margin:0;padding:0 0 8px}.stats{grid-template-columns:1fr 1fr;gap:18px 0}.stats div:nth-child(3){padding-left:0;border:0}.four{grid-template-columns:1fr}.hide{display:none}.todo{grid-template-columns:auto auto 1fr}.todo p{grid-column:2/-1}.todo .btn{grid-column:2;justify-self:start}.btn,.seg button,.side nav button{min-height:44px;display:inline-flex;align-items:center}}
`;

const JS = String.raw`
(function () {
  'use strict';
  var app = document.getElementById('app'), dlg = document.querySelector('dialog'), page = 'home', days = 30, D = null, V = {}, find = '', shown = null;
  var SAY = { active: 'Active', late: 'Card failed', ending: 'Leaving', ended: 'Ended', returned: 'Money returned' };

  // Makes an element. Text is always text.
  function h(tag, props) {
    var e = document.createElement(tag), kids = [].slice.call(arguments, 2); props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k]; if (v === undefined || v === null || v === false) return;
      if (k === 'on') Object.keys(v).forEach(function (n) { e.addEventListener(n, v[n]); });
      else if (k === 'vars') Object.keys(v).forEach(function (n) { e.style.setProperty(n, v[n]); });
      else if (k === 'value') e.value = v; else e.setAttribute(k, v === true ? '' : v);
    });
    kids.flat().forEach(function (c) { if (c !== null && c !== undefined && c !== false) e.append(c); });
    return e;
  }
  function btn(text, cls, act) { return h('button', { type: 'button', 'class': cls, on: { click: act } }, text); }
  function toast(t) { var old = document.querySelector('.toast'); if (old) old.remove(); var d = h('div', { 'class': 'toast', role: 'status' }, t); (dlg.open ? dlg : document.body).append(d); setTimeout(function () { d.remove(); }, 3500); }
  function count(n, one, more) { return n.toLocaleString() + ' ' + (n === 1 ? one : more); }
  function when(ms, year) { var d = new Date(ms), o = { month: 'short', day: 'numeric' }; if (year || d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleDateString('en-US', o); }
  function utc(day) { return new Date(day + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }); }
  function plain(day) { return new Date(day + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function ago(ms) { var a = new Date(ms), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); var n = Math.round((b - a) / 864e5); return n < 1 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago'; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dollars(cents) { return '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }); }

  function ask(what, body) {
    return fetch('/admin/' + what, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) })
      .catch(function () { throw new Error('Couldn’t reach the server. Check your internet and try again.'); })
      .then(function (r) { return r.json().catch(function () { return { error: 'The server didn’t answer properly. Try again in a minute.' }; }).then(function (d) { if (r.status === 401 && what !== 'in') gate(); if (d.error) throw new Error(d.error); return d; }); });
  }
  function busy(b, work) { b.disabled = true; return work().catch(function (e) { toast(e.message); }).finally(function () { b.disabled = false; }); }

  // ---- Signing in ----
  function gate() {
    D = null; V = {}; find = ''; if (dlg.open) dlg.close(); dlg.replaceChildren(); dlg.removeAttribute('aria-label');
    var pw = h('input', { type: 'password', autocomplete: 'current-password', required: true }), say = h('p', { role: 'alert', 'class': 'err' }), go = h('button', { 'class': 'btn go' }, 'Sign in');
    app.replaceChildren(h('form', { 'class': 'gate', on: { submit: function (e) {
      e.preventDefault(); go.disabled = true; say.textContent = '';
      ask('in', { password: pw.value }).then(load, function (x) { say.textContent = x.message; go.disabled = false; pw.select(); });
    } } }, h('h1', null, 'The Void'), h('input', { type: 'text', autocomplete: 'username', value: 'owner', hidden: true }), h('label', null, 'Your password', pw), go, say));
    pw.focus();
  }
  function load() {
    app.replaceChildren(h('div', { 'class': 'gate mut' }, 'Loading your people...'));
    return refresh().catch(function (e) { if (!document.querySelector('.gate form, form.gate')) app.replaceChildren(h('div', { 'class': 'gate' }, h('h1', null, 'That didn’t load'), h('p', { 'class': 'mut' }, e.message), btn('Try again', 'btn', load))); });
  }
  function refresh() { return ask('data').then(function (d) { D = d; draw(); }); }
  function getVisits() {
    var n = days; if (V[n]) return; V[n] = { wait: true };
    ask('visits', { days: n }).then(function (v) { V[n] = v; }, function (e) { V[n] = { error: e.message }; }).then(function () { if (D && page !== 'people' && page !== 'partners') draw(); });
  }

  // ---- Pieces ----
  function person(id) { return D.people.find(function (p) { return p.id === id; }); }
  function called(p) { return p.name || p.email || p.id; }
  function st(x) { return h('span', { 'class': 'st ' + (x ? x.state : '') }, h('i'), x ? SAY[x.state] || x.state : 'No plan'); }
  function next(x) { return !x || !x.paid ? '' : x.state === 'active' ? 'Renews ' + when(x.paid) : x.state === 'ending' || x.state === 'late' ? 'Access ends ' + when(x.stops) : ''; }
  function seg() { return h('div', { 'class': 'seg', role: 'group', 'aria-label': 'Time range' }, [7, 30].map(function (d) { return h('button', { type: 'button', 'aria-pressed': String(d === days), on: { click: function () { days = d; draw(); } } }, 'Last ' + d + ' days'); })); }
  function cols(v) {
    var top = Math.max.apply(null, v.days.map(function (d) { return d[1]; }).concat(4)), mag = Math.pow(10, Math.floor(Math.log10(top / 2))), step = [1, 2, 5, 10].map(function (k) { return k * mag; }).find(function (s) { return s * 2 >= top; }) || mag * 10, max = step * 2;
    return [h('div', { 'class': 'cols', role: 'img', 'aria-label': 'Visits a day, ' + v.visits + ' in total' }, [step, max].map(function (n) { return h('u', { vars: { '--h': n / max * 100 + '%' } }, h('em', null, n.toLocaleString())); }), v.days.map(function (d) { return h('span', { 'data-t': utc(d[0]) + ': ' + count(d[1], 'visit', 'visits'), vars: { '--h': d[1] / max * 100 + '%' } }); })),
      h('div', { 'class': 'ax' }, h('span', null, utc(v.days[0][0])), h('span', null, utc(v.days[v.days.length - 1][0])))];
  }
  function bars(rows) { var m = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat(1)); return rows.length ? h('div', { 'class': 'bars' }, rows.map(function (r) { return h('div', null, h('span', null, r[0]), h('span', { 'class': 'num' }, r[1].toLocaleString()), h('s', { vars: { '--w': r[1] / m * 100 + '%' } })); })) : h('p', { 'class': 'mut' }, 'Nothing yet.'); }
  function plans() { var from = V[days] && V[days].first ? V[days].first : new Date().setHours(0, 0, 0, 0) - (days - 1) * 864e5; return D.people.reduce(function (n, p) { return n + p.has.filter(function (x) { return (x.what === 'Monthly' || x.what === 'Yearly') && x.since >= from; }).length; }, 0); }
  function total(v, one, more) { return (v.days.length > 7 && v.visits ? 'About ' : '') + count(v.visits, one, more); }      // Cloudflare keeps every visit for 7 days, then about 1 in 10
  function journey(v) { var pr = v.pages.find(function (p) { return p[0] === 'Pricing'; }); return bars([['Visits', v.visits], ['Times Pricing was opened', pr ? pr[1] : 0], ['Plans bought', plans()]]); }
  function noVisits(v) { return v.wait ? h('p', { 'class': 'mut' }, 'Asking Cloudflare...') : v.off ? h('p', { 'class': 'mut' }, 'Website visits aren’t connected yet. They show up here once Cloudflare’s read-only token is added.') : [h('p', { 'class': 'mut' }, v.error), h('p', null, btn('Try again', 'btn', function () { delete V[days]; draw(); }))]; }
  function table(list) {
    return h('table', null, h('thead', null, h('tr', null, h('th', null, 'Name'), h('th', null, 'Plan'), h('th', null, 'Status'), h('th', { 'class': 'hide' }, 'Found you on'), h('th', { 'class': 'hide' }, 'What’s next'))),
      h('tbody', null, list.map(function (p) { var x = p.has[0]; return h('tr', { 'class': 'r', on: { click: function () { open(p.id); } } }, h('td', null, h('button', { type: 'button' }, called(p))), h('td', null, x ? x.what : ''), h('td', null, st(x)), h('td', { 'class': 'hide' }, p.from), h('td', { 'class': 'hide num' }, next(x))); })));
  }
  var WHY = {
    late: ['Email them', 'Your card for The Void', function (n) { return 'Card failed. Access ends ' + when(n.at) + '.'; }],
    ending: ['Ask why', 'Leaving The Void?', function (n) { return 'Turned off renewal. Access ends ' + when(n.at) + '.'; }],
    hello: ['Say hi', 'How is The Void working for you?', function (n) { return 'Bought ' + ago(n.at) + ' and you haven’t talked yet.'; }]
  };
  function mail(p, text, subject, cls) { return p.email ? h('a', { 'class': cls || 'btn', href: 'mailto:' + encodeURIComponent(p.email).replace('%40', '@') + (subject ? '?subject=' + encodeURIComponent(subject) : '') }, text) : null; }
  function todo(n) {
    var p = person(n.id), w = WHY[n.why];
    return h('div', { 'class': 'todo' }, h('span', { 'class': 'st ' + n.why }, h('i')), h('p', null, h('button', { type: 'button', 'class': 'n', on: { click: function () { open(p.id); } } }, called(p)), h('br'), h('span', { 'class': 'mut' }, w[2](n))),
      mail(p, w[0], w[1]) || h('span'), h('button', { type: 'button', 'class': 'link', 'aria-label': 'Done with ' + called(p), on: { click: function (e) { busy(e.currentTarget, function () { return ask('save', { id: p.id, done: n.mark }).then(function () { D.needs = D.needs.filter(function (x) { return x !== n; }); draw(); }); }); } } }, 'Done'));
  }

  // ---- Pages ----
  function home() {
    var v = V[days] || { wait: true }, ok = v.days;
    return [h('div', { 'class': 'top' }, h('h1', null, new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })), seg()), h('div', { 'class': 'gap' },
      h('section', { 'class': 'panel' }, h('h2', null, 'Needs you'), D.needs.length + due().length ? D.needs.map(todo).concat(due().map(pay)) : h('p', { 'class': 'mut' }, 'Nobody right now. Failed cards, people leaving, new buyers and affiliates to pay show up here.')),
      h('section', { 'class': 'panel stats' }, [[dollars(D.money.month), 'a month, yearly plans spread out'], [D.money.on, D.money.on === 1 ? 'plan running' : 'plans running'], [plans(), 'new in ' + days + ' days'], [D.money.leaving, 'leaving']].map(function (s) { return h('div', null, h('b', null, String(s[0])), h('span', null, s[1])); })),
      h('div', { 'class': 'two' }, h('section', { 'class': 'panel' }, h('h2', null, ok ? total(v, 'website visit', 'website visits') : 'Website visits'), ok ? cols(v) : noVisits(v)), h('section', { 'class': 'panel' }, h('h2', null, 'From visit to buyer'), ok ? journey(v) : h('p', { 'class': 'mut' }, 'Needs the website visits.'))),
      h('section', { 'class': 'panel' }, h('div', { 'class': 'top in' }, h('h2', null, 'Newest people'), btn('See everyone', 'btn', function () { go('people'); })), D.people.length ? table(D.people.slice(0, 5)) : h('p', { 'class': 'mut' }, 'Your first buyer shows up here.')))];
  }
  function people() {
    var box = h('section', { 'class': 'panel' });
    function fill() { var q = find.trim().toLowerCase(), l = D.people.filter(function (p) { return (p.name + ' ' + p.id + ' ' + p.email + ' ' + p.from + ' ' + p.has.map(function (x) { return x.what + ' ' + SAY[x.state]; }).join(' ')).toLowerCase().includes(q); }); box.replaceChildren(l.length ? table(l) : h('p', { 'class': 'mut' }, D.people.length ? 'Nobody matches that. Try part of a name or email.' : 'Nobody yet. Buyers show up by themselves. You can also add someone you’ve talked to.')); }
    fill();
    return [h('div', { 'class': 'top' }, h('h1', null, 'People'), h('div', { 'class': 'acts' }, btn('Add someone', 'btn', adding), btn('Make a free key', 'btn go', giving))), h('label', { 'class': 'look' }, 'Find someone', h('input', { type: 'search', autocomplete: 'off', value: find, on: { input: function (e) { find = e.target.value; fill(); } } })), box];
  }
  function site() {
    var v = V[days] || { wait: true };
    return [h('div', { 'class': 'top' }, h('h1', null, 'Website'), seg()), v.days ? h('div', { 'class': 'gap' },
      h('section', { 'class': 'panel' }, h('h2', null, total(v, 'visit', 'visits')), cols(v), h('details', null, h('summary', null, 'Show as a table'), h('table', null, h('thead', null, h('tr', null, h('th', null, 'Day'), h('th', null, 'Visits'))), h('tbody', null, v.days.map(function (d) { return h('tr', null, h('td', null, utc(d[0])), h('td', { 'class': 'num' }, String(d[1]))); }))))),
      h('div', { 'class': 'three' }, [['Where they came from', bars(v.sources)], ['Pages opened', bars(v.pages)], ['From visit to buyer', journey(v)]].map(function (s) { return h('section', { 'class': 'panel' }, h('h2', null, s[0]), s[1]); })),
      h('div', { 'class': 'four' }, [['Countries', bars(v.countries)], ['Devices', bars(v.devices)]].map(function (s) { return h('section', { 'class': 'panel' }, h('h2', null, s[0]), s[1]); })),
      h('p', { 'class': 'mut sm' }, (v.days.length > 7 ? 'These are rough: after 7 days Cloudflare only keeps about 1 in 10 visits, so small numbers can show as 0. Last 7 days is exact. ' : '') + 'From Cloudflare, without bots. Your own visits count too. It counts visits without following anyone, so it can’t say which visitor became which buyer. Its days start at midnight UTC.')) : h('section', { 'class': 'panel' }, h('h2', null, 'Visits'), noVisits(v))];
  }
  function go(p) { page = p; draw(); scrollTo(0, 0); if (p === 'partners') recount(0); }
  function draw() {
    if (!D) return; if (page !== 'people' && page !== 'partners') getVisits();
    app.replaceChildren(h('div', { 'class': 'shell' }, h('div', { 'class': 'side' }, h('div', { 'class': 'brand' }, 'The Void'), h('nav', { 'aria-label': 'Admin' }, [['home', 'Today'], ['people', 'People'], ['partners', 'Affiliates'], ['site', 'Website']].map(function (n) { return h('button', { type: 'button', 'aria-current': page === n[0] ? 'page' : null, on: { click: function () { go(n[0]); } } }, n[1]); })),
      h('div', { 'class': 'low' }, btn('Check Stripe', 'link', stripe), btn('Sign out', 'link', function (e) { busy(e.currentTarget, function () { return ask('out').then(gate); }); }))), h('main', null, { home: home, people: people, partners: partners, site: site }[page]())));
  }

  // ---- The side panel ----
  function show(title) { shown = null; dlg.setAttribute('aria-label', title); dlg.replaceChildren.apply(dlg, [btn('Close', 'btn x', function () { dlg.close(); }), h('h1', null, title)].concat([].slice.call(arguments, 1).flat().filter(Boolean), dlg.querySelector('.toast') || [])); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
  dlg.addEventListener('click', function (e) { if (e.target === dlg) { var r = dlg.getBoundingClientRect(); if (e.clientX < r.left) dlg.close(); } });
  dlg.addEventListener('close', function () { if (dlg.open) return; shown = null; dlg.replaceChildren(); if (D) draw(); });

  function copy(key, b, said) { return navigator.clipboard.writeText(key).then(function () { b.textContent = 'Copied'; toast(said || 'Key copied. Send it to them privately.'); }, function () { toast('Your browser blocked copying. Press it once more.'); }); }
  function keys(p, b) {
    return busy(b, function () { return ask('key', { id: p.id }).then(function (d) {
      var good = d.found.filter(function (x) { return x.key; });
      if (!good.length) { toast('They have no working key.'); return; }
      if (good.length === 1) return copy(good[0].key, b);
      b.replaceWith.apply(b, good.map(function (x) { return btn('Copy ' + x.what.toLowerCase() + ' key', 'btn go', function (e) { copy(x.key, e.currentTarget); }); }));
    }); });
  }
  // Shows the change right away. Cloudflare's storage can take a minute to give it back.
  function mine(id) { var p = person(id); if (!p) { p = { id: id, name: '', email: id.includes('@') ? id : '', from: '', talked: '', notes: [], has: [] }; D.people.unshift(p); } return p; }
  function keep(id, change, said) {
    return ask('save', Object.assign({ id: id }, change)).then(function (d) {
      var p = mine(id);
      if (d.facts) { ['name', 'from', 'talked'].forEach(function (k) { p[k] = d.facts[k]; }); if (!id.includes('@')) p.email = d.facts.email; if (p.talked) D.needs = D.needs.filter(function (n) { return n.id !== id || n.why !== 'hello'; }); }
      if (d.note) p.notes.unshift(d.note);
      if (change.drop) p.notes = p.notes.filter(function (n) { return n.id !== change.drop; });
      toast(said);
    });
  }
  function open(id) {
    var p = person(id); if (!p) { dlg.close(); return; }
    var name = h('input', { value: p.name, maxlength: 100, autocomplete: 'off' }), from = h('input', { value: p.from, maxlength: 100, autocomplete: 'off', list: 'froms' }), email = h('input', { type: 'email', value: p.email, maxlength: 200, autocomplete: 'off' }), talked = h('input', { type: 'date', value: p.talked, max: today() }), note = h('textarea', { maxlength: 2000 }), own = !p.id.includes('@');
    function again(change, said) { return function (e) { e.preventDefault(); var b = e.submitter || e.currentTarget, sent = change(), draft = 'note' in sent ? '' : note.value; busy(b, function () { return keep(id, sent, said).then(function () { if (shown !== id) return; var at = dlg.scrollTop; open(id); dlg.querySelector('textarea').value = draft; dlg.scrollTop = at; }); }); }; }
    var facts = { name: name, from: from, talked: talked }; if (own) facts.email = email;
    show(called(p),
      p.email && called(p) !== p.email ? h('p', { 'class': 'mut' }, p.email) : null,
      p.has.map(function (x) { return h('div', { 'class': 'has' }, h('b', null, x.what), st(x), h('span', { 'class': 'mut sm' }, (x.what === 'Free key' ? 'Given ' : 'Bought ') + when(x.since, true) + (x.ref ? ', sent by ' + x.ref : '')), h('span', { 'class': 'mut sm' }, next(x)), x.stripe ? h('a', { 'class': 'btn', href: 'https://dashboard.stripe.com/' + x.stripe, target: '_blank', rel: 'noopener noreferrer' }, 'Open in Stripe') : null); }),
      h('div', { 'class': 'acts' }, p.has.length ? btn('Copy their key', 'btn go', function (e) { keys(p, e.currentTarget); }) : null, mail(p, 'Email')),
      h('form', { on: { submit: again(function () { return { note: note.value }; }, 'Note added.') } }, h('h2', null, 'Notes'), h('label', null, 'What did they ask for?', note), h('button', { 'class': 'btn' }, 'Add note')),
      p.notes.length ? h('ul', { 'class': 'time' }, p.notes.map(function (n) { return h('li', null, h('span', { 'class': 'mut num' }, when(n.ts)), h('span', null, n.text), btn('Remove', 'link', function (e) { var b = e.currentTarget; if (b.textContent !== 'Sure?') { b.textContent = 'Sure?'; return; } again(function () { return { drop: n.id }; }, 'Note removed.')(e); })); })) : null,
      h('form', { on: { submit: again(function () { var o = {}; Object.keys(facts).forEach(function (k) { o[k] = facts[k].value; }); return { facts: o }; }, 'Saved.') } }, h('h2', null, 'About them'), h('label', null, 'Name', name), own ? h('label', null, 'Email', email) : null, h('label', null, 'Found you on', from), h('datalist', { id: 'froms' }, ['TikTok', 'YouTube', 'Google', 'Reddit', 'Discord', 'Friend'].map(function (x) { return h('option', { value: x }); })), h('label', null, 'Last talked', talked), h('button', { 'class': 'btn' }, 'Save')));
    shown = id;
  }
  function adding() {
    var who = h('input', { required: true, minlength: 2, maxlength: 100, autocomplete: 'off' }), from = h('input', { maxlength: 100, autocomplete: 'off' });
    show('Add someone', h('form', { on: { submit: function (e) { e.preventDefault(); busy(e.submitter, function () { var typed = who.value.trim(), id = typed.toLowerCase().replace(/\s+/g, ' '), old = person(id), facts = { from: from.value }; if (old) { open(old.id); toast('They’re already here.'); return Promise.resolve(); } if (!typed.includes('@') || !from.value.trim()) facts.name = typed; return keep(id, { facts: facts }, 'Added.').then(function () { open(id); }); }); } } },
      h('label', null, 'Email, or a name if you don’t have one', who), h('label', null, 'How they found you', from), h('button', { 'class': 'btn go' }, 'Add')));
    who.focus();
  }
  function giving() {
    var who = h('input', { required: true, minlength: 2, maxlength: 100, autocomplete: 'off' });
    show('Make a free key', h('p', { 'class': 'mut' }, 'It never runs out and can’t easily be taken back.'), h('form', { on: { submit: function (e) { e.preventDefault(); busy(e.submitter, function () { return ask('gift', { who: who.value }).then(function (d) {
      var x = d.found[0], p = mine(who.value.trim().toLowerCase().replace(/\s+/g, ' ')); if (!p.has.some(function (y) { return y.what === 'Free key'; })) p.has.push({ what: 'Free key', state: 'active', since: Date.now(), stripe: null }); show('Free key for ' + who.value.trim(), h('p', { 'class': 'mut' }, x.state === 'new' ? 'Made just now.' : 'You made this one before, so it’s the same key.'), h('div', { 'class': 'acts' }, btn('Copy the key', 'btn go', function (ev) { copy(x.key, ev.currentTarget); })));
    }); }); } } }, h('label', null, 'Who it’s for: an email or a name', who), h('button', { 'class': 'btn go' }, 'Make the key')));
    who.focus();
  }
  // ---- Affiliates ----
  function due() { return D.partners.filter(function (a) { return a.owed > 0; }); }
  function pay(a) { return h('div', { 'class': 'todo' }, h('span', { 'class': 'st hello' }, h('i')), h('p', null, h('button', { type: 'button', 'class': 'n', on: { click: function () { partner(a.code); } } }, a.name), h('br'), h('span', { 'class': 'mut' }, dollars(a.owed) + ' is ready to pay out.')), btn('See it', 'btn', function () { partner(a.code); }), h('span')); }
  // Stripe is asked about a few sales at a time, so a long list takes a few rounds.
  var counting = false, trouble = false, recent = [];
  // Cloudflare's storage can take a minute to give a change back. Until then what you just did is put on top, so a payout you wrote down never looks unpaid.
  function did(fix) { recent.push({ at: Date.now(), fix: fix }); fix(D.partners); }
  function latest(list) { recent = recent.filter(function (r) { return Date.now() - r.at < 180e3; }); recent.forEach(function (r) { r.fix(list); }); return list; }
  function at(list, code, then) { var a = list.find(function (x) { return x.code === code; }); if (a) then(a); }
  function recount(turn, from) {
    if (counting && !turn) return; counting = true; trouble = false; if (!turn && page === 'partners') draw();
    ask('partners', { from: from || 0 }).then(function (d) { if (!D) { counting = false; return; } D.partners = latest(d.partners); trouble = d.failed; if (d.next && turn < 60) return recount(turn + 1, d.next); counting = false; if (page === 'partners' && !dlg.open) draw(); }, function (e) { counting = false; trouble = true; if (D && page === 'partners' && !dlg.open) { draw(); toast(e.message); } });
  }
  function partners() {
    var l = D.partners;
    return [h('div', { 'class': 'top' }, h('h1', null, 'Affiliates'), btn('Add an affiliate', 'btn go', invite)), h('div', { 'class': 'gap' },
      h('p', { 'class': 'mut' }, counting ? 'Checking payments and refunds at Stripe...' : trouble ? 'Stripe didn’t answer, so these numbers may be behind. Check again before you pay anyone.' : 'Checked against Stripe just now. Money counts 30 days after each payment, and refunds are already taken off.'),
      l.length ? h('section', { 'class': 'panel stats' }, [[dollars(l.reduce(function (n, a) { return n + Math.max(0, a.owed); }, 0)), 'ready to pay out'], [dollars(l.reduce(function (n, a) { return n + a.waiting; }, 0)), 'waiting 30 days'], [dollars(l.reduce(function (n, a) { return n + a.paid; }, 0)), 'paid so far'], [l.reduce(function (n, a) { return n + a.customers; }, 0), 'customers sent']].map(function (s) { return h('div', null, h('b', null, String(s[0])), h('span', null, s[1])); })) : null,
      h('section', { 'class': 'panel' }, l.length ? h('table', null, h('thead', null, h('tr', null, h('th', null, 'Name'), h('th', { 'class': 'hide' }, 'Code'), h('th', { 'class': 'hide' }, 'Link opened, 7 days'), h('th', null, 'Customers'), h('th', null, 'Ready to pay'), h('th', { 'class': 'hide' }, 'Waiting'), h('th', { 'class': 'hide' }, 'Paid'))),
        h('tbody', null, l.map(function (a) { return h('tr', { 'class': 'r', on: { click: function () { partner(a.code); } } }, h('td', null, h('button', { type: 'button' }, a.name), a.off ? h('span', { 'class': 'mut' }, ' (stopped)') : null), h('td', { 'class': 'hide' }, a.code), h('td', { 'class': 'hide num' }, a.clicks === null ? '' : String(a.clicks)), h('td', { 'class': 'num' }, String(a.customers)), h('td', { 'class': 'num' }, dollars(a.owed)), h('td', { 'class': 'hide num' }, dollars(a.waiting)), h('td', { 'class': 'hide num' }, dollars(a.paid))); }))) : h('p', { 'class': 'mut' }, 'No affiliates yet. Add someone and you get a message to send them, with their link and sign-in.')))];
  }
  function welcome(a, password, title) {
    var home = a.link.split('/go/')[0], text = 'Hi ' + a.name.split(' ')[0] + ', here is your affiliate link for The Void:\n' + a.link + '\n\nSee your sales and payouts here:\n' + home + '/signin/#affiliates\nCode: ' + a.code + '\nPassword: ' + password + '\n\nYou earn ' + a.rate + '% of what each new customer pays in their first 12 months. When you post, please say “I earn a commission if you buy through my link”, and don’t promise profits. The full terms: ' + home + '/affiliate-terms/';
    show(title, h('p', { 'class': 'mut' }, 'The password is in the message and is only shown this once. If it gets lost, make a new one.'), h('div', { 'class': 'acts' }, btn('Copy the message for them', 'btn go', function (e) { copy(text, e.currentTarget, 'Message copied. Send it to them privately.'); }), mail(a, 'Email them', 'Your affiliate link for The Void')));
  }
  function invite() {
    var name = h('input', { required: true, maxlength: 100, autocomplete: 'off' }), email = h('input', { type: 'email', required: true, maxlength: 200, autocomplete: 'off' }), code = h('input', { required: true, minlength: 3, maxlength: 20, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' });
    show('Add an affiliate', h('form', { on: { submit: function (e) { e.preventDefault(); busy(e.submitter, function () { return ask('partner', { do: 'add', name: name.value, email: email.value, code: code.value }).then(function (d) { did(function (l) { if (!l.some(function (x) { return x.code === d.partner.code; })) l.unshift(d.partner); }); welcome(d.partner, d.password, d.partner.name + ' is in'); }); }); } } },
      h('label', null, 'Name', name), h('label', null, 'Email', email), h('label', null, 'Code, the end of their link (letters, numbers, dashes)', code), h('p', { 'class': 'mut sm' }, 'They earn 30% of what each new customer pays in their first 12 months.'), h('button', { 'class': 'btn go' }, 'Add')));
    name.focus();
  }
  var LINE = { new: 'Not counted yet', waiting: 'Waiting', ready: 'Cleared', returned: 'Money went back', check: 'Check this one in Stripe' };
  function partner(code) {
    var a = D.partners.find(function (x) { return x.code === code; }); if (!a) return;
    var amount = h('input', { inputmode: 'decimal', autocomplete: 'off', value: a.owed > 0 ? (a.owed / 100).toFixed(2) : '' });
    function act(b, body, then) { busy(b, function () { return ask('partner', Object.assign({ code: code }, body)).then(then); }); }
    function sure(text, work) { return btn(text, 'link', function (e) { var b = e.currentTarget; if (b.textContent !== 'Sure?') { b.textContent = 'Sure?'; return; } work(b); }); }
    show(a.name, h('p', { 'class': 'mut' }, a.link.replace('https://', '') + (a.off ? ' (stopped)' : '')),
      h('div', { 'class': 'acts' }, btn('Copy their link', 'btn', function (e) { copy(a.link, e.currentTarget, 'Link copied.'); }), mail(a, 'Email')),
      h('div', { 'class': 'has' }, [['Ready to pay', dollars(a.owed)], ['Waiting 30 days', dollars(a.waiting)], ['Paid so far', dollars(a.paid)], ['Customers', a.customers + ', ' + a.running + ' still on a plan'], ['Link opened, last 7 days', a.clicks === null ? 'Not known' : String(a.clicks)]].flatMap(function (r) { return [h('span', { 'class': 'mut' }, r[0]), h('b', { 'class': 'num' }, r[1])]; })),
      a.owed < 0 ? h('p', { 'class': 'mut' }, 'Someone got their money back after you paid this affiliate. It comes off the next payout by itself.') : null,
      h('form', { on: { submit: function (e) { e.preventDefault(); var v = amount.value.trim().replace(/^\$/, ''), cents = /^\d+(\.\d{1,2})?$/.test(v) ? Math.round(Number(v) * 100) : 0; act(e.submitter, { do: 'paid', cents: cents }, function (d) { did(function (l) { at(l, code, function (x) { if (x.payouts.some(function (y) { return y.id === d.payout.id; })) return; x.payouts.unshift(d.payout); x.paid += cents; x.owed -= cents; }); }); partner(code); toast('Payout written down.'); }); } } }, h('h2', null, 'Write down a payout'), h('p', { 'class': 'mut' }, 'Send the money yourself first. This only keeps track of it.' + (a.payouts.length ? '' : ' Before the first one, get their tax form: a W-9 in the US, a W-8BEN outside it.')), h('label', null, 'Dollars you sent', amount), h('button', { 'class': 'btn' }, 'Write it down')),
      a.payouts.length ? h('ul', { 'class': 'time' }, a.payouts.map(function (p) { return h('li', null, h('span', { 'class': 'mut num' }, when(p.ts)), h('span', null, dollars(p.cents)), sure('Remove', function (b) { act(b, { do: 'unpaid', id: p.id }, function () { did(function (l) { at(l, code, function (x) { if (!x.payouts.some(function (y) { return y.id === p.id; })) return; x.payouts = x.payouts.filter(function (y) { return y.id !== p.id; }); x.paid -= p.cents; x.owed += p.cents; }); }); partner(code); toast('Removed.'); }); })); })) : null,
      h('h2', null, 'Sales'), a.lines.length ? h('ul', { 'class': 'time' }, a.lines.slice(0, 100).map(function (l) { return h('li', null, h('span', { 'class': 'mut num' }, when(l.at)), h('span', null, person(l.who) ? h('button', { type: 'button', on: { click: function () { open(l.who); } } }, l.who) : l.who, h('br'), h('span', { 'class': 'mut sm' }, (l.plan ? l.plan + '. ' : '') + (l.state === 'waiting' ? 'Clears ' + when(l.ready) : LINE[l.state]))), h('span', { 'class': 'num' }, l.cut === null ? '' : dollars(l.cut))); })) : h('p', { 'class': 'mut' }, 'Nobody has bought through their link yet.'),
      h('h2', null, 'Their account'), h('div', { 'class': 'acts' }, sure('Make a new password', function (b) { act(b, { do: 'password' }, function (d) { welcome(a, d.password, 'New password for ' + a.name); }); }), sure(a.off ? 'Start their link again' : 'Stop their link', function (b) { act(b, { do: a.off ? 'on' : 'off' }, function () { var off = !a.off; did(function (l) { at(l, code, function (x) { x.off = off; }); }); partner(code); toast(off ? 'Stopped. New customers don’t count. Old ones still do.' : 'Their link counts again.'); }); })));
  }
  function stripe(e) { var b = e.currentTarget; busy(b, function () { return ask('check').then(function (d) { show(d.ok ? 'Stripe works' : 'Something is not right', h('ul', { 'class': 'time' }, d.lines.map(function (l) { return h('li', null, h('span'), h('span', null, l)); }))); }); }); }
  load();
})();
`;

export const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>The Void: admin</title><style nonce="NONCE">${CSS}</style></head><body><div id="app"></div><dialog></dialog><noscript>This page needs JavaScript.</noscript><script nonce="NONCE">${JS}</script></body></html>`;
