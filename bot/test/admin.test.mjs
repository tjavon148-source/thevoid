import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { handleStripeEvent } from '../src/purchase.js';
import { passIsOurs } from '../src/license.js';
import { store } from './store.mjs';
import { adminPage, people, save, visits } from '../src/admin.js';

const SEED = Buffer.alloc(32, 7).toString('base64'), PW = 'a-long-test-password é 0123456789', now = Math.floor(Date.now() / 1000);
const AT = 'https://x';
const world = (more = {}) => { const kv = store(); return { m: kv.m, ONE_TIME_CENTS: '1500', MONTHLY_CENTS: '2000', YEARLY_CENTS: '19200', SIGNING_KEY: SEED, OWNER_PASSWORD: PW, MONTHLY_PRICE_ID: 'p', YEARLY_PRICE_ID: 'y', STRIPE_API_KEY: 'x', TRIES: { limit: async () => ({ success: true }) }, AGREEMENTS: kv, ...more }; };
const post = (env, path, body, headers = {}) => worker.fetch(new Request(AT + path, { method: 'POST', headers: { origin: AT, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body ?? {}) }), env);
const enter = (env, password = PW, headers) => post(env, '/admin/in', { password }, headers);
const cookies = (r) => r.headers.getSetCookie().map((c) => c.split(';')[0]);
const inside = async (env) => { const c = cookies(await enter(env)).join('; '); return async (path, body) => { const r = await post(env, path, body, { cookie: c }); return { status: r.status, ...await r.json() }; }; };
const stripeSays = (subs) => async (url) => ({ ok: true, json: async () => subs[String(url).split('/').pop()] });
const plan = (id, price, more = {}) => ({ id, customer: `cus_${id}`, status: 'active', items: { data: [{ price: { id: price }, current_period_start: now, current_period_end: now + 30 * 86400 }] }, ...more });
const buys = (env, sub, email, n) => handleStripeEvent({ type: 'checkout.session.completed', data: { object: { id: `cs_test_admin000000${n}`, mode: 'subscription', payment_status: 'paid', subscription: sub.id, customer_details: { email } } } }, env, stripeSays({ [sub.id]: sub }));
const changes = (env, sub) => handleStripeEvent({ type: 'customer.subscription.updated', data: { object: sub } }, env, stripeSays({ [sub.id]: sub }));
const ACTIONS = ['/admin/data', '/admin/visits', '/admin/save', '/admin/key', '/admin/gift', '/admin/check', '/admin/out'];

