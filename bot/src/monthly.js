// The Journal by the month or by the year. Both are called "monthly" in this code; only the price and the dates differ. Stripe is the truth: its messages are only a nudge to look at the subscription again, so late,
// repeated or shuffled messages can't matter. Records live in KV (binding AGREEMENTS):
//   monthly:<uid> the record · mcut:<uid> when a refunded or disputed payment was made, on its own so two messages at once can't undo it · msub:<subscription> · msession:<checkout> · memail:<email>  all point to a uid
//   mcus:<customer> the uids of everything that customer has, with commas between · mwon:<charge> a dispute the bank decided for us
// Needs MONTHLY_PRICE_ID, YEARLY_PRICE_ID (optional: without it only monthly is sold) and the secret STRIPE_API_KEY (a restricted key: WRITE subscriptions, so a refunded plan can be cancelled, and READ charges and invoices. Nothing else).
import { signPass, passIsOurs } from './license.js';
import { noteSale, saleFor } from './affiliate.js';

const DAY = 86400, GRACE = 14 * DAY, STALE = 20 * 3600;
const getJson = async (kv, k) => { const v = await kv.get(k); return v ? JSON.parse(v) : null; };
const idOf = (x) => (typeof x === 'string' ? x : x?.id) || null;

async function stripeGet(env, path, fetchFn, { method = 'GET', version } = {}) {
  if (!env.STRIPE_API_KEY) throw new Error('STRIPE_API_KEY is not set');
  const res = await fetchFn(`https://api.stripe.com/v1/${path}`, { method, headers: { authorization: `Bearer ${env.STRIPE_API_KEY}`, ...(version ? { 'stripe-version': version } : {}) } });
  if (!res.ok) throw new Error(`Stripe said ${res.status}`);
  return res.json();
}

/** One subscription always gets the same number, so a repeated message can never make a second buyer. 20 digits starting with 9: never a Discord id. */
export async function uidFor(subId) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`void-monthly:${subId}`)));
  return '9' + [...b.slice(0, 19)].map((x) => x % 10).join('');
}

/** What a subscription is worth right now. `cut` is when a payment that was later refunded or disputed was made. All times in seconds. */
export function standing(sub, cut, now) {
  const item = sub.items?.data?.[0] || {}, start = item.current_period_start ?? sub.current_period_start, end = item.current_period_end ?? sub.current_period_end;
  if (!start || !end) throw new Error('subscription without a period');
  if (cut && cut >= start - DAY) return { state: 'ended', paid: Math.min(cut, now), stops: now, start };      // the payment for this month or year went back
  if (sub.status === 'active' || sub.status === 'trialing') {
    const last = sub.cancel_at_period_end ? end : sub.cancel_at;
    if (last && last <= end) return { state: 'ending', paid: last, stops: last, start };
    return { state: 'active', paid: end, stops: end + GRACE, start };                      // works two weeks past the paid time, for people who are offline
  }
  if (sub.status === 'past_due') return { state: 'late', paid: start, stops: start + GRACE, start };   // Stripe already moved the period on, so the unpaid time began at `start`
  const over = Math.min(sub.ended_at || now, now);
  return { state: 'ended', paid: over, stops: over, start };
}

/** 'month' or 'year' for our two prices, null for any other product. */
const everyOf = (sub, env) => { const ids = (sub.items?.data || []).map((i) => i.price?.id); return env.YEARLY_PRICE_ID && ids.includes(env.YEARLY_PRICE_ID) ? 'year' : ids.includes(env.MONTHLY_PRICE_ID) ? 'month' : null; };
export const planName = (rec) => (rec.every === 'year' ? 'Yearly' : 'Monthly');

