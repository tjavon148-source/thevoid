// A pretend Stripe with a clock we can move. No network, no real keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import worker from '../src/worker.js';
import { handleStripeEvent, codeForSession, claimCode, lookupByEmail } from '../src/purchase.js';
import { renewPass, standing } from '../src/monthly.js';
import { passIsOurs, signKey, signPass } from '../src/license.js';

const DAY = 86400, T0 = 1_800_000_000, SEED = Buffer.alloc(32, 7).toString('base64');
const kv = () => { const m = new Map(); return { m, put: async (k, v) => m.set(k, v), get: async (k) => m.get(k) ?? null }; };
function world({ newApi = true } = {}) {
  const w = { t: T0, down: false, calls: 0, subs: {}, charges: {}, bills: [], cancelled: [] };
  w.env = { ONE_TIME_CENTS: '1500', MONTHLY_PRICE_ID: 'price_month', STRIPE_API_KEY: 'test-only', SIGNING_KEY: SEED, AGREEMENTS: kv() };
  w.now = () => w.t * 1000;
  w.fetch = async (url, { method = 'GET' } = {}) => { w.calls++; if (w.down) return { ok: false, status: 500 }; w.asking?.(url, method);
    const u = new URL(url), list = (data) => ({ ok: true, json: async () => structuredClone({ data }) });
    if (u.pathname.endsWith('/invoice_payments')) return list(w.bills.filter((b) => b.pi === u.searchParams.get('payment[payment_intent]')).map((invoice) => ({ invoice })));
    if (u.pathname.endsWith('/invoices')) return list(w.bills.filter((b) => b.sub === u.searchParams.get('subscription')).reverse());
    const [, kind, id] = /v1\/(\w+)\/(\w+)(\?.*)?$/.exec(url), o = w[kind === 'charges' ? 'charges' : 'subs'][id];
    if (method === 'DELETE') { if (w.readOnly) return { ok: false, status: 403 }; if (o.status === 'canceled') return { ok: false, status: 404 }; w.cancelled.push(id); Object.assign(o, { status: 'canceled', ended_at: w.t }); }
    return o ? { ok: true, json: async () => structuredClone(o) } : { ok: false, status: 404 }; };
  const period = (s, start) => { const p = { current_period_start: start, current_period_end: start + 30 * DAY }; if (newApi) Object.assign(s.items.data[0], p); else Object.assign(s, p); };
  w.sub = (id = 'sub_1', price = 'price_month') => { const s = { id, status: 'active', customer: `cus_${id}`, cancel_at_period_end: false, cancel_at: null, items: { data: [{ price: { id: price } }] } }; period(s, w.t); w.subs[id] = s; return s; };
  w.renew = (s, paid = true) => { period(s, w.t); s.status = paid ? 'active' : 'past_due'; };
  w.bill = (s, pi, { at = w.t, amount = 2000 } = {}) => { w.bills.push({ id: `in_${pi}`, pi, sub: s.id, amount_paid: amount, parent: { subscription_details: { subscription: s.id } } }); return { id: `ch_${pi}`, customer: s.customer, payment_intent: pi, created: at, refunded: true }; };
  w.say = (type, object) => handleStripeEvent({ type, data: { object } }, w.env, w.fetch, w.now);
  w.buy = (id = 'sub_1', session = 'cs_test_monthly00001') => w.say('checkout.session.completed', { id: session, mode: 'subscription', payment_status: 'paid', payment_intent: null, subscription: id, customer_details: { email: 'Buyer@Example.com' } });
  w.key = async (session = 'cs_test_monthly00001') => (await codeForSession(session, w.env)).key;
  w.check = async (key) => { const r = await renewPass(key, w.env, w.fetch, w.now); return r.status === 200 ? { ...(await passIsOurs(SEED, r.body.key)), key: r.body.key } : r; };
  return w;
}