test('nothing opens without signing in, and a made-up or old cookie does not count', async () => {
  const env = world(), good = cookies(await enter(env)), [admin, known] = good; env.m.clear();
  let touched = 0; for (const k of ['get', 'put', 'delete', 'list']) { const was = env.AGREEMENTS[k]; env.AGREEMENTS[k] = (...a) => { touched++; return was(...a); }; }
  const later = `${Number(admin.split('=')[1].split('.')[0]) + 9}.${admin.split('.')[1]}`;
  for (const cookie of ['', '__Host-admin=1', '__Host-admin=9999999999.' + 'A'.repeat(43), `__Host-admin=${later}`, known, known.replace('known', 'admin'), `x${admin}`]) for (const p of ACTIONS) assert.equal((await post(env, p, { id: 'sam', who: 'sam' }, { cookie })).status, 401, p + cookie);
  assert.equal(touched, 0); assert.equal((await post(env, '/admin/data', {}, { cookie: admin })).status, 200);
  env.OWNER_PASSWORD = 'another-long-password-0123456'; assert.equal((await post(env, '/admin/data', {}, { cookie: admin })).status, 401);
});
test('signing in ends after a week', async () => {
  const env = world(), past = Date.now() - 7 * 86400e3 - 5000, at = (path, body, cookie = '') => new Request(AT + path, { method: 'POST', headers: { origin: AT, cookie }, body: JSON.stringify(body) });
  const [admin] = cookies(await adminPage(at('/admin/in', { password: PW }), env, '/admin/in', () => past));
  assert.equal((await adminPage(at('/admin/data', {}, admin), env, '/admin/data', () => past + 60e3)).status, 200); assert.equal((await adminPage(at('/admin/data', {}, admin), env, '/admin/data')).status, 401);
});
test('the cookies are locked down, and signing out drops the one that opens the panel', async () => {
  const env = world(), r = await enter(env); for (const c of r.headers.getSetCookie()) assert.match(c, /^__Host-(admin|known)=\d{10}\.[\w-]{43}; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
  const out = await post(env, '/admin/out', {}, { cookie: cookies(r).join('; ') }); assert.match(out.headers.getSetCookie()[0], /^__Host-admin=; .*Max-Age=0/);
});
test('wrong passwords are refused and cost no storage', async () => {
  const env = world(); let touched = 0; for (const k of ['get', 'put', 'delete', 'list']) env.AGREEMENTS[k] = async () => { touched++; };
  for (const pw of [null, '', 'x', PW.slice(0, -1), `${PW} `, PW.toUpperCase(), 'undefined', 5, {}, [PW]]) { const r = await enter(env, pw); assert.equal(r.status, 401); assert.equal(r.headers.getSetCookie().length, 0); }
  assert.equal(touched, 0);
});
test('strangers who keep trying are stopped, and can not hold up the owner', async () => {
  const env = world(), known = cookies(await enter(env)).find((c) => c.includes('known')), count = new Map(); let asked = [];
  env.TRIES = { limit: async ({ key }) => { asked.push(key); count.set(key, (count.get(key) || 0) + 1); return { success: count.get(key) <= 5 }; } }; const from = (ip, pw, cookie = '') => enter(env, pw, { 'cf-connecting-ip': ip, cookie });
  for (let i = 0; i < 5; i++) assert.equal((await from(`1.1.1.${i}`, 'x')).status, 401); assert.equal((await from('9.9.9.9', PW)).status, 429); assert.equal((await from('9.9.9.9', PW, known)).status, 200); assert.equal((await from('9.9.9.9', PW, known.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')))).status, 429);
  asked = []; count.clear(); for (let i = 0; i < 5; i++) await from('2.2.2.2', 'x', known); assert.equal((await from('2.2.2.2', PW, known)).status, 429); assert.ok(asked.every((k) => k === 'ip:2.2.2.2'));
  delete env.TRIES; assert.equal((await enter(env)).status, 503);      // no counter: closed, not open
});
test('an old purchase without a number gets one, and the purchase itself is not written', async () => {
  const env = world(), was = JSON.stringify({ session: 'cs_test_oldpurchase1', email: 'old@b.c', status: 'claimed', ts: 1 }); env.m.set('purchase:VOID-AAAA-BBBB', was); env.m.set('email:old@b.c', 'VOID-AAAA-BBBB'); env.m.set('session:cs_test_oldpurchase1', 'VOID-AAAA-BBBB');
  const go = await inside(env), a = (await go('/admin/key', { id: 'old@b.c' })).found[0].key, b = (await go('/admin/key', { id: 'old@b.c' })).found[0].key; assert.match(a, /^VOID1\./); assert.equal(a, b); assert.equal(env.m.get('purchase:VOID-AAAA-BBBB'), was);
});
test('two free keys for one name at the same moment are the same key', async () => {
  const env = world(), go = await inside(env); env.AGREEMENTS.get = async () => null; const [a, b] = await Promise.all([1, 2].map(() => go('/admin/gift', { who: 'sam' }))); assert.equal(a.found[0].key, b.found[0].key);
});
test('no password set, a short one, or no signing key: the panel does not exist', async () => {
  for (const more of [{ OWNER_PASSWORD: undefined }, { OWNER_PASSWORD: '' }, { OWNER_PASSWORD: 'x'.repeat(23) }, { SIGNING_KEY: undefined }]) { const env = world(more); for (const p of ['/admin/in', ...ACTIONS]) assert.equal((await post(env, p, { password: more.OWNER_PASSWORD })).status, 404); assert.equal((await worker.fetch(new Request('https://x/admin'), env)).status, 404); }
});
test('a free key: same person, same key; found again later', async () => {
  const env = world(), go = await inside(env), give = async (who) => (await go('/admin/gift', { who })).found[0], a = await give(' Sam  Lee '), b = await give('sam lee'), c = (await go('/admin/key', { id: 'SAM LEE' })).found[0], d = await give('kim');
  assert.match(a.key, /^VOID1\./); assert.equal(a.key, b.key); assert.equal(a.key, c.key); assert.notEqual(a.key, d.key); assert.deepEqual([a.state, b.state], ['new', 'made before']);
  assert.equal(JSON.parse(Buffer.from(a.key.split('.')[1], 'base64url')).k, 'gift');
  for (const bad of ['', ' ', 'x', null, 'y'.repeat(101)]) assert.equal((await go('/admin/gift', { who: bad })).status, 400);
});
test('finds a one-time buyer, and shows no key after a refund', async () => {
  const env = world(), key = async () => (await (await inside(env))('/admin/key', { id: 'once@b.c' })).found; await handleStripeEvent({ type: 'checkout.session.completed', data: { object: { id: 'cs_test_owner0000001', mode: 'payment', amount_subtotal: 1500, currency: 'usd', payment_status: 'paid', payment_intent: 'pi_1', customer_details: { email: 'Once@B.c' } } } }, env);
  let [x] = await key(); assert.equal(x.state, 'active'); assert.match(x.key, /^VOID1\./);
  await handleStripeEvent({ type: 'charge.refunded', data: { object: { payment_intent: 'pi_1', refunded: true } } }, env); [x] = await key(); assert.deepEqual([x.state, x.key], ['refunded', null]);
});
test('finds a monthly buyer with a key that ends; an ended plan shows none', async () => {
  const env = world(), key = async () => (await (await inside(env))('/admin/key', { id: 'm@b.c' })).found, s = { id: 'sub_1', customer: 'cus_1', status: 'active', items: { data: [{ price: { id: 'p' }, current_period_start: now, current_period_end: now + 2592000 }] } }, stripe = async () => ({ ok: true, json: async () => s });
  await handleStripeEvent({ type: 'checkout.session.completed', data: { object: { id: 'cs_test_owner0000002', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer_details: { email: 'm@b.c' } } } }, env, stripe);
  let [x] = await key(); assert.equal(x.what, 'Monthly'); assert.ok((await passIsOurs(SEED, x.key)).e > now);
  s.status = 'canceled'; s.ended_at = now; await handleStripeEvent({ type: 'customer.subscription.deleted', data: { object: s } }, env, stripe); [x] = await key(); assert.deepEqual([x.state, x.key], ['ended', null]);
});
test('other sites cannot use it, and odd requests are refused', async () => {
  const env = world(), page = await worker.fetch(new Request('https://x/admin'), env), html = await page.text(), csp = page.headers.get('content-security-policy'); assert.equal(page.status, 200); assert.match(csp, /frame-ancestors 'none'/); assert.doesNotMatch(csp, /unsafe/); assert.doesNotMatch(html, /nonce="NONCE"|a-long-test/);
  assert.ok(html.includes(`<script nonce="${/script-src 'nonce-([^']+)'/.exec(csp)[1]}">`)); assert.equal((await worker.fetch(new Request('https://x/owner'), env)).headers.get('location'), '/admin');
  const cookie = cookies(await enter(env)).join('; '); for (const origin of ['https://evil.example', 'https://sibling.x', 'http://x', 'null', '']) for (const p of ['/admin/in', ...ACTIONS]) { const r = await post(env, p, { password: PW }, { cookie, origin }); assert.equal(r.status, 403); assert.equal(r.headers.get('access-control-allow-origin'), null); }
  for (const [body, want] of [['{', 400], ['null', 400], ['5', 400], [JSON.stringify({ id: 'z'.repeat(11000) }), 413]]) assert.equal((await post(env, '/admin/save', body, { cookie })).status, want);
  for (const p of ['/admin/other', '/admin/constructor', '/owner/find', '/owner/gift']) assert.equal((await post(env, p, {}, { cookie })).status, 404); assert.equal((await worker.fetch(new Request('https://x/admin/data', { headers: { cookie } }), env)).status, 404);
  env.AGREEMENTS.list = async () => { throw new Error('down'); }; assert.equal((await post(env, '/admin/data', {}, { cookie })).status, 503);
});
test('the Stripe check only looks, never shows the key, and says what is wrong', async () => {
  const check = async (more) => (await inside(world(more)))('/admin/check'), real = globalThis.fetch, live = (k) => `${k}_${'live'}_`, KEY = `${live('rk')}madeUp`, full = { YEARLY_PRICE_ID: 'y', STRIPE_WEBHOOK_SECRET: 'w', STRIPE_API_KEY: KEY }; let asked = [], answer = () => 200;
  globalThis.fetch = async (url, o) => { asked.push([o.method, new URL(url).pathname]); return new Response('{}', { status: answer(url, o) }); };
  try {
    answer = (url, o) => (o.method === 'DELETE' ? 404 : 200);
    const good = await check(full), text = JSON.stringify(good); assert.equal(good.ok, true); assert.ok(!text.includes(KEY));
    assert.deepEqual(asked.filter(([m]) => m !== 'GET'), [['DELETE', '/v1/subscriptions/sub_void_permission_check']]);
    answer = (url) => (/invoice_payments|DELETE/.test(url) ? 403 : 200); let r = await check(full); assert.equal(r.ok, false); assert.ok(r.lines.includes('See which invoice a payment was for: not allowed')); assert.ok(r.lines.some((l) => /^Cancel a refunded plan: no clear answer/.test(l)));
    answer = () => 401; assert.equal((await check(full)).ok, false);
    answer = (url, o) => (o.method === 'DELETE' ? 404 : 200); r = await check({ ...full, YEARLY_PRICE_ID: undefined }); assert.equal(r.ok, false); assert.ok(r.lines.includes('Yearly price: missing'));
    asked = []; for (const STRIPE_API_KEY of [undefined, `${live('sk')}madeUp`, `rk_${'test'}_madeUp`, `${live('rk')}with space`]) assert.equal((await check({ ...full, STRIPE_API_KEY })).ok, false);
    assert.equal(asked.length, 0);
  } finally { globalThis.fetch = real; }
});

test('everyone in one list: what they have, the money, and who needs a word', async () => {
  const env = world(), a = plan('sub_a', 'p'), b = plan('sub_b', 'y'), c = plan('sub_c', 'p'), d = plan('sub_d', 'p'), e = plan('sub_e', 'p'), go = await inside(env);
  await buys(env, a, 'A@b.c', 1); await buys(env, b, 'b@b.c', 2); await buys(env, c, 'c@b.c', 3); await buys(env, d, 'd@b.c', 4); await buys(env, e, 'e@b.c', 5); await go('/admin/gift', { who: 'Sam Lee' }); await go('/admin/gift', { who: 'a@b.c' });
  await changes(env, { ...c, cancel_at_period_end: true }); await changes(env, { ...d, status: 'past_due' }); await changes(env, { ...e, status: 'canceled', ended_at: now });
  const { status, ...r } = await go('/admin/data'), by = Object.fromEntries(r.people.map((p) => [p.id, p])); assert.equal(status, 200); assert.equal(r.people.length, 6);
  assert.deepEqual(by['a@b.c'].has.map((x) => [x.what, x.state]).sort(), [['Free key', 'active'], ['Monthly', 'active']]); assert.deepEqual([by['b@b.c'], by['c@b.c'], by['d@b.c'], by['e@b.c'], by['sam lee']].map((p) => p.has[0].state), ['active', 'ending', 'late', 'ended', 'active']);
  assert.deepEqual(r.money, { month: 2000 + 1600, on: 4, leaving: 1 }); assert.deepEqual(r.needs.map((n) => [n.why, n.id]).slice(0, 2), [['late', 'd@b.c'], ['ending', 'c@b.c']]); assert.deepEqual(r.needs.slice(2).map((n) => [n.why, n.id]).sort(), [['hello', 'a@b.c'], ['hello', 'b@b.c']]);
  assert.doesNotMatch(JSON.stringify(r), /VOID[12]\.|cs_test|session/);      // keys and checkout numbers stay here
  await go('/admin/save', { id: 'd@b.c', done: r.needs[0].mark }); await go('/admin/save', { id: 'a@b.c', facts: { talked: '2026-12-26' } }); await go('/admin/save', { id: 'b@b.c', done: 'hello' });
  assert.deepEqual((await go('/admin/data')).needs.map((n) => n.id), ['c@b.c']);
  await changes(env, { ...d, status: 'past_due', items: { data: [{ price: { id: 'p' }, current_period_start: now + 86400, current_period_end: now + 99 * 86400 }] } }); assert.deepEqual((await go('/admin/data')).needs.map((n) => n.id), ['d@b.c', 'c@b.c']);      // a new failed card comes back
});
test('money that went back is not called a normal ending', async () => {
  const env = world(), s = plan('sub_r', 'p'); await buys(env, s, 'r@b.c', 1); const uid = env.m.get('msub:sub_r'), rec = JSON.parse(env.m.get(`monthly:${uid}`));
  env.m.set(`mcut:${uid}`, String(now)); env.m.set(`monthly:${uid}`, JSON.stringify({ ...rec, state: 'ended', paid: now })); assert.equal((await people(env)).people[0].has[0].state, 'returned');
  env.m.set(`monthly:${uid}`, JSON.stringify({ ...rec, state: 'ended', paid: now + 500 })); assert.equal((await people(env)).people[0].has[0].state, 'ended');
});
test('notes: kept one by one, removed one by one, and gone when emptied', async () => {
  const env = world(), who = async () => (await people(env)).people[0]; await save({ id: ' New  Person ', facts: { name: 'New Person', from: 'TikTok', email: 'n@p.q', talked: '2026-12-01' } }, env);
  await Promise.all([1, 2].map((n) => save({ id: 'new person', note: `note: ${n} <b>` }, env, () => 1000))); let p = await who(); assert.deepEqual([p.id, p.name, p.from, p.email, p.talked, p.has.length], ['new person', 'New Person', 'TikTok', 'n@p.q', '2026-12-01', 0]); assert.deepEqual(p.notes.map((n) => n.text).sort(), ['note: 1 <b>', 'note: 2 <b>']); const [n1, n2] = p.notes;
  await save({ id: 'new person', drop: n1.id }, env); p = await who(); assert.equal(p.notes.length, 1); await save({ id: 'new person', drop: n2.id }, env); await save({ id: 'new person', facts: {} }, env); assert.equal(await who(), undefined); assert.equal(env.m.size, 0);
  for (const bad of [{ id: '' }, { id: 'x' }, { id: 'y'.repeat(101), note: 'a' }, { id: 'sam', note: ' ' }, { id: 'sam', note: 'a'.repeat(2001) }, { id: 'sam', facts: { email: 'nope' } }, { id: 'sam', facts: { talked: '2026-99-99' } }, { id: 'sam', facts: { name: 'n'.repeat(101) } }, { id: 'sam', done: 'monthly:1' }, { id: 'sam', drop: 'x' }, { id: 'sam' }]) assert.ok((await save(bad, env)).error, JSON.stringify(bad));
  assert.equal(env.m.size, 0);
});
test('saving a note never touches what buying wrote', async () => {
  const env = world(); await buys(env, plan('sub_z', 'p'), 'z@b.c', 1); const was = new Map(env.m); await save({ id: 'z@b.c', note: 'hi' }, env); await save({ id: 'z@b.c', facts: { name: 'Zed' } }, env); await save({ id: 'z@b.c', done: 'hello' }, env); for (const [k, v] of was) assert.equal(env.m.get(k), v); assert.ok([...env.m.keys()].every((k) => was.has(k) || k.startsWith('crm:')));
});
test('website visits: asks for the right days, fills the empty ones, and names things plainly', async () => {
  const at = Date.UTC(2026, 11, 26, 15), row = (dimensions, v, count = v) => ({ count, sum: { visits: v }, dimensions }); let sent; const answer = (o, status = 200) => async (url, q) => { sent = { url, ...q, ...JSON.parse(q.body) }; return new Response(JSON.stringify(o), { status }); }, env = { CF_ANALYTICS_TOKEN: 'secret-token', CF_ACCOUNT_ID: 'acc' };
  const got = { days: [row({ date: '2026-12-20' }, 3), row({ date: '2026-12-26' }, 5)], pages: [row({ requestPath: '/' }, 5, 9), row({ requestPath: '/pricing/' }, 0, 4), row({ requestPath: '/pricing' }, 0, 1), row({ requestPath: '/whats-new/' }, 0, 1)], sources: [row({ refererHost: 'www.tiktok.com' }, 3), row({ refererHost: 'vm.tiktok.com' }, 1), row({ refererHost: '' }, 2), row({ refererHost: 'nottiktok.com' }, 1), row({ refererHost: 'gethevoid.com' }, 0)], countries: [row({ countryName: 'US' }, 8)], devices: [row({ deviceType: 'mobile' }, 8)] };
  const v = await visits(7, env, answer({ data: { viewer: { accounts: [got] } } }), () => at); assert.equal(sent.headers.authorization, 'Bearer secret-token'); assert.deepEqual(sent.variables, { account: 'acc', host: 'gethevoid.com', from: '2026-12-20T00:00:00.000Z', to: '2026-12-26T15:00:00.000Z' });
  assert.equal(v.visits, 8); assert.deepEqual(v.days.map((d) => d[1]), [3, 0, 0, 0, 0, 0, 5]); assert.deepEqual(v.pages, [['Home', 9], ['Pricing', 5], ['Whats new', 1]]); assert.deepEqual(v.sources, [['TikTok', 4], ['Direct or unknown', 2], ['nottiktok.com', 1]]); assert.deepEqual(v.devices, [['Mobile', 8]]); assert.equal((await visits(30, env, answer({ data: { viewer: { accounts: [got] } } }), () => at)).days.length, 30);
  assert.deepEqual(await visits(7, {}, () => assert.fail('asked anyway')), { off: true }); for (const [o, s] of [[{ errors: [{ message: 'not authorized for that account' }] }, 200], [{ data: null, errors: [{ message: 'x' }] }, 403]]) assert.match((await visits(7, env, answer(o, s))).error, /token/); const odd = await visits(7, env, answer('nonsense', 500)); assert.match(odd.error, /Try again/); assert.doesNotMatch(JSON.stringify(odd), /secret-token/);
});
