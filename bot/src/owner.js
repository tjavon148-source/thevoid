// The owner's private page: find a buyer's key, or make a free one. Replaces the Discord commands /purchase and /key.
// Needs the secret OWNER_PASSWORD (24 characters or more, made by a password manager). Without it this page does not exist.
import { signKey } from './license.js';
import { newUid, codeForSession } from './purchase.js';
import { monthlyForSession, planName, checkStripe } from './monthly.js';

const getJson = async (kv, k) => { const v = await kv.get(k); return v ? JSON.parse(v) : null; };
const clean = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Compares fingerprints, so neither the length nor the first wrong letter shows in the timing. */
async function allowed(request, secret) {
  const given = /^Bearer (.+)$/.exec(request.headers.get('authorization') || '')?.[1]; if (!given) return false;
  const print = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([print(given), print(encodeURIComponent(secret))]); let d = 0; for (let i = 0; i < 32; i++) d |= a[i] ^ b[i];
  return d === 0;
}

/** Everything known under an email, or under the name a free key was made for. */
export async function find(who, env, now = () => Date.now()) {
  const kv = env.AGREEMENTS, q = clean(who), found = []; if (!q) return found;
  const code = await kv.get(`email:${q}`), rec = code && await getJson(kv, `purchase:${code}`);
  if (rec) { const r = await codeForSession(rec.session, env); found.push({ what: 'Paid once', state: r.status === 'ready' ? 'active' : 'refunded', since: day(rec.ts), key: r.key || null }); }
  const uid = await kv.get(`memail:${q}`), m = uid && await getJson(kv, `monthly:${uid}`);
  if (m) { const r = await monthlyForSession(m.session, env, now); found.push({ what: planName(m), state: m.state, since: day(m.ts), until: day(m.paid * 1000), key: r?.key || null }); }
  const g = await getJson(kv, `gift:${q}`);
  if (g) found.push({ what: 'Free key', state: 'active', since: day(g.ts), key: await signKey(env.SIGNING_KEY, g.uid, 'gift') });
  return found;
}

/** The same name always gets the same key back, so pressing twice can't make two. */
export async function gift(who, env, now = () => Date.now()) {
  const q = clean(who); if (q.length < 2 || q.length > 100) return { error: 'Type who it is for: a name or an email.' };
  const old = await getJson(env.AGREEMENTS, `gift:${q}`), rec = old || { uid: newUid(), ts: now() }, key = await signKey(env.SIGNING_KEY, rec.uid, 'gift');
  if (!old) await env.AGREEMENTS.put(`gift:${q}`, JSON.stringify(rec));
  return { found: [{ what: 'Free key', state: old ? 'made before' : 'new', since: day(rec.ts), key }] };
}

export async function ownerPage(request, env, path) {
  const base = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' };
  if (String(env.OWNER_PASSWORD || '').length < 24) return new Response('Not found', { status: 404 });
  if (request.method === 'GET' && path === '/owner') {
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    return new Response(HTML.replaceAll('NONCE', nonce), { headers: { ...base, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'` } });
  }
  const say = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...base, 'content-type': 'application/json' } });
  if (request.method !== 'POST' || !['/owner/find', '/owner/gift', '/owner/check'].includes(path)) return new Response('Not found', { status: 404 });
  if (!(await allowed(request, env.OWNER_PASSWORD))) return say({ error: 'Wrong password.' }, 401);
  try {
    if (path === '/owner/check') return say(await checkStripe(env));
    const text = await request.text(); if (text.length > 1000) return say({ error: 'Too long.' }, 413);
    let who; try { who = JSON.parse(text).who; } catch { return say({ error: 'Not readable.' }, 400); }
    const r = path === '/owner/gift' ? await gift(who, env) : { found: await find(who, env) };
    return say(r, r.error ? 400 : 200);
  } catch (e) { console.error('owner page', e.message); return say({ error: 'That did not work. Try again in a minute.' }, 503); }
}

const HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Void: keys</title>
<style nonce="NONCE">
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#070809;color:#f2efe6;font:16px/1.5 system-ui,sans-serif}
main{max-width:620px;margin:0 auto;padding:56px 20px}h1{font-size:30px;margin:0 0 24px;letter-spacing:-.02em}
label{display:block;font-weight:600;margin:0 0 6px}input{width:100%;padding:12px 14px;border-radius:10px;border:1px solid #34373c;background:#101214;color:inherit;font:inherit;margin-bottom:18px}
.row{display:flex;gap:10px;flex-wrap:wrap}button{padding:11px 18px;border-radius:99px;border:1px solid #34373c;background:#17191c;color:inherit;font:600 15px system-ui;cursor:pointer}
button.main{background:#f2efe6;color:#101214;border-color:#f2efe6}button:disabled{opacity:.5}:focus-visible{outline:2px solid #48d597;outline-offset:2px}
#say{min-height:24px;margin:18px 0;color:#c9c5ba}.card{border:1px solid #2a2d31;border-radius:14px;padding:16px;margin-bottom:12px;background:#0d0f11}.card p{margin:0 0 10px}
code{display:block;overflow-wrap:anywhere;font-size:13px;padding:10px;border-radius:8px;background:#000;margin-bottom:10px}
</style></head><body><main><h1>Keys</h1>
<form id="f"><input type="text" name="username" autocomplete="username" value="owner" hidden>
<label for="pw">Your password</label><input id="pw" type="password" autocomplete="current-password" required>
<label for="who">Email or name</label><input id="who" type="text" autocomplete="off" maxlength="100" required>
<div class="row"><button class="main" id="find">Find their key</button><button type="button" id="gift">Make a free key</button><button type="button" id="check">Check Stripe</button></div></form>
<p id="say" role="status"></p><div id="out"></div></main>
<script nonce="NONCE">
(function () {
  var $ = function (i) { return document.getElementById(i); }, el = function (t, x) { var e = document.createElement(t); if (x) e.textContent = x; return e; };
  function ask(path) {
    if (!$('f').reportValidity()) return;
    var who = $('who').value.trim();
    if (path === 'gift' && !confirm('Make a free key for "' + who + '"? It never runs out and can\\'t easily be taken back.')) return;
    $('find').disabled = $('gift').disabled = true; $('out').textContent = ''; $('say').textContent = 'One moment...';
    fetch('/owner/' + path, { method: 'POST', headers: { authorization: 'Bearer ' + encodeURIComponent($('pw').value), 'content-type': 'application/json' }, body: JSON.stringify({ who: who }) })
      .then(function (r) { return r.json(); }).then(function (d) {
        if (d.error) { $('say').textContent = d.error; return; }
        $('say').textContent = d.found.length ? 'Send the key to them privately.' : 'Nothing found for "' + who + '".';
        d.found.forEach(function (x) {
          var c = el('div'); c.className = 'card'; c.append(el('p', x.what + ' · ' + x.state + ' · since ' + x.since + (x.until ? ' · paid until ' + x.until : '')));
          if (x.key) { var b = el('button', 'Copy key'); b.onclick = function () { navigator.clipboard.writeText(x.key).then(function () { b.textContent = 'Copied'; }); }; c.append(el('code', x.key), b); }
          else c.append(el('p', 'No working key.'));
          $('out').append(c);
        });
      }).catch(function () { $('say').textContent = 'Could not reach the server. Try again.'; })
      .finally(function () { $('find').disabled = $('gift').disabled = false; });
  }
  $('f').onsubmit = function (e) { e.preventDefault(); ask('find'); }; $('gift').onclick = function () { ask('gift'); };
  $('check').onclick = function () {
    if (!$('pw').reportValidity()) return;
    $('check').disabled = true; $('out').textContent = ''; $('say').textContent = 'Asking Stripe...';
    fetch('/owner/check', { method: 'POST', headers: { authorization: 'Bearer ' + encodeURIComponent($('pw').value) } })
      .then(function (r) { return r.json(); }).then(function (d) {
        if (d.error) { $('say').textContent = d.error; return; }
        $('say').textContent = d.ok ? 'Everything works.' : 'Something is not right yet.';
        var c = el('div'); c.className = 'card'; d.lines.forEach(function (x) { c.append(el('p', x)); }); $('out').append(c);
      }).catch(function () { $('say').textContent = 'Could not reach the server. Try again.'; })
      .finally(function () { $('check').disabled = false; });
  };
})();
</script></body></html>`;