for (const newApi of [true, false]) test(`buy, renew, cancel, end (${newApi ? 'new' : 'old'} Stripe dates)`, async () => {
  const w = world({ newApi }), s = w.sub();
  assert.equal(await w.buy(), 'monthly started');
  const r = await codeForSession('cs_test_monthly00001', w.env); assert.equal(r.status, 'ready'); assert.equal(r.code, null); assert.match(r.key, /^VOID2\./);
  let p = await w.check(r.key); assert.deepEqual([p.s, p.p, p.e], ['active', T0 + 30 * DAY, T0 + 44 * DAY]); assert.match(p.u, /^9\d{19}$/);
  w.t += 30 * DAY; w.renew(s); await w.say('customer.subscription.updated', s);
  p = await w.check(p.key); assert.equal(p.p, T0 + 60 * DAY);
  s.cancel_at_period_end = true; await w.say('customer.subscription.updated', s);
  p = await w.check(p.key); assert.deepEqual([p.s, p.e], ['ending', T0 + 60 * DAY], 'keeps what was paid for, not longer');
  s.cancel_at_period_end = false; w.t += 100; p = await w.check(p.key); assert.equal(p.s, 'active', 'changed their mind, and that message was lost');
  s.status = 'canceled'; s.ended_at = w.t; await w.say('customer.subscription.deleted', s);
  p = await w.check(p.key); assert.equal(p.s, 'ended'); assert.ok(p.e <= w.t);
  assert.equal((await codeForSession('cs_test_monthly00001', w.env)).status, 'ended');
});
test('failed payment: two weeks more from the unpaid day, then back at once when the card works', async () => {
  const w = world(), s = w.sub(); await w.buy(); const key = await w.key();
  w.t += 30 * DAY; const due = w.t; w.renew(s, false); await w.say('customer.subscription.updated', s);
  let p = await w.check(key); assert.deepEqual([p.s, p.p, p.e], ['late', due, due + 14 * DAY]);
  w.t += 15 * DAY; p = await w.check(key); assert.ok(p.e < w.t, 'over');
  s.status = 'active'; w.t += 90;      // paid now, and Stripe's message never arrives
  p = await w.check(key); assert.equal(p.s, 'active');
});
test('refund ends this month only; an old refund changes nothing; a new paid month brings it back', async () => {
  const w = world(), s = w.sub(); await w.buy(); const key = await w.key(), ch = { id: 'ch_1', customer: s.customer, created: T0 - 5, refunded: true };
  assert.equal(await w.say('charge.refunded', { ...ch, refunded: false }), 'ignored: partial refund');
  assert.equal(await w.say('charge.refunded', ch), 'monthly ended, not cancelled at Stripe', 'Stripe does not say which payment it was'); assert.deepEqual(w.cancelled, []); assert.equal((await w.check(key)).s, 'ended');
  await w.say('customer.subscription.updated', s); assert.equal((await w.check(key)).s, 'ended', 'a later message does not undo the refund');
  w.t += 30 * DAY; w.renew(s); await w.say('customer.subscription.updated', s); assert.equal((await w.check(key)).s, 'active', 'they were billed again, so it works again');
  assert.equal(await w.say('charge.refunded', ch), 'monthly active, not cancelled at Stripe', 'last month refunded late');
});
test('dispute ends it, winning the dispute brings it back', async () => {
  const w = world(), s = w.sub(); await w.buy(); w.charges.ch_1 = { id: 'ch_1', customer: s.customer, created: T0 + 5 };
  assert.equal(await w.say('charge.dispute.created', { charge: 'ch_1', created: T0 + 999, payment_intent: 'pi_sub' }), 'monthly ended');
  assert.match(await w.say('charge.dispute.closed', { charge: 'ch_1', status: 'lost' }), /^ignored/);
  assert.equal(await w.say('charge.dispute.closed', { charge: 'ch_1', status: 'won' }), 'monthly active');
});
test('a won dispute stays won when its first message comes last', async () => {
  const w = world(), s = w.sub(); await w.buy(); const key = await w.key(); w.charges.ch_1 = { id: 'ch_1', customer: s.customer, created: T0 + 5 };
  await w.say('charge.dispute.closed', { charge: 'ch_1', status: 'won' }); assert.match(await w.say('charge.dispute.created', { charge: 'ch_1' }), /already won/); assert.equal((await w.check(key)).s, 'active');
});
test('two plans on one customer: a refund ends the one it paid for', async () => {
  const w = world(), a = w.sub('sub_1'); await w.buy(); w.t += 10 * DAY; const b = w.sub('sub_2'); b.customer = a.customer; await w.buy('sub_2', 'cs_test_monthly00002'); const ka = await w.key(), kb = await w.key('cs_test_monthly00002');
  await w.say('charge.refunded', { customer: a.customer, refunded: true, created: T0 + 5 }); assert.deepEqual([(await w.check(ka)).s, (await w.check(kb)).s], ['ended', 'active']);
  await w.say('charge.refunded', { customer: a.customer, refunded: true, created: T0 + 10 * DAY + 5 }); assert.equal((await w.check(kb)).s, 'ended');
});
test('messages in any order, repeated or missing, end in the same place', async () => {
  for (let run = 0; run < 40; run++) {
    const w = world(), s = w.sub(), late = []; let rnd = run * 7919 + 1; const r = () => (rnd = (rnd * 48271) % 2147483647) / 2147483647;
    await w.buy(); const key = await w.key();
    for (let m = 1; m <= 12; m++) { w.t = T0 + m * 30 * DAY; w.renew(s, r() > .2); late.push(structuredClone(s)); if (r() > .5) await w.buy(); while (late.length && r() > .4) { const x = late.splice(Math.floor(r() * late.length), 1)[0]; if (r() > .1) await w.say('customer.subscription.updated', x); } }
    w.t += DAY; const p = await w.check(key), want = standing(s, 0, w.t); assert.deepEqual([p.s, p.p, p.e], [want.state, want.paid, want.stops]);
    assert.equal([...w.env.AGREEMENTS.m.keys()].filter((k) => k.startsWith('monthly:')).length, 1);
  }
});
test('Stripe down: the last known answer stays, and a purchase message is asked for again', async () => {
  const w = world(); w.sub(); await w.buy(); const key = await w.key(); w.t += 2 * DAY; w.down = true;
  const p = await w.check(key); assert.equal(p.s, 'active'); assert.equal(p.e, T0 + 44 * DAY);
  await assert.rejects(w.buy('sub_1', 'cs_test_other000001'));
});
test('Stripe is asked about once a day, not on every check', async () => {
  const w = world(); w.sub(); await w.buy(); const key = await w.key(), n = w.calls;
  for (let i = 0; i < 10; i++) { w.t += 60; await w.check(key); } assert.equal(w.calls, n);
  w.t += 21 * 3600; await w.check(key); assert.equal(w.calls, n + 1);
});
test('wrong product, unpaid, forged, foreign and permanent keys get nothing', async () => {
  const w = world(); w.sub('sub_x', 'price_other');
  assert.equal(await w.buy('sub_x'), 'ignored: another product'); assert.equal((await codeForSession('cs_test_monthly00001', w.env)).status, 'pending');
  assert.equal(await w.say('checkout.session.completed', { id: 'cs_test_unpaid00001', mode: 'subscription', payment_status: 'unpaid', subscription: 'sub_x' }), 'ignored: not paid');
  assert.equal(await w.say('customer.subscription.updated', { id: 'sub_unknown' }), 'ignored: unknown subscription');
  const n = w.calls, mine = { u: '9'.repeat(20), s: 'active', p: T0, e: T0, t: T0 };
  const other = await signPass(Buffer.alloc(32, 8).toString('base64'), mine), good = await signPass(SEED, mine), [a, b, c] = good.split('.');
  const bent = `${a}.${Buffer.from(Buffer.from(b, 'base64url').toString().replace('active', 'ending')).toString('base64url')}.${c}`;
  for (const k of ['', 'x', other, bent, await signKey(SEED, '9'.repeat(20)), good.slice(0, -1)]) assert.equal((await renewPass(k, w.env, w.fetch, w.now)).status, 400, k);
  assert.equal((await renewPass(good, w.env, w.fetch, w.now)).status, 404); assert.equal(w.calls, n, 'Stripe is never asked');
});
test('the $15 purchase still works exactly as before, next to a monthly one from the same person', async () => {
  const w = world(); w.sub(); await w.buy();
  assert.match(await w.say('checkout.session.completed', { id: 'cs_test_once0000001', mode: 'payment', amount_subtotal: 1500, currency: 'usd', payment_status: 'paid', payment_intent: 'pi_1', customer_details: { email: 'buyer@example.com' } }), /^created VOID-/);
  const r = await codeForSession('cs_test_once0000001', w.env); assert.match(r.key, /^VOID1\./); assert.match(r.code, /^VOID-/); assert.equal(r.monthly, undefined);
  const found = await lookupByEmail('Buyer@example.com', w.env); assert.match(found, /unclaimed/); assert.match(found, /Monthly plan: \*\*active\*\*/);
  assert.match(await w.say('charge.dispute.created', { charge: 'ch_9', payment_intent: 'pi_1' }), /^revoked/);
  assert.equal((await w.check(await w.key())).s, 'active');
});
test('the address the Journal calls: answers, never cached, long text refused, nothing else changed', async () => {
  const w = world(); w.sub(); await w.buy(); const key = await w.key(); const post = (body, h = {}) => worker.fetch(new Request('https://x/pass', { method: 'POST', body, headers: h }), w.env);
  w.env.STRIPE_API_KEY = ''; const e = console.error; console.error = () => {}; const r = await post(key); console.error = e;
  assert.equal(r.status, 200); assert.equal(r.headers.get('access-control-allow-origin'), '*'); assert.equal(r.headers.get('cache-control'), 'no-store'); assert.deepEqual(Object.keys(await r.json()), ['key']);
  assert.equal((await post('nope')).status, 400); assert.equal((await post('x', { 'content-length': '5000' })).status, 413);
  assert.equal((await worker.fetch(new Request('https://x/pass'), w.env)).status, 200);
});