const save = (kv, rec) => kv.put(`monthly:${rec.uid}`, JSON.stringify(rec));
async function sync(rec, env, fetchFn, now, { sub = null, cut = null } = {}) {
  const s = sub || await stripeGet(env, `subscriptions/${rec.sub}`, fetchFn), t = Math.floor(now() / 1000);
  const next = { ...rec, every: everyOf(s, env) || rec.every, ...standing(s, cut ?? (Number(await env.AGREEMENTS.get(`mcut:${rec.uid}`)) || 0), t), synced: t };
  await save(env.AGREEMENTS, next);
  return next;
}

async function start(session, env, fetchFn, now) {
  const kv = env.AGREEMENTS, subId = idOf(session.subscription);
  if (!env.MONTHLY_PRICE_ID) throw new Error('MONTHLY_PRICE_ID is not set');
  if (!subId) throw new Error('checkout without a subscription');
  const sub = await stripeGet(env, `subscriptions/${subId}`, fetchFn);
  if (!everyOf(sub, env)) return 'ignored: another product';
  const uid = await uidFor(subId), old = await getJson(kv, `monthly:${uid}`), customer = idOf(sub.customer);
  const email = (session.customer_details?.email || session.customer_email || '').toLowerCase();
  // Did an affiliate send them? Decided once, the first time this plan is seen, from what we knew about this email before it
  const was = !old && email && await kv.get(`memail:${email}`), sale = old || !email ? null : await saleFor(session, email, { before: was && was !== uid ? await getJson(kv, `monthly:${was}`) : null, known: !!await kv.get(`email:${email}`), at: (sub.start_date || sub.created) * 1000 || now() }, env);
  const rec = await sync({ ts: now(), ...old, ...sale, uid, sub: subId, customer, session: session.id, email }, env, fetchFn, now, { sub });
  await kv.put(`msub:${subId}`, uid);
  if (customer) await kv.put(`mcus:${customer}`, [...new Set([...(await kv.get(`mcus:${customer}`) || '').split(',').filter(Boolean), uid])].join(','));
  if (email) await kv.put(`memail:${email}`, uid);
  await kv.put(`msession:${session.id}`, uid);      // the page after paying waits for this one
  if (rec.ref) await noteSale(rec, env);      // after everything the buyer needs. If it fails, Stripe sends this message again
  return old ? 'monthly already known' : 'monthly started';
}

