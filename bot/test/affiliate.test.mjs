// Affiliates, with a pretend Stripe and a clock we can move. No network, no real keys, nobody real.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { handleStripeEvent } from '../src/purchase.js';
import { affiliateApi, codeOf, partnerDo, partners } from '../src/affiliate.js';
import { people } from '../src/admin.js';
import { store } from './store.mjs';

const DAY = 86400, T0 = 1_800_000_000, SITE = 'https://gethevoid.com';
async function world() {
  const w = { t: T0, subs: {}, invoices: [], charges: [], asked: 0 }; let n = 0;
  w.env = { ONE_TIME_CENTS: '1500', MONTHLY_PRICE_ID: 'price_month', YEARLY_PRICE_ID: 'price_year', MONTHLY_CENTS: '2000', YEARLY_CENTS: '19200', STRIPE_API_KEY: 'test-only', SIGNING_KEY: Buffer.alloc(32, 7).toString('base64'), AGREEMENTS: store(), TRIES: { limit: async () => ({ success: true }) } };
  w.now = () => w.t * 1000; w.m = w.env.AGREEMENTS.m;
  w.fetch = async (url, init) => {
    const u = new URL(url), list = (data) => ({ ok: true, json: async () => structuredClone({ data }) });
    if (u.hostname === 'api.cloudflare.com') w.cfAsked = JSON.parse(init.body).variables;
    if (u.hostname === 'api.cloudflare.com') return { status: 200, json: async () => w.cf };
    w.asked++; if (w.down) return { ok: false, status: 500 };
    if (u.pathname.endsWith('/invoice_payments')) { const pi = u.searchParams.get('payment[payment_intent]'); return list(w.invoices.filter((i) => i.pi === pi).map((invoice) => ({ invoice }))); }
    if (u.pathname.endsWith('/invoices')) return list(w.invoices.filter((i) => i.sub === u.searchParams.get('subscription')).reverse());
    if (u.pathname.endsWith('/charges')) return list(w.charges.filter((c) => c.customer === u.searchParams.get('customer')));
    const [, kind, id] = /v1\/(\w+)\/(\w+)/.exec(u.pathname), o = kind === 'charges' ? w.charges.find((c) => c.id === id) : w.subs[id]; return o ? { ok: true, json: async () => structuredClone(o) } : { ok: false, status: 404 };
  };
  w.say = (type, object) => handleStripeEvent({ type, data: { object } }, w.env, w.fetch, w.now);
  w.pay = (sub, { cents = 2000, tax = 150, year = false, ...more } = {}) => {
    const pi = `pi_${++n}`, s = w.subs[sub]; w.invoices.push({ id: `in_${n}`, pi, sub, created: w.t, currency: 'usd', amount_paid: cents + tax, total_excluding_tax: cents, subtotal: cents, status_transitions: { paid_at: w.t + 60 }, payments: { data: [{ payment: { payment_intent: pi } }] }, lines: { data: [{ pricing: { price_details: { price: year ? 'price_year' : 'price_month' } } }] }, parent: { subscription_details: { subscription: sub } }, ...more });
    const c = { id: `ch_${n}`, customer: s.customer, payment_intent: pi, paid: true, amount: cents + tax, amount_refunded: 0, disputed: false, created: w.t }; w.charges.push(c); return c;
  };
  w.buy = async (email, ref, { sub = `sub_${email[0]}`, year = false, ...pay } = {}) => {
    w.subs[sub] = { id: sub, status: 'active', customer: `cus_${sub}`, items: { data: [{ price: { id: year ? 'price_year' : 'price_month' }, current_period_start: w.t, current_period_end: w.t + (year ? 365 : 30) * DAY }] } };
    const charge = w.pay(sub, { year, ...(year ? { cents: 19200 } : {}), ...pay }); await w.say('checkout.session.completed', { id: `cs_test_${sub}`, mode: 'subscription', payment_status: 'paid', subscription: sub, client_reference_id: ref, customer_details: { email } }); return charge;
  };
  w.add = (code = 'mike', email = 'mike@example.com') => partnerDo({ do: 'add', code, name: 'Mike', email }, w.env, w.now);
  w.see = async (code = 'mike') => (await partners(w.env, {}, w.fetch, w.now)).partners.find((p) => p.code === code);
  w.api = async (path, body, headers = {}) => { const r = await affiliateApi(new Request(`https://x${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'cf-connecting-ip': '1.1.1.1', ...headers } }), w.env, path, w.fetch, w.now); return { status: r.status, origin: r.headers.get('access-control-allow-origin'), ...(await r.json()) }; };
  w.password = (await w.add()).password; return w;
}

test('monthly: 30% without tax, ready after 30 days, twelve payments and no more', async () => {
  const w = await world(); await w.buy('ann@b.c', 'mike'); let p = await w.see(); assert.deepEqual([p.customers, p.running, p.owed, p.waiting], [1, 1, 0, 600]);
  w.t += 31 * DAY; w.pay('sub_a'); p = await w.see(); assert.deepEqual([p.owed, p.waiting], [600, 600]);
  for (let i = 2; i < 15; i++) { w.t = T0 + i * 30.44 * DAY; w.pay('sub_a'); } w.t += 40 * DAY; p = await w.see(); assert.deepEqual([p.owed, p.waiting, p.lines.length], [7200, 0, 12]);
});
test('yearly: $57.60 once, not again when it renews', async () => {
  const w = await world(); await w.buy('ann@b.c', 'mike', { year: true }); w.t += 365 * DAY; w.pay('sub_a', { cents: 19200, year: true }); w.t += 40 * DAY; const p = await w.see(); assert.deepEqual([p.owed, p.lines.length, p.lines[0].plan], [5760, 1, 'Yearly']);
});
test('refunds and disputes take it back, also after it was paid out', async () => {
  const w = await world(), c = await w.buy('ann@b.c', 'mike'), d = await w.buy('bob@b.c', 'mike'); w.t += 31 * DAY; assert.equal((await w.see()).owed, 1200);
  assert.ok((await partnerDo({ do: 'paid', code: 'mike', cents: 1200 }, w.env, w.now)).payout); assert.deepEqual([(await w.see()).owed, (await w.see()).paid], [0, 1200]);
  c.amount_refunded = c.amount; w.t += 7200; let p = await w.see(); assert.equal(p.owed, -600); assert.deepEqual(p.lines.map((l) => l.state).sort(), ['ready', 'returned']);
  d.disputed = true; w.t += 7200; assert.equal((await w.see()).owed, -1200); w.m.set(`mwon:${d.id}`, '1'); w.t += 7200; assert.equal((await w.see()).owed, -600);
  c.amount_refunded = c.amount / 2; w.t += 7200; assert.equal((await w.see()).owed, -300, 'half back: half the share');
});
test('who gets the sale: only a real, running code, only new buyers, never yourself', async () => {
  const w = await world(), none = async (email, ref, sub) => { await w.buy(email, ref, { sub }); assert.equal(JSON.parse([...w.m].findLast(([k]) => k.startsWith('monthly:'))[1]).ref, undefined, `${email} ${ref}`); };
  await none('a@b.c', undefined, 'sub_1'); await none('b@b.c', 'nobody', 'sub_2'); await none('c@b.c', 'mike:x', 'sub_3'); await none('Mike@Example.com', 'mike', 'sub_4'); await none('a@b.c', 'mike', 'sub_5');
  w.m.set('email:old@b.c', 'VOID-AAAA-BBBB'); await none('old@b.c', 'mike', 'sub_6'); await partnerDo({ do: 'off', code: 'mike' }, w.env, w.now); await none('d@b.c', 'mike', 'sub_7'); assert.equal([...w.m.keys()].filter((k) => k.startsWith('asale:')).length, 0);
  await partnerDo({ do: 'on', code: 'mike' }, w.env, w.now); await w.buy('e@b.c', 'MIKE', { sub: 'sub_8' }); assert.equal((await w.see()).customers, 1, 'capital letters are fine');
});
test('a buyer who leaves and comes back stays with the first affiliate, on the same 12 months', async () => {
  const w = await world(); await w.add('zoe', 'zoe@example.com'); await w.buy('ann@b.c', 'mike'); w.t += 300 * DAY; await w.buy('ann@b.c', 'zoe', { sub: 'sub_again' }); w.t += 66 * DAY; w.pay('sub_again'); w.t += 40 * DAY;
  assert.equal((await w.see('zoe')).customers, 0); assert.equal((await w.see()).owed, 1200, 'the payment after 12 months does not count');
});
test('Stripe repeating a message changes nothing, and what was already worked out stays', async () => {
  const w = await world(); await w.buy('ann@b.c', 'mike'); await w.see(); const before = [...w.m].find(([k]) => k.startsWith('asale:'))[1];
  await w.say('checkout.session.completed', { id: 'cs_test_sub_a', mode: 'subscription', payment_status: 'paid', subscription: 'sub_a', client_reference_id: 'other', customer_details: { email: 'ann@b.c' } }); assert.equal([...w.m].find(([k]) => k.startsWith('asale:'))[1], before); assert.equal((await w.see()).customers, 1);
});
test('a late message: the 12 months still begin when the plan did, and the last days of them count', async () => {
  const w = await world(), say = w.say; let held; w.say = async (...a) => { held = a; }; await w.buy('ann@b.c', 'mike', { year: true }); w.subs.sub_a.start_date = T0; w.t += 20 * DAY; w.say = say; await w.say(...held); w.t = T0 + 365 * DAY; w.pay('sub_a', { cents: 19200, year: true }); w.t += 40 * DAY; assert.equal((await w.see()).lines.length, 1);
  const v = await world(); await v.buy('ann@b.c', 'mike'); v.t += 355 * DAY; await v.buy('ann@b.c', '', { sub: 'sub_back' }); assert.equal((await v.see()).lines.length, 2);
});
test('affiliate bookkeeping failing never holds up the buyer, and is made good when Stripe asks again', async () => {
  const w = await world(), put = w.env.AGREEMENTS.put; w.env.AGREEMENTS.put = async (k, v) => { if (k.startsWith('asale:')) throw new Error('storage'); return put(k, v); }; await assert.rejects(w.buy('ann@b.c', 'mike'), /storage/); assert.ok(w.m.get('msession:cs_test_sub_a')); assert.ok(w.m.get('memail:ann@b.c'));
  w.env.AGREEMENTS.put = put; await w.say('checkout.session.completed', { id: 'cs_test_sub_a', mode: 'subscription', payment_status: 'paid', subscription: 'sub_a', client_reference_id: 'mike', customer_details: { email: 'ann@b.c' } }); assert.equal((await w.see()).customers, 1);
});
test('odd payments are shown but not paid out; another currency counts our own price', async () => {
  const w = await world(); await w.buy('ann@b.c', 'mike', { payments: { data: [] } }); w.t += 31 * DAY; let p = await w.see(); assert.deepEqual([p.owed, p.waiting, p.lines[0].state], [0, 600, 'check']);
  await w.buy('bob@b.c', 'mike', { cents: 1850, currency: 'eur' }); await w.buy('cy@b.c', 'mike', { cents: 17700, currency: 'eur', year: true }); w.t += 31 * DAY; p = await w.see(); assert.equal(p.owed, 600 + 5760);
});
test('Stripe down: the last numbers stay and we say so; a new sale still shows', async () => {
  const w = await world(); await w.buy('ann@b.c', 'mike'); await w.see(); w.down = true; w.t += 31 * DAY; const r = await partners(w.env, {}, w.fetch, w.now); assert.equal(r.failed, true); assert.equal(r.partners[0].owed, 600);
  const v = await world(); await v.buy('ann@b.c', 'mike'); v.down = true; assert.deepEqual((await v.see()).lines.map((l) => l.state), ['new']);
});
test('many sales: twelve are asked about at a time, and none is forgotten', async () => {
  const w = await world(); for (let i = 0; i < 30; i++) await w.buy(`p${i}@b.c`, 'mike', { sub: `sub_${i}` }); const round = async () => { const at = []; let from = 0; do { w.asked = 0; ({ next: from } = await partners(w.env, { from }, w.fetch, w.now)); at.push(from); assert.ok(w.asked <= 24); } while (from); return at; };
  assert.deepEqual(await round(), [12, 24, null]); assert.equal((await partners(w.env, { ask: false })).partners[0].waiting, 30 * 600);
  let puts = 0; const put = w.env.AGREEMENTS.put; w.env.AGREEMENTS.put = async (k, v) => { puts++; return put(k, v); }; for (let i = 0; i < 10; i++) { w.t += 7200; await round(); } assert.equal(puts, 0, 'looking ten times a day writes nothing'); w.t += 86400; await round(); assert.equal(puts, 30);
});
test('signing in: the right pair works, the password forgives capitals and dashes, everything else is refused the same way', async () => {
  const w = await world(); assert.match(w.password, /^[2-9a-z]{4}(-[2-9a-z]{4}){3}$/); assert.ok(![...w.m.values()].some((v) => String(v).includes(w.password)), 'the password itself is not kept');
  const r = await w.api('/affiliate/in', { code: ' Mike ', password: ` ${w.password.toUpperCase().replaceAll('-', ' ')} ` }); assert.equal(r.status, 200); assert.equal(r.origin, SITE);
  for (const [code, password] of [['mike', 'x'], ['nobody', w.password], ['mike', ''], ['mike', null], ['mike', [w.password]], ['', ''], [null, null], ['mike:x', w.password], ['__proto__', 'x']]) { const x = await w.api('/affiliate/in', { code, password }); assert.equal(x.status, 401); assert.equal(x.error, 'That code and password don’t match.'); assert.equal(x.pass, undefined); }
});
test('a pass: only for its owner, for 30 days, and gone after a new password', async () => {
  const w = await world(); const zoe = await w.add('zoe', 'zoe@example.com'), { pass } = await w.api('/affiliate/in', { code: 'mike', password: w.password }); assert.equal((await w.api('/affiliate/data', { pass })).code, 'mike');
  const [c, t, sig] = pass.split('.'); for (const bad of [`zoe.${t}.${sig}`, `${c}.${Number(t) + 1}.${sig}`, `${c}.${t}.${sig.slice(0, -1)}`, `${c}.${t}`, c, '', null, {}, `Mike.${t}.${sig}`]) assert.equal((await w.api('/affiliate/data', { pass: bad })).status, 401, String(bad));
  w.t += 31 * DAY; assert.equal((await w.api('/affiliate/data', { pass })).status, 401); w.t -= 31 * DAY; assert.equal((await w.api('/affiliate/data', { pass })).status, 200);
  const fresh = await partnerDo({ do: 'password', code: 'mike' }, w.env, w.now); assert.equal((await w.api('/affiliate/data', { pass })).status, 401); assert.equal((await w.api('/affiliate/in', { code: 'mike', password: w.password })).status, 401); assert.equal((await w.api('/affiliate/in', { code: 'mike', password: fresh.password })).status, 200); assert.equal((await w.api('/affiliate/in', { code: 'zoe', password: zoe.password })).status, 200);
});
test('an affiliate sees their own numbers and nothing about the buyers or other affiliates', async () => {
  const w = await world(); await w.add('zoe', 'zoe@example.com'); await w.buy('ann@b.c', 'mike'); await w.buy('secret@b.c', 'zoe'); await partnerDo({ do: 'paid', code: 'zoe', cents: 999 }, w.env, w.now);
  const { pass } = await w.api('/affiliate/in', { code: 'mike', password: w.password }), d = await w.api('/affiliate/data', { pass }), text = JSON.stringify(d); assert.deepEqual([d.customers, d.waiting, d.paid, d.payouts.length], [1, 600, 0, 0]); assert.doesNotMatch(text, /@|sub_|cus_|zoe|"uid"|\b9\d{19}\b/i); assert.deepEqual(Object.keys(d.lines[0]).sort(), ['at', 'cut', 'plan', 'ready', 'state']);
});
test('too many tries or looks are slowed down, before any password is checked', async () => {
  const w = await world(), { pass } = await w.api('/affiliate/in', { code: 'mike', password: w.password }); w.env.TRIES = { limit: async () => ({ success: false }) }; assert.equal((await w.api('/affiliate/in', { code: 'mike', password: w.password })).status, 429); assert.equal((await w.api('/affiliate/data', { pass })).status, 429);
  delete w.env.TRIES; assert.equal((await w.api('/affiliate/in', { code: 'mike', password: w.password })).status, 503);
});
test('the address on the service: only these two, only posted, long text refused', async () => {
  const w = await world(), go = async (path, o) => (await worker.fetch(new Request(`https://x${path}`, o), w.env)).status; assert.equal(await go('/affiliate/data'), 404); assert.equal(await go('/affiliate/all', { method: 'POST', body: '{}' }), 404); assert.equal(await go('/affiliate/in', { method: 'POST', body: 'x'.repeat(1001) }), 413); assert.equal(await go('/affiliate/in', { method: 'POST', body: 'null' }), 400);
  for (const [path, body] of [['/admin/partners', '{}'], ['/admin/partner', '{"do":"add"}']]) { const env = { ...w.env, OWNER_PASSWORD: 'x'.repeat(24) }; assert.equal((await worker.fetch(new Request(`https://x${path}`, { method: 'POST', body, headers: { origin: 'https://x' } }), env)).status, 401); }
});
test('adding someone: bad input and taken codes are refused, and a taken code keeps its password', async () => {
  const w = await world(), add = (b) => partnerDo({ do: 'add', code: 'sam', name: 'Sam', email: 'sam@b.c', ...b }, w.env, w.now); for (const b of [{ code: 'a' }, { code: 'a b' }, { code: 'x'.repeat(21) }, { code: '-ab' }, { name: ' ' }, { email: 'nope' }, { email: 'a@b' }]) assert.ok((await add(b)).error, JSON.stringify(b));
  assert.match((await add({ code: 'MIKE' })).error, /taken by Mike/); assert.equal((await w.api('/affiliate/in', { code: 'mike', password: w.password })).status, 200); assert.equal((await add({})).partner.link, `${SITE}/go/sam`); for (const c of [null, {}, '../x', 'a:b', 'é12']) assert.equal(codeOf(c), null);
});
test('payouts: whole cents only, and a mistake can be removed', async () => {
  const w = await world(); for (const cents of [0, -5, 1.5, '600', null, 1e9]) assert.ok((await partnerDo({ do: 'paid', code: 'mike', cents }, w.env, w.now)).error); const { payout } = await partnerDo({ do: 'paid', code: 'mike', cents: 600 }, w.env, w.now); assert.equal((await w.see()).paid, 600); await partnerDo({ do: 'unpaid', code: 'mike', id: payout.id }, w.env, w.now); assert.equal((await w.see()).paid, 0);
  assert.ok((await partnerDo({ do: 'unpaid', code: 'mike', id: '1:monthly' }, w.env, w.now)).error); assert.ok((await partnerDo({ do: 'paid', code: 'nobody', cents: 5 }, w.env, w.now)).error);
});
test('link clicks come from Cloudflare; without it they are simply unknown', async () => {
  const w = await world(); assert.equal((await w.see()).clicks, null); Object.assign(w.env, { CF_ANALYTICS_TOKEN: 't', CF_ACCOUNT_ID: 'a' }); w.cf = { data: { viewer: { accounts: [{ links: [{ count: 40, dimensions: { requestPath: '/go/mike' } }, { count: 2, dimensions: { requestPath: '/go/mike/' } }] }] } } }; assert.equal((await w.see()).clicks, 42); const span = w.now() - Date.parse(w.cfAsked.from); assert.ok(span >= 6 * DAY * 1000 && span < 7 * DAY * 1000 && w.cfAsked.from.endsWith('T00:00:00.000Z'), 'only the 7 days Cloudflare counts exactly'); w.cf = { errors: [{ message: 'no' }] }; assert.equal((await w.see()).clicks, null);
});
test('the owner sees who sent a buyer', async () => { const w = await world(); await w.buy('ann@b.c', 'mike'); assert.equal((await people(w.env, w.now)).people[0].has[0].ref, 'mike'); assert.equal((await w.see()).lines[0].who, 'ann@b.c'); });
