import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { handleStripeEvent } from '../src/purchase.js';
import { passIsOurs } from '../src/license.js';

const SEED = Buffer.alloc(32, 7).toString('base64'), PW = 'a-long-test-password é 0123456789', now = Math.floor(Date.now() / 1000);
const world = (more = {}) => { const m = new Map(); return { m, ONE_TIME_CENTS: '1500', SIGNING_KEY: SEED, OWNER_PASSWORD: PW, MONTHLY_PRICE_ID: 'p', STRIPE_API_KEY: 'x', AGREEMENTS: { get: async (k) => m.get(k) ?? null, put: async (k, v) => m.set(k, v) }, ...more }; };
const call = (env, path, who, pw = PW, more = {}) => worker.fetch(new Request(`https://x${path}`, { method: 'POST', headers: pw === null ? {} : { authorization: `Bearer ${encodeURIComponent(pw)}` }, body: JSON.stringify({ who }), ...more }), env);
const ask = async (...a) => (await call(...a)).json();

test('without the exact password nothing is read or made', async () => {
  const env = world(); let touched = 0; const kv = env.AGREEMENTS; env.AGREEMENTS = { get: (k) => { touched++; return kv.get(k); }, put: (k, v) => { touched++; return kv.put(k, v); } };
  for (const pw of [null, '', 'x', PW.slice(0, -1), `${PW} `, PW.toUpperCase(), 'undefined']) for (const p of ['/owner/find', '/owner/gift']) { const r = await call(env, p, 'sam', pw); assert.equal(r.status, 401); assert.doesNotMatch(await r.text(), /VOID/); }
  assert.equal(touched, 0);
});
test('no password set, or a short one: the page does not exist', async () => {
  for (const OWNER_PASSWORD of [undefined, '', 'short', 'x'.repeat(23)]) { const env = world({ OWNER_PASSWORD }); for (const p of ['/owner/find', '/owner/gift']) assert.equal((await call(env, p, 'sam', OWNER_PASSWORD ?? 'undefined')).status, 404); assert.equal((await worker.fetch(new Request('https://x/owner'), env)).status, 404); }
});
test('a free key: same person, same key; found again later', async () => {
  const env = world(), a = (await ask(env, '/owner/gift', ' Sam  Lee ')).found[0], b = (await ask(env, '/owner/gift', 'sam lee')).found[0], c = (await ask(env, '/owner/find', 'SAM LEE')).found[0], d = (await ask(env, '/owner/gift', 'kim')).found[0];
  assert.match(a.key, /^VOID1\./); assert.equal(a.key, b.key); assert.equal(a.key, c.key); assert.notEqual(a.key, d.key); assert.deepEqual([a.state, b.state], ['new', 'made before']);
  assert.equal(JSON.parse(Buffer.from(a.key.split('.')[1], 'base64url')).k, 'gift');
  for (const bad of ['', ' ', 'x', null, 'y'.repeat(101)]) assert.equal((await call(env, '/owner/gift', bad)).status, 400);
});
test('finds a one-time buyer, and shows no key after a refund', async () => {
  const env = world(); await handleStripeEvent({ type: 'checkout.session.completed', data: { object: { id: 'cs_test_owner0000001', mode: 'payment', amount_subtotal: 1500, currency: 'usd', payment_status: 'paid', payment_intent: 'pi_1', customer_details: { email: 'Once@B.c' } } } }, env);
  let [x] = (await ask(env, '/owner/find', 'once@b.c')).found; assert.equal(x.state, 'active'); assert.match(x.key, /^VOID1\./);
  await handleStripeEvent({ type: 'charge.refunded', data: { object: { payment_intent: 'pi_1', refunded: true } } }, env); [x] = (await ask(env, '/owner/find', 'once@b.c')).found; assert.deepEqual([x.state, x.key], ['refunded', null]);
});
test('finds a monthly buyer with a key that ends; an ended plan shows none', async () => {
  const env = world(), s = { id: 'sub_1', customer: 'cus_1', status: 'active', items: { data: [{ price: { id: 'p' }, current_period_start: now, current_period_end: now + 2592000 }] } }, stripe = async () => ({ ok: true, json: async () => s });
  await handleStripeEvent({ type: 'checkout.session.completed', data: { object: { id: 'cs_test_owner0000002', mode: 'subscription', payment_status: 'paid', subscription: 'sub_1', customer_details: { email: 'm@b.c' } } } }, env, stripe);
  let [x] = (await ask(env, '/owner/find', 'm@b.c')).found; assert.equal(x.what, 'Monthly'); assert.ok((await passIsOurs(SEED, x.key)).e > now);
  s.status = 'canceled'; s.ended_at = now; await handleStripeEvent({ type: 'customer.subscription.deleted', data: { object: s } }, env, stripe); [x] = (await ask(env, '/owner/find', 'm@b.c')).found; assert.deepEqual([x.state, x.key], ['ended', null]);
});
test('other sites cannot use it, and odd requests are refused', async () => {
  const env = world(), page = await worker.fetch(new Request('https://x/owner'), env); assert.equal(page.status, 200); assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/); assert.doesNotMatch(await page.text(), /NONCE|a-long-test/);
  assert.equal((await call(env, '/owner/find', 'sam')).headers.get('access-control-allow-origin'), null);
  assert.equal((await call(env, '/owner/find', 'sam', PW, { body: '{' })).status, 400); assert.equal((await call(env, '/owner/find', 'z'.repeat(2000))).status, 413); assert.equal((await call(env, '/owner/other', 'sam')).status, 404); assert.equal((await worker.fetch(new Request('https://x/owner/gift'), env)).status, 404);
  env.AGREEMENTS.get = async () => { throw new Error('down'); }; assert.equal((await call(env, '/owner/find', 'sam')).status, 503);
});
test('the Stripe check only looks, never shows the key, and says what is wrong', async () => {
  const real = globalThis.fetch, live = (k) => `${k}_${'live'}_`, KEY = `${live('rk')}madeUp`, full = { YEARLY_PRICE_ID: 'y', STRIPE_WEBHOOK_SECRET: 'w', STRIPE_API_KEY: KEY }; let asked = [], answer = () => 200;
  globalThis.fetch = async (url, o) => { asked.push([o.method, new URL(url).pathname]); return new Response('{}', { status: answer(url, o) }); };
  try {
    answer = (url, o) => (o.method === 'DELETE' ? 404 : 200);
    const good = await call(world(full), '/owner/check', ''), text = await good.text(); assert.equal(JSON.parse(text).ok, true); assert.ok(!text.includes(KEY));
    assert.deepEqual(asked.filter(([m]) => m !== 'GET'), [['DELETE', '/v1/subscriptions/sub_void_permission_check']]);
    answer = (url) => (/invoice_payments|DELETE/.test(url) ? 403 : 200); let r = await ask(world(full), '/owner/check', ''); assert.equal(r.ok, false); assert.ok(r.lines.includes('See which invoice a payment was for: not allowed')); assert.ok(r.lines.some((l) => /^Cancel a refunded plan: no clear answer/.test(l)));
    answer = () => 401; assert.equal((await ask(world(full), '/owner/check', '')).ok, false);
    answer = (url, o) => (o.method === 'DELETE' ? 404 : 200); r = await ask(world({ ...full, YEARLY_PRICE_ID: undefined }), '/owner/check', ''); assert.equal(r.ok, false); assert.ok(r.lines.includes('Yearly price: missing'));
    asked = []; for (const STRIPE_API_KEY of [undefined, `${live('sk')}madeUp`, `rk_${'test'}_madeUp`, `${live('rk')}with space`]) assert.equal((await ask(world({ ...full, STRIPE_API_KEY }), '/owner/check', '')).ok, false);
    assert.equal((await call(world(full), '/owner/check', '', 'wrong')).status, 401); assert.equal(asked.length, 0);
  } finally { globalThis.fetch = real; }
});