/** Returns what was done, or null when the message is not about a monthly plan. A thrown error makes Stripe send the message again. */
export async function handleMonthlyEvent(event, env, fetchFn = fetch, now = () => Date.now()) {
  const kv = env.AGREEMENTS, o = event.data?.object || {}, find = async (k) => { const uid = await kv.get(k); return uid ? getJson(kv, `monthly:${uid}`) : null; };
  // Slow payment methods say 'unpaid' first and 'async_payment_succeeded' once the money is there
  if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type) && o.mode === 'subscription') return o.payment_status === 'unpaid' ? 'ignored: not paid' : start(o, env, fetchFn, now);
  if (event.type.startsWith('customer.subscription.')) {
    const rec = await find(`msub:${o.id}`);
    return rec ? `monthly ${(await sync(rec, env, fetchFn, now)).state}` : 'ignored: unknown subscription';
  }
  if (o.payment_intent && await kv.get(`pi:${o.payment_intent}`)) return null;      // a one-time purchase: the old path handles it
  /** Which plan a payment was for, and whether it is that plan's 'newest' or an 'older' one. Stripe knows. If it can't say: 'unsure', and the plan whose month or year began nearest to it. */
  const paidFor = async (charge) => {
    const recs = []; for (const uid of (await kv.get(`mcus:${idOf(charge.customer)}`) || '').split(',').filter(Boolean)) { const r = await getJson(kv, `monthly:${uid}`); if (r) recs.push(r); }
    if (!recs.length) return null;
    const ask = (path) => stripeGet(env, path, fetchFn, { version: '2025-06-30.basil' }), pi = idOf(charge.payment_intent);      // a fixed version, because Stripe moved these fields around
    const bill = pi && (await ask(`invoice_payments?payment[type]=payment_intent&payment[payment_intent]=${pi}&expand[]=data.invoice`)).data[0]?.invoice, subId = idOf(bill?.parent?.subscription_details?.subscription);
    if (!subId) return { rec: recs.sort((a, b) => Math.abs(a.start - charge.created) - Math.abs(b.start - charge.created))[0], place: 'unsure' };
    const rec = recs.find((r) => r.sub === subId); if (!rec) return null;      // some other product
    const newest = (await ask(`invoices?subscription=${subId}&status=paid&limit=20`)).data.find((i) => i.amount_paid > 0);
    return { rec, place: newest && newest.id !== bill.id ? 'older' : 'newest' };
  };
  const moneyBack = async (rec, at, sub = null) => { const was = Number(await kv.get(`mcut:${rec.uid}`)) || 0, cut = Math.max(was, at); await kv.put(`mcut:${rec.uid}`, String(cut)); return sync(rec, env, fetchFn, now, { cut, sub }); };
  if (event.type === 'charge.refunded') {
    const paid = o.customer && await paidFor(o);
    if (!paid) return null;
    if (!o.refunded) return 'ignored: partial refund';
    const { rec, place } = paid;
    if (place === 'older') return 'ignored: a later payment covers this plan';
    if (place === 'unsure') {
      const next = await moneyBack(rec, o.created);
      if (next.state === 'ended') console.error('refunded, but Stripe did not say which payment it was. Check that this plan is cancelled:', rec.sub);
      return `monthly ${next.state}, not cancelled at Stripe`;
    }
    // Cancel right after looking, so a switch to yearly has no time to slip in between. Or Stripe would bill them again.
    const path = `subscriptions/${rec.sub}`; let failed = null;
    try { await stripeGet(env, path, fetchFn, { method: 'DELETE' }); } catch (e) { failed = e; }
    const sub = await stripeGet(env, path, fetchFn).catch(() => null), next = await moneyBack(rec, o.created, sub);      // access ends even when cancelling failed
    if (sub?.status !== 'canceled') throw failed || new Error('the plan is not cancelled yet');      // Stripe sends this message again. A repeat finds it cancelled and stops here
    return `monthly ${next.state} and cancelled`;
  }
  if (event.type === 'charge.dispute.created' || event.type === 'charge.dispute.closed') {
    if (!env.STRIPE_API_KEY || !o.charge) return null;
    const charge = await stripeGet(env, `charges/${idOf(o.charge)}`, fetchFn), paid = charge.customer && await paidFor(charge);
    if (!paid) return null;
    const { rec, place } = paid;
    if (event.type === 'charge.dispute.created') {
      if (await kv.get(`mwon:${charge.id}`)) return 'ignored: this dispute was already won';
      if (place === 'older') return 'ignored: a later payment covers this plan';
      return `monthly ${(await moneyBack(rec, charge.created)).state}`;      // not cancelled: we may still win
    }
    if (!['won', 'warning_closed'].includes(o.status)) return 'ignored: dispute closed';
    await kv.put(`mwon:${charge.id}`, '1');      // the two messages can come in the wrong order
    if (Number(await kv.get(`mcut:${rec.uid}`)) !== charge.created) return 'ignored: dispute closed';
    await kv.put(`mcut:${rec.uid}`, '0');
    return `monthly ${(await sync(rec, env, fetchFn, now, { cut: 0 })).state}`;      // the bank sided with us: access comes back
  }
  return null;
}

const passOf = (rec, env, now) => signPass(env.SIGNING_KEY, { u: rec.uid, s: rec.state, p: rec.paid, e: rec.stops, t: Math.floor(now() / 1000) });

/** For the page after paying. null when that checkout was not a monthly plan (or its message has not come in yet). */
export async function monthlyForSession(sessionId, env, now = () => Date.now()) {
  const uid = await env.AGREEMENTS.get(`msession:${sessionId}`), rec = uid && await getJson(env.AGREEMENTS, `monthly:${uid}`);
  if (!rec) return null;
  return rec.state === 'ended' ? { status: 'ended', monthly: true } : { status: 'ready', monthly: true, code: null, key: await passOf(rec, env, now) };
}

