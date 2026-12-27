// The owner's private panel at /admin: who bought, who needs a word, website visits, notes, and keys. Only the owner signs in.
// Needs the secrets OWNER_PASSWORD (24 characters or more; without it the panel does not exist) and SIGNING_KEY. Website visits also need CF_ANALYTICS_TOKEN
// (a Cloudflare token that can only read Account Analytics) and CF_ACCOUNT_ID. Everything about buying is only read here.
// What the owner writes lives in KV too, each thing on its own, because KV can take a minute to show a change and two quick saves must not undo each other:
//   crm:f:<who> name, email, where from, last talked · crm:n:<time-random>:<who> one note · crm:d:<mark>|<who> a "needs you" line that is done      <who> is an email, or a name
import { find, gift, clean } from './owner.js';
import { checkStripe, planName } from './monthly.js';
import { PAGE } from './admin-page.js';

const enc = new TextEncoder(), DAY = 86400e3, WEEK = 7 * 86400;
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// ---- Signing in ----
/** Compares fingerprints, so neither the length nor the first wrong letter shows in the timing. */
async function same(a, b) {
  const print = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), [x, y] = await Promise.all([print(a), print(b)]);
  let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i];
  return d === 0;
}
/** A cookie only we can make. Changing the password ends every one of them. The signing key is in it so that a stolen cookie is no help in guessing the password. */
async function stamp(env, kind, until) {
  const key = await crypto.subtle.importKey('raw', enc.encode(`void-admin|${env.SIGNING_KEY}|${env.OWNER_PASSWORD}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return `${until}.${b64u(await crypto.subtle.sign('HMAC', key, enc.encode(`${kind}:${until}`)))}`;
}
async function holds(request, env, kind, now) {
  const got = new RegExp(`(?:^|; )__Host-${kind}=((\\d{10})\\.[A-Za-z0-9_-]{43})(?:;|$)`).exec(request.headers.get('cookie') || '');
  return !!got && Number(got[2]) > now() / 1000 && same(got[1], await stamp(env, kind, got[2]));
}
const cookie = (kind, value, age) => `__Host-${kind}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;

async function signIn(request, env, password, say, now) {
  // Cloudflare counts the tries, five a minute from one address and five a minute from all strangers near one of its locations. It costs no storage, so guessing can't use up what payments need.
  // A browser that signed in before is not counted with the strangers, so they can't hold the owner up. No counter, no signing in.
  const keys = [`ip:${request.headers.get('cf-connecting-ip')}`, ...(await holds(request, env, 'known', now) ? [] : ['strangers'])];
  for (const key of keys) if (!(await env.TRIES.limit({ key })).success) return say({ error: 'Too many tries. Wait a minute.' }, 429);
  if (typeof password !== 'string' || !(await same(password, env.OWNER_PASSWORD))) return say({ error: 'Wrong password.' }, 401);
  const t = Math.floor(now() / 1000), res = say({ ok: true });
  res.headers.append('set-cookie', cookie('admin', await stamp(env, 'admin', t + WEEK), WEEK));
  res.headers.append('set-cookie', cookie('known', await stamp(env, 'known', t + 365 * 86400), 365 * 86400));
  return res;
}

// ---- People ----
async function many(kv, names) {      // up to 100 at a time, which Cloudflare counts as one question
  const out = new Map(); for (let i = 0; i < names.length; i += 100) for (const [k, v] of await kv.get(names.slice(i, i + 100))) if (v) out.set(k, v);
  return out;
}
async function all(kv, prefix) {
  const names = []; let cursor;
  do { const r = await kv.list({ prefix, cursor }); names.push(...r.keys.map((k) => k.name)); cursor = r.list_complete ? undefined : r.cursor; } while (cursor);
  return [...await many(kv, names)].map(([k, v]) => [k.slice(prefix.length), v]);
}
const RANK = ['late', 'ending', 'active', 'ended', 'returned'];

/** Everyone, with what they have, your notes, who needs a word, and the money. No keys and no checkout numbers leave here. */
export async function people(env, now = () => Date.now()) {
  const kv = env.AGREEMENTS, [plans, once, gifts, mine] = await Promise.all(['monthly:', 'purchase:', 'gift:', 'crm:'].map(async (p) => (await all(kv, p)).map(([k, v]) => [k, JSON.parse(v)])));
  const cuts = await many(kv, plans.filter(([, r]) => r.state === 'ended').map(([uid]) => `mcut:${uid}`)), by = new Map(), done = new Set(mine.filter(([k]) => k.startsWith('d:')).map(([k]) => k.slice(2)));
  const add = (id, item) => { if (!by.has(id)) by.set(id, { id, name: '', email: id.includes('@') ? id : '', from: '', talked: '', notes: [], has: [] }); if (item) by.get(id).has.push(item); return by.get(id); };
  for (const [uid, r] of plans) {
    const back = r.state === 'ended' && Number(cuts.get(`mcut:${uid}`)) === r.paid;      // ended because the money went back
    add(r.email || `plan ${uid.slice(-6)}`, { what: planName(r), state: back ? 'returned' : r.state, since: r.ts, paid: r.paid * 1000, stops: r.stops * 1000, stripe: r.customer ? `customers/${r.customer}` : null });
  }
  for (const [code, r] of once) add(r.email || `purchase ${code.slice(-4).toLowerCase()}`, { what: 'Paid once', state: r.status === 'revoked' ? 'returned' : 'active', since: r.ts, stripe: r.pi ? `payments/${r.pi}` : null });
  for (const [who, r] of gifts) add(who, { what: 'Free key', state: 'active', since: r.ts });
  for (const [k, r] of mine) {
    if (k.startsWith('f:')) { const p = add(k.slice(2)); Object.assign(p, { name: r.name, from: r.from, talked: r.talked, email: p.email || r.email }); }
    const n = /^n:((\d+)-\w+):(.+)$/s.exec(k); if (n) add(n[3]).notes.push({ id: n[1], ts: Number(n[2]), text: r });
  }
  const list = [...by.values()], isPlan = (x) => x.what === 'Monthly' || x.what === 'Yearly', needs = [];
  for (const p of list) {
    p.notes.sort((a, b) => b.ts - a.ts);
    p.has.sort((a, b) => RANK.indexOf(a.state) - RANK.indexOf(b.state) || b.since - a.since);
    for (const x of p.has) if (x.state === 'late' || x.state === 'ending') needs.push({ id: p.id, why: x.state, at: x.stops, mark: `${x.state}:${x.stops}` });
    const bought = p.has.find((x) => x.what !== 'Free key' && x.state === 'active' && now() - x.since < 30 * DAY);
    if (bought && !p.talked) needs.push({ id: p.id, why: 'hello', at: bought.since, mark: 'hello' });
  }
  const live = list.flatMap((p) => p.has.filter((x) => isPlan(x) && ['active', 'ending', 'late'].includes(x.state))), renews = (what) => live.filter((x) => x.what === what && x.state === 'active').length;
  const newest = (p) => Math.max(0, ...p.has.map((x) => x.since)), order = ['late', 'ending', 'hello'];
  return {
    people: list.sort((a, b) => newest(b) - newest(a)),
    needs: needs.filter((n) => !done.has(`${n.mark}|${n.id}`)).sort((a, b) => order.indexOf(a.why) - order.indexOf(b.why) || (a.why === 'hello' ? b.at - a.at : a.at - b.at)),
    money: { month: Math.round(renews('Monthly') * (Number(env.MONTHLY_CENTS) || 0) + renews('Yearly') * (Number(env.YEARLY_CENTS) || 0) / 12), on: live.length, leaving: live.filter((x) => x.state === 'ending').length },
  };
}

/** What you write about someone: the four facts together, a new note, a note to remove, or a line that is done. */
export async function save(b, env, now = () => Date.now()) {
  const id = clean(b.id), kv = env.AGREEMENTS; if (id.length < 2 || id.length > 100) return { error: 'Type a name or an email.' };
  if (b.facts !== undefined) {
    const r = {}; for (const [k, max] of [['name', 100], ['email', 200], ['from', 100], ['talked', 10]]) { r[k] = String(b.facts?.[k] ?? '').trim(); if (r[k].length > max) return { error: `Keep it under ${max} letters.` }; }
    if (r.email && !/^[^\s@]+@[^\s@]+$/.test(r.email)) return { error: 'That email doesn’t look right. Check it for a missing part.' };
    if (r.talked && (!/^\d{4}-\d\d-\d\d$/.test(r.talked) || Number.isNaN(Date.parse(r.talked)))) return { error: 'Pick a date.' };
    if (Object.values(r).some(Boolean)) await kv.put(`crm:f:${id}`, JSON.stringify(r)); else await kv.delete(`crm:f:${id}`);
    return { facts: r };
  }
  if (b.note !== undefined) {
    const text = String(b.note).trim(), ts = now(), at = `${ts}-${crypto.randomUUID().slice(0, 8)}`; if (!text) return { error: 'Write the note first.' }; if (text.length > 2000) return { error: 'Keep a note under 2,000 letters.' };
    await kv.put(`crm:n:${at}:${id}`, JSON.stringify(text)); return { note: { id: at, ts, text } };
  }
  if (/^\d{1,16}-\w{1,20}$/.test(b.drop)) { await kv.delete(`crm:n:${b.drop}:${id}`); return { ok: true }; }
  if (/^(hello|(late|ending):\d{1,16})$/.test(b.done)) { await kv.put(`crm:d:${b.done}|${id}`, '1', b.done === 'hello' ? {} : { expirationTtl: 400 * 86400 }); return { ok: true }; }
  return { error: 'Not readable.' };
}

// ---- Website visits ----
const FROM = [[/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'], [/(^|\.)google\.[a-z.]+$/, 'Google'], [/(^|\.)reddit\.com$/, 'Reddit'], [/(^|\.)(t\.co|x\.com|twitter\.com)$/, 'X'], [/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)facebook\.com$/, 'Facebook'], [/(^|\.)(discord\.com|discordapp\.com)$/, 'Discord'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)stripe\.com$/, 'Back from paying']];
const source = (host) => (host ? FROM.find(([re]) => re.test(host))?.[1] || host.replace(/^www\./, '') : 'Direct or unknown');
const pageName = (path) => { const p = path.replace(/^\/|\/$/g, ''); return p ? p[0].toUpperCase() + p.slice(1).replaceAll('-', ' ') : 'Home'; };
const tally = (rows, name, n) => { const m = new Map(); for (const r of rows) if (n(r) > 0) m.set(name(r), (m.get(name(r)) || 0) + n(r)); return [...m].sort((a, b) => b[1] - a[1]).slice(0, 8); };

/** Asks Cloudflare for the last 7 or 30 days, without bots. Its days begin at midnight UTC. */
export async function visits(days, env, fetchFn = fetch, now = () => Date.now()) {
  if (!env.CF_ANALYTICS_TOKEN || !env.CF_ACCOUNT_ID) return { off: true };
  const first = Math.floor(now() / DAY) * DAY - (days - 1) * DAY, host = new URL(env.SITE_ORIGIN || 'https://gethevoid.com').hostname;
  const part = (as, dim, order, limit) => `${as}: rumPageloadEventsAdaptiveGroups(limit: ${limit}, filter: {datetime_geq: $from, datetime_leq: $to, requestHost: $host, bot: 0}, orderBy: [${order}]) { count sum { visits } dimensions { ${dim} } }`;
  const query = `query ($account: string!, $host: string!, $from: Time!, $to: Time!) { viewer { accounts(filter: {accountTag: $account}) { ${part('days', 'date', 'date_ASC', 40)} ${part('pages', 'requestPath', 'count_DESC', 100)} ${part('sources', 'refererHost', 'sum_visits_DESC', 100)} ${part('countries', 'countryName', 'sum_visits_DESC', 100)} ${part('devices', 'deviceType', 'sum_visits_DESC', 10)} } } }`;
  const res = await fetchFn('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { account: env.CF_ACCOUNT_ID, host, from: new Date(first).toISOString(), to: new Date(now()).toISOString() } }) });
  const body = await res.json().catch(() => null), got = body?.data?.viewer?.accounts?.[0];
  if (!got || body.errors?.length) { console.error('Cloudflare visits', res.status, body?.errors?.[0]?.message || ''); return { error: [401, 403].includes(res.status) || /auth|permission|access/i.test(body?.errors?.[0]?.message || '') ? 'Cloudflare turned our token down. It needs to be allowed to read Account Analytics.' : 'Cloudflare didn’t answer properly. Try again in a minute.' }; }
  const seen = (r) => r.sum.visits, on = new Map(got.days.map((r) => [r.dimensions.date, seen(r)])), line = Array.from({ length: days }, (_, i) => { const d = new Date(first + i * DAY).toISOString().slice(0, 10); return [d, on.get(d) || 0]; });
  return { first, visits: line.reduce((n, [, v]) => n + v, 0), days: line, pages: tally(got.pages, (r) => pageName(r.dimensions.requestPath), (r) => r.count), sources: tally(got.sources, (r) => source(r.dimensions.refererHost), seen), countries: tally(got.countries, (r) => r.dimensions.countryName || 'Unknown', seen), devices: tally(got.devices, (r) => { const d = r.dimensions.deviceType || 'unknown'; return d[0].toUpperCase() + d.slice(1); }, seen) };
}

// ---- The door ----
const DO = {
  '/admin/data': (b, env) => people(env),
  '/admin/visits': (b, env) => visits(b.days === 7 ? 7 : 30, env),
  '/admin/save': (b, env) => save(b, env),
  '/admin/key': async (b, env) => ({ found: await find(b.id, env) }),
  '/admin/gift': (b, env) => gift(b.who, env),
  '/admin/check': (b, env) => checkStripe(env),
};
export async function adminPage(request, env, path, now = () => Date.now()) {
  const base = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' }, gone = () => new Response('Not found', { status: 404, headers: base });
  if (String(env.OWNER_PASSWORD || '').length < 24 || !env.SIGNING_KEY) return gone();
  if (request.method === 'GET' && (path === '/owner' || path === '/admin/')) return new Response(null, { status: 302, headers: { ...base, location: '/admin' } });
  if (request.method === 'GET' && path === '/admin') {
    const nonce = b64u(crypto.getRandomValues(new Uint8Array(16)));
    return new Response(PAGE.replaceAll('NONCE', nonce), { headers: { ...base, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; font-src data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'` } });
  }
  const say = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...base, 'content-type': 'application/json' } });
  if (request.method !== 'POST' || !(path === '/admin/in' || path === '/admin/out' || Object.hasOwn(DO, path))) return gone();
  if (request.headers.get('origin') !== new URL(request.url).origin) return say({ error: 'Open the panel itself to do that.' }, 403);      // another site can't press buttons here
  try {
    if (path !== '/admin/in' && !(await holds(request, env, 'admin', now))) return say({ error: 'Sign in again.' }, 401);
    if (Number(request.headers.get('content-length')) > 10000) return say({ error: 'Too long.' }, 413);
    const text = await request.text(); if (text.length > 10000) return say({ error: 'Too long.' }, 413);
    let b; try { b = JSON.parse(text || '{}'); } catch { b = null; } if (!b || typeof b !== 'object') return say({ error: 'Not readable.' }, 400);
    if (path === '/admin/in') return await signIn(request, env, b.password, say, now);
    if (path === '/admin/out') { const res = say({ ok: true }); res.headers.append('set-cookie', cookie('admin', '', 0)); return res; }
    const r = await DO[path](b, env); return say(r, r.error ? 400 : 200);
  } catch (e) { console.error('admin', path, e.message); return say({ error: 'That did not work. Try again in a minute.' }, 503); }
}