test('a payment method that clears later starts the plan when the money is there', async () => {
  const w = world(), sub = w.sub(), o = { id: 'cs_test_slow00000001', mode: 'subscription', subscription: sub.id, customer_details: { email: 'slow@b.c' } };
  await w.say('checkout.session.completed', { ...o, payment_status: 'unpaid' }); assert.equal((await codeForSession(o.id, w.env)).status, 'pending');
  await w.say('checkout.session.async_payment_succeeded', { ...o, payment_status: 'paid' }); assert.equal((await codeForSession(o.id, w.env)).status, 'ready');
});

test('the yearly plan: a whole year, two weeks more offline, then the same rules', async () => {
  const w = world(); w.env.YEARLY_PRICE_ID = 'price_year'; const s = w.sub('sub_y', 'price_year'), span = (start, days = 365) => Object.assign(s.items.data[0], { current_period_start: start, current_period_end: start + days * DAY }); span(T0);
  assert.equal(await w.buy('sub_y'), 'monthly started'); let p = await w.check(await w.key()); assert.deepEqual([p.s, p.p, p.e], ['active', T0 + 365 * DAY, T0 + 379 * DAY]); assert.match(await lookupByEmail('Buyer@Example.com', w.env), /Yearly plan/i);
  w.t += 200 * DAY; p = await w.check(p.key); assert.equal(p.s, 'active');
  w.t = T0 + 365 * DAY; span(w.t); s.status = 'past_due'; await w.say('customer.subscription.updated', s); p = await w.check(p.key); assert.deepEqual([p.s, p.e], ['late', w.t + 14 * DAY]);
  s.status = 'active'; await w.say('customer.subscription.updated', s); w.t += 40 * DAY; await w.say('charge.refunded', { customer: s.customer, refunded: true, created: T0 + 365 * DAY }); p = await w.check(p.key); assert.equal(p.s, 'ended', 'this year refunded, 40 days in');
});
test('switching from monthly to yearly keeps the same key number and moves the date', async () => {
  const w = world(); w.env.YEARLY_PRICE_ID = 'price_year'; const s = w.sub(); await w.buy(); const a = await w.check(await w.key());
  w.t += 10 * DAY; s.items.data[0] = { price: { id: 'price_year' }, current_period_start: w.t, current_period_end: w.t + 365 * DAY }; await w.say('customer.subscription.updated', s); const b = await w.check(a.key); assert.equal(b.u, a.u); assert.equal(b.p, w.t + 365 * DAY);
});
test('without a yearly price set, only the monthly one is accepted', async () => {
  const w = world(); w.sub('sub_z', 'price_year'); assert.match(await w.buy('sub_z'), /another product/); w.sub('sub_n', undefined); w.subs.sub_n.items.data[0].price = {}; assert.match(await w.buy('sub_n', 'cs_test_monthly00009'), /another product/);
});
test('refunding the newest payment cancels the plan at Stripe, so nobody is billed again', async () => {
  const w = world(), s = w.sub(); await w.buy(); const key = await w.key(), ch = w.bill(s, 'pi_1');
  assert.equal(await w.say('charge.refunded', { ...ch, refunded: false }), 'ignored: partial refund'); assert.deepEqual(w.cancelled, []);
  assert.equal(await w.say('charge.refunded', ch), 'monthly ended and cancelled'); assert.deepEqual(w.cancelled, ['sub_1']); assert.equal((await w.check(key)).s, 'ended');
  assert.equal(await w.say('charge.refunded', ch), 'monthly ended and cancelled', 'the same message twice'); assert.deepEqual(w.cancelled, ['sub_1']);
});
test('refunding an old month does not cancel or end the plan', async () => {
  const w = world(), s = w.sub(); await w.buy(); const key = await w.key(), old = w.bill(s, 'pi_1');
  w.t += 30 * DAY; w.renew(s); w.bill(s, 'pi_2'); await w.say('customer.subscription.updated', s);
  await w.say('charge.refunded', old); assert.deepEqual(w.cancelled, []); assert.equal((await w.check(key)).s, 'active');
});
test('switched to yearly: the first month going back does not end the year, the year going back does', async () => {
  const w = world(); w.env.YEARLY_PRICE_ID = 'price_year'; const s = w.sub(); await w.buy(); const key = await w.key(), month = w.bill(s, 'pi_month');
  w.t += 10 * DAY; s.items.data[0].price.id = 'price_year'; s.items.data[0].current_period_end = T0 + 365 * DAY; const year = w.bill(s, 'pi_year'); await w.say('customer.subscription.updated', s);      // Stripe keeps the first day
  await w.say('charge.refunded', month); assert.equal((await w.check(key)).s, 'active'); assert.deepEqual(w.cancelled, []);
  w.charges.ch_m = { ...month, id: 'ch_m' }; await w.say('charge.dispute.created', { charge: 'ch_m' }); assert.equal((await w.check(key)).s, 'active', 'a dispute of that month neither');
  assert.equal(await w.say('charge.refunded', year), 'monthly ended and cancelled'); assert.equal((await w.check(key)).s, 'ended');
});
test('cancelling fails: access has ended, and Stripe sends the message again until it works', async () => {
  const w = world(), s = w.sub(); await w.buy(); const key = await w.key(), ch = w.bill(s, 'pi_1'); w.readOnly = true;
  await assert.rejects(w.say('charge.refunded', ch), /403/); assert.equal((await w.check(key)).s, 'ended');
  w.readOnly = false; assert.equal(await w.say('charge.refunded', ch), 'monthly ended and cancelled');
});
test('two plans on one customer: only the refunded one is cancelled; a dispute cancels nothing', async () => {
  const w = world(), a = w.sub('sub_a'), b = w.sub('sub_b'); b.customer = a.customer; await w.buy('sub_a', 'cs_test_monthly0000a'); const pa = w.bill(a, 'pi_a');
  w.t += 60; Object.assign(b.items.data[0], { current_period_start: w.t, current_period_end: w.t + 30 * DAY }); await w.buy('sub_b', 'cs_test_monthly0000b'); const pb = w.bill(b, 'pi_b');
  w.charges.ch_a = { ...pa, id: 'ch_a' }; assert.equal(await w.say('charge.dispute.created', { charge: 'ch_a' }), 'monthly ended'); assert.deepEqual(w.cancelled, []);
  assert.equal(await w.say('charge.refunded', pb), 'monthly ended and cancelled'); assert.deepEqual(w.cancelled, ['sub_b']);
});
test('two plans, one switched to yearly: the payment itself decides which plan ends, not the date', async () => {
  const w = world(), a = w.sub('sub_a'), b = w.sub('sub_b'); b.customer = a.customer; await w.buy('sub_a', 'cs_test_monthly0000a'); w.bill(a, 'pi_a1');
  w.t += 10 * DAY; const year = w.bill(a, 'pi_a2'); w.t += 2 * DAY; Object.assign(b.items.data[0], { current_period_start: w.t, current_period_end: w.t + 30 * DAY }); await w.buy('sub_b', 'cs_test_monthly0000b'); w.bill(b, 'pi_b');
  assert.equal(await w.say('charge.refunded', year), 'monthly ended and cancelled'); assert.deepEqual(w.cancelled, ['sub_a']);
});
test('two copies of one refund at the same moment: cancelled once, no error', async () => {
  const w = world(), s = w.sub(); await w.buy(); const ch = w.bill(s, 'pi_1');
  assert.deepEqual(await Promise.all([w.say('charge.refunded', ch), w.say('charge.refunded', ch)]), ['monthly ended and cancelled', 'monthly ended and cancelled']); assert.deepEqual(w.cancelled, ['sub_1']);
});
test('two plans started a minute apart: the old month of the switched one touches neither', async () => {
  const w = world(), b = w.sub('sub_b'); await w.buy('sub_b', 'cs_test_monthly0000b'); w.bill(b, 'pi_b'); w.t += 60; const a = w.sub('sub_a'); a.customer = b.customer; await w.buy('sub_a', 'cs_test_monthly0000a'); const old = w.bill(a, 'pi_a1', { at: T0 + 5 }); w.t += 10 * DAY; w.bill(a, 'pi_a2');
  assert.match(await w.say('charge.refunded', old), /^ignored/); assert.deepEqual(w.cancelled, []);
  for (const n of ['a', 'b']) assert.equal((await w.check(await w.key(`cs_test_monthly0000${n}`))).s, 'active');
});
test('a bill of nothing after the payment does not hide it; a refund while the next month is unpaid stops the retries', async () => {
  const w = world(), s = w.sub(); await w.buy(); const key = await w.key(), ch = w.bill(s, 'pi_1'); w.bill(s, 'pi_none', { amount: 0 });
  w.t += 30 * DAY; w.renew(s, false); await w.say('customer.subscription.updated', s); assert.equal((await w.check(key)).s, 'late');
  assert.equal(await w.say('charge.refunded', ch), 'monthly ended and cancelled'); assert.equal((await w.check(key)).s, 'ended');
});
test('a payment for some other product, or of someone unknown, is left alone', async () => {
  const w = world(), s = w.sub(); await w.buy(); const other = w.sub('sub_other', 'price_other'); other.customer = s.customer;
  assert.equal(await w.say('charge.refunded', w.bill(other, 'pi_o')), 'ignored: unknown payment'); assert.deepEqual(w.cancelled, []);
  delete w.env.STRIPE_API_KEY; assert.equal(await w.say('charge.refunded', { customer: 'cus_unknown', payment_intent: 'pi_x', created: T0, refunded: true }), 'ignored: unknown payment', 'needs no Stripe key');
});
test('nothing is asked of Stripe between finding the newest payment and cancelling', async () => {
  const w = world(), s = w.sub(); await w.buy(); const ch = w.bill(s, 'pi_1'), seen = []; w.asking = (url, method) => seen.push(`${method} ${new URL(url).pathname.split('/')[2]}`);
  await w.say('charge.refunded', ch); assert.deepEqual(seen.slice(0, 3), ['GET invoice_payments', 'GET invoices', 'DELETE subscriptions']);
});