/** Once a day the Journal sends its key and gets a fresh one back. Nothing else is sent, and only keys we signed get past the first line. */
export async function renewPass(raw, env, fetchFn = fetch, now = () => Date.now()) {
  const pass = await passIsOurs(env.SIGNING_KEY, raw);
  if (!pass) return { status: 400, body: { error: 'not a key' } };
  let rec = await getJson(env.AGREEMENTS, `monthly:${pass.u}`);
  if (!rec) return { status: 404, body: { error: 'unknown' } };
  const age = Math.floor(now() / 1000) - (rec.synced || 0);
  // Asking Stripe again also repairs a message that never arrived. Someone who just paid shouldn't wait a day for it.
  if (age > STALE || (rec.state !== 'active' && age > 60)) { try { rec = await sync(rec, env, fetchFn, now); } catch (e) { console.error('could not ask Stripe', e.message); } }
  return { status: 200, body: { key: await passOf(rec, env, now) } };
}

/** Can our Stripe key do the four things this file needs, and no more than it should? Only looks: the plan it "cancels" does not exist, so Stripe answers "not found" when cancelling is allowed. */
export async function checkStripe(env, fetchFn = fetch) {
  const key = env.STRIPE_API_KEY || '', ask = async (path, method = 'GET') => { try { return (await fetchFn(`https://api.stripe.com/v1/${path}`, { method, headers: { authorization: `Bearer ${key}`, 'stripe-version': '2025-06-30.basil' } })).status; } catch { return 0; } };
  const kind = !key ? 'There is no Stripe key yet.' : /^[sr]k_test_/.test(key) ? 'This is a test key. It needs the live one.' : /^sk_live_/.test(key) ? 'This key can do everything. Use a restricted one, it starts with rk_live_.' : !/^rk_live_\w+$/.test(key) ? 'That does not look like a Stripe key. Check for a missing or extra letter.' : '';
  if (kind) return { ok: false, lines: [kind] };
  const sees = (s) => s === 200, asks = [['See plans', 'subscriptions?limit=1', 'GET', sees], ['Cancel a refunded plan', 'subscriptions/sub_void_permission_check', 'DELETE', (s) => s === 404], ['See payments', 'charges?limit=1', 'GET', sees], ['See invoices', 'invoices?limit=1', 'GET', sees], ['See which invoice a payment was for', 'invoice_payments?limit=1', 'GET', sees]];
  const got = await Promise.all(asks.map(async ([what, path, method, fine]) => { const s = await ask(path, method); return [fine(s), `${what}: ${fine(s) ? 'yes' : s === 401 ? 'Stripe does not know this key' : s === 403 ? 'not allowed' : `no clear answer (${s})`}`]; }));
  const set = [['MONTHLY_PRICE_ID', 'Monthly price'], ['YEARLY_PRICE_ID', 'Yearly price'], ['STRIPE_WEBHOOK_SECRET', 'Messages from Stripe'], ['SIGNING_KEY', 'Making keys']].map(([k, what]) => [!!env[k], `${what}: ${env[k] ? 'set' : 'missing'}`]);
  return { ok: [...got, ...set].every(([fine]) => fine), lines: [...got, ...set].map(([, line]) => line) };
}

export async function monthlyByEmail(email, env) {
  const uid = await env.AGREEMENTS.get(`memail:${email}`), rec = uid && await getJson(env.AGREEMENTS, `monthly:${uid}`);
  if (!rec) return '';
  return `${planName(rec)} plan: **${rec.state}**, paid until ${new Date(rec.paid * 1000).toISOString().slice(0, 10)}. Their key is on this page, send it to them privately: ${env.SITE_ORIGIN || 'https://gethevoid.com'}/thanks/?session_id=${rec.session}`;
}
