// Affiliates: people who send buyers with their own link, and earn a share of what those buyers pay in their first 12 months. The owner adds every one of them by hand in /admin.
// How a sale finds its affiliate: gethevoid.com/go/<code> -> the browser remembers the code for 30 days -> the buy button hands it to Stripe -> Stripe's message about the payment brings it here (saleFor, called from monthly.js).
// What someone earned is worked out from Stripe's own bills and payments every time they are read again, so a refund or a lost dispute takes it back by itself, and late or repeated messages can't matter. In KV:
//   aff:<code> who they are · affpw:<code> a fingerprint of their password · asale:<code>:<uid> one buyer and what they paid · apaid:<code>:<time-random> money the owner sent
// Affiliates never see a buyer's name, email or number.
import { all, hmac, many, same } from './shared.js';

const DAY = 86400e3, HOLD = 30 * DAY, SPAN = 364 * DAY;      // the 13th monthly payment and the second yearly one come after 365 days or more
export const RATE = 30;
const getJson = async (kv, k) => { const v = await kv.get(k); return v ? JSON.parse(v) : null; }, idOf = (x) => (typeof x === 'string' ? x : x?.id) || null;
export const codeOf = (raw) => { const c = String(raw ?? '').trim().toLowerCase(); return /^[a-z0-9][a-z0-9-]{1,18}[a-z0-9]$/.test(c) ? c : null; };

/** Whose sale is this? null for nobody. `before` is the plan this email had earlier, `known` that they already paid us once: only new buyers count, and someone who comes back stays with who first sent them, on the same 12 months. */
export async function saleFor(session, email, { before, known, at }, env) {
  if (before) return before.ref ? { ref: before.ref, refAt: before.refAt } : null;
  const code = !known && codeOf(session.client_reference_id), who = code && await getJson(env.AGREEMENTS, `aff:${code}`);
  return who && !who.off && who.email !== email ? { ref: code, refAt: at } : null;      // nobody earns on their own plan
}
/** Written once. What it earned is filled in the next time someone looks. */
export async function noteSale(rec, env) {
  const k = `asale:${rec.ref}:${rec.uid}`; if (await env.AGREEMENTS.get(k)) return;
  await env.AGREEMENTS.put(k, JSON.stringify({ sub: rec.sub, customer: rec.customer, first: rec.refAt, rate: (await getJson(env.AGREEMENTS, `aff:${rec.ref}`))?.rate ?? RATE, bills: [], synced: 0 }));
}

/** Reads one buyer's bills and payments at Stripe and works out the share: of the price without tax, less whatever went back. */
async function reread(sale, env, fetchFn, now) {
  const ask = async (path) => { const r = await fetchFn(`https://api.stripe.com/v1/${path}`, { headers: { authorization: `Bearer ${env.STRIPE_API_KEY}`, 'stripe-version': '2025-06-30.basil' } }); if (!r.ok) throw new Error(`Stripe said ${r.status}`); return (await r.json()).data; };
  const [invoices, charges] = await Promise.all([ask(`invoices?subscription=${sale.sub}&status=paid&limit=100&expand[]=data.payments`), ask(`charges?customer=${sale.customer}&limit=100`)]), bills = [];
  for (const b of invoices) {
    const at = (b.status_transitions?.paid_at || b.created) * 1000; if (!(b.amount_paid > 0) || b.created * 1000 >= sale.first + SPAN) continue;
    // Paid in another currency: our own dollar price for that plan. ponytail: a half-used month taken off a switch to yearly is not taken off here; convert the bill itself if that ever happens often
    const yearly = (b.lines?.data || []).some((l) => env.YEARLY_PRICE_ID && (l.pricing?.price_details?.price || l.price?.id) === env.YEARLY_PRICE_ID);
    const price = b.currency === 'usd' ? Math.min(b.total_excluding_tax ?? b.subtotal, b.amount_paid) : Number(yearly ? env.YEARLY_CENTS : env.MONTHLY_CENTS);
    const by = (b.payments?.data || []).map((p) => idOf(p.payment?.payment_intent)).filter(Boolean), paid = charges.filter((c) => c.paid && by.includes(idOf(c.payment_intent)));
    let whole = 0, back = 0; for (const c of paid) { whole += c.amount; back += c.disputed && !(await env.AGREEMENTS.get(`mwon:${c.id}`)) ? c.amount : c.amount_refunded || 0; }
    bills.push({ at, plan: yearly ? 'Yearly' : 'Monthly', cut: Math.round(price * sale.rate / 100 * (whole ? Math.max(0, 1 - back / whole) : 1)), ...(whole ? {} : { odd: true }) });      // odd: we can't see the payment itself, so it is not paid out
  }
  return { ...sale, bills, synced: now() };
}
/** Asks Stripe again about sales not looked at for a while, starting at number `from`. A few at a time: Cloudflare allows 50 questions per visit. `next` is where to go on, or null.
 *  Saved only when something changed, or once a day: our storage takes 1,000 writes a day, and payments need them too. ponytail: fine up to a few hundred affiliate sales, then move this to Cloudflare's paid plan or its database. */
async function freshen(sales, age, from, env, fetchFn, now) {
  const list = [...sales].sort((x, y) => (`${x.code}:${x.uid}` < `${y.code}:${y.uid}` ? -1 : 1)), old = []; let i = Number.isSafeInteger(from) && from > 0 ? from : 0;
  for (; i < list.length && old.length < 12; i++) if (list[i].synced < now() - age) old.push(list[i]);
  if (!old.length) return { next: null, failed: false }; if (!env.STRIPE_API_KEY) return { next: null, failed: true };
  let failed = false;
  await Promise.all(old.map(async (s) => {
    try {
      const { code, uid, ...keep } = await reread(s, env, fetchFn, now), save = s.synced < now() - DAY || JSON.stringify(keep.bills) !== JSON.stringify(s.bills); Object.assign(s, keep);
      if (save) await env.AGREEMENTS.put(`asale:${code}:${uid}`, JSON.stringify(keep));
    } catch (e) { failed = true; console.error('affiliate sale', e.message); }
  }));
  return { next: failed || i >= list.length ? null : i, failed };
}
/** How often each link was opened in the last 7 days, today included, from Cloudflare's own count. Our storage could not take a write per click.
 *  Not longer: Cloudflare keeps every opening for 7 days, then about 1 in 10, and a link with a few openings would show 0. */
async function clicks(codes, env, fetchFn, now) {
  if (!codes.length || !env.CF_ANALYTICS_TOKEN || !env.CF_ACCOUNT_ID) return null;
  try {
    const query = 'query ($account: string!, $host: string!, $paths: [string!], $from: Time!, $to: Time!) { viewer { accounts(filter: {accountTag: $account}) { links: rumPageloadEventsAdaptiveGroups(limit: 1000, filter: {datetime_geq: $from, datetime_leq: $to, requestHost: $host, requestPath_in: $paths, bot: 0}) { count dimensions { requestPath } } } } }';
    const res = await fetchFn('https://api.cloudflare.com/client/v4/graphql', { method: 'POST', signal: AbortSignal.timeout(8000), headers: { authorization: `Bearer ${env.CF_ANALYTICS_TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify({ query, variables: { account: env.CF_ACCOUNT_ID, host: new URL(site(env)).hostname, paths: codes.flatMap((c) => [`/go/${c}`, `/go/${c}/`]), from: new Date(Math.floor(now() / DAY) * DAY - 6 * DAY).toISOString(), to: new Date(now()).toISOString() } }) });
    const body = await res.json(), rows = body.data?.viewer?.accounts?.[0]?.links; if (!rows || body.errors?.length) throw new Error(body.errors?.[0]?.message || res.status);
    const out = Object.fromEntries(codes.map((c) => [c, 0])); for (const r of rows) out[r.dimensions.requestPath.split('/')[2]] += r.count; return out;
  } catch (e) { console.error('affiliate clicks', e.message); return null; }
}
const site = (env) => env.SITE_ORIGIN || 'https://gethevoid.com';

/** The money: ready to pay, still inside its 30 days, and sent so far. Money that went back after it was paid out makes `owed` negative, and comes off the next payout. */
export function sums(sales, payouts, now) {
  const lines = sales.flatMap((s) => (s.bills.length ? s.bills : [{ at: s.first, plan: '', cut: null }]).map((b) => ({ at: b.at, plan: b.plan, cut: b.cut, uid: s.uid, state: b.cut === null ? 'new' : !b.cut ? 'returned' : b.odd ? 'check' : b.at + HOLD > now() ? 'waiting' : 'ready', ready: b.at + HOLD }))).sort((a, b) => b.at - a.at);
  const add = (state) => lines.reduce((n, l) => n + (l.state === state ? l.cut : 0), 0), paid = payouts.reduce((n, p) => n + p.cents, 0);
  return { lines, owed: add('ready') - paid, waiting: add('waiting') + add('check'), paid };
}
const rows = (list, code) => list.map(([k, v]) => [k.split(':'), JSON.parse(v)]).map(([k, v]) => (code ? { code, uid: k[0], ...v } : { code: k[0], uid: k[1], ...v }));
const sent = (list) => list.map((p) => ({ id: p.uid, code: p.code, ts: Number(p.uid.split('-')[0]), cents: p.cents })).sort((a, b) => b.ts - a.ts);

// ---- For the owner, inside /admin ----
export async function partners(env, { ask = true, from = 0 } = {}, fetchFn = fetch, now = () => Date.now()) {
  const kv = env.AGREEMENTS, [who, sales, pays] = await Promise.all([all(kv, 'aff:'), all(kv, 'asale:').then((l) => rows(l)), all(kv, 'apaid:').then((l) => sent(rows(l)))]);
  const about = await many(kv, sales.map((s) => `monthly:${s.uid}`)), of = (uid) => JSON.parse(about.get(`monthly:${uid}`) || '{}'), codes = who.map(([c]) => c);
  const [{ next, failed }, opened] = ask ? await Promise.all([freshen(sales, 3600e3, from, env, fetchFn, now), clicks(codes, env, fetchFn, now)]) : [{ next: null, failed: false }, null];
  return { next, failed, partners: who.map(([code, v]) => {
    const mine = sales.filter((s) => s.code === code), payouts = pays.filter((p) => p.code === code), { name, email, rate, ts, off } = JSON.parse(v), s = sums(mine, payouts, now);
    return { code, name, email, rate, ts, off: !!off, link: `${site(env)}/go/${code}`, clicks: opened?.[code] ?? null, customers: mine.length, running: mine.filter((x) => ['active', 'ending', 'late'].includes(of(x.uid).state)).length, owed: s.owed, waiting: s.waiting, paid: s.paid, payouts: payouts.map(({ id, ts: t, cents }) => ({ id, ts: t, cents })), lines: s.lines.map(({ uid, ...l }) => ({ ...l, who: of(uid).email || `plan ${uid.slice(-6)}` })) };
  }).sort((a, b) => b.owed - a.owed || b.ts - a.ts) };
}
const LETTERS = '23456789abcdefghjkmnpqrstuvwxyz';      // no 0/o or 1/i/l
function newPassword() { let s = ''; while (s.length < 16) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 248 && s.length < 16) s += LETTERS[b % 31]; return s.match(/..../g).join('-'); }
/** We made the password, so it is far too long to guess, and one keyed fingerprint is enough to keep. */
const print = (env, code, pw) => hmac(`void-affiliate|${env.SIGNING_KEY}`, `${code}:${String(pw).toLowerCase().replace(/[\s-]/g, '')}`);
async function freshPassword(env, code) { const password = newPassword(); await env.AGREEMENTS.put(`affpw:${code}`, await print(env, code, password)); return password; }

/** Add someone, give them a new password, stop or restart their link, or write down a payout. */
export async function partnerDo(b, env, now = () => Date.now()) {
  const kv = env.AGREEMENTS, code = codeOf(b.code); if (!code) return { error: 'A code is 3 to 20 letters, numbers or dashes.' };
  const who = await getJson(kv, `aff:${code}`);
  if (b.do === 'add') {
    const name = String(b.name ?? '').trim(), email = String(b.email ?? '').trim().toLowerCase();
    if (!name || name.length > 100) return { error: 'Type their name.' }; if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { error: 'That email doesn’t look right. Check it for a missing part.' };
    if (who) return { error: `${code} is taken by ${who.name}. Pick another code.` };
    const password = await freshPassword(env, code), rec = { name, email, rate: RATE, ts: now() }; await kv.put(`aff:${code}`, JSON.stringify(rec));
    return { password, partner: { code, ...rec, off: false, link: `${site(env)}/go/${code}`, clicks: null, customers: 0, running: 0, owed: 0, waiting: 0, paid: 0, payouts: [], lines: [] } };
  }
  if (!who) return { error: 'Nobody has that code.' };
  if (b.do === 'password') return { password: await freshPassword(env, code) };
  if (b.do === 'off' || b.do === 'on') { await kv.put(`aff:${code}`, JSON.stringify({ ...who, off: b.do === 'off' })); return { ok: true }; }
  if (b.do === 'paid') {
    if (!Number.isSafeInteger(b.cents) || b.cents < 1 || b.cents > 1e7) return { error: 'Type how much you sent, like 24 or 24.50.' };
    const id = `${now()}-${crypto.randomUUID().slice(0, 8)}`; await kv.put(`apaid:${code}:${id}`, JSON.stringify({ cents: b.cents })); return { payout: { id, ts: now(), cents: b.cents } };
  }
  if (b.do === 'unpaid' && /^\d{1,16}-\w{1,20}$/.test(b.id)) { await kv.delete(`apaid:${code}:${b.id}`); return { ok: true }; }
  return { error: 'Not readable.' };
}

// ---- For affiliates, from the website ----
/** A pass for 30 days. A new password ends the old ones. */
const passFor = async (env, code, until, fingerprint) => `${code}.${until}.${await hmac(`void-affiliate-pass|${env.SIGNING_KEY}`, `${code}.${until}.${fingerprint}`)}`;
export async function affiliateApi(request, env, path, fetchFn = fetch, now = () => Date.now()) {
  const say = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': site(env), vary: 'origin' } });
  if (request.method !== 'POST' || !['/affiliate/in', '/affiliate/data'].includes(path) || !env.SIGNING_KEY) return say({ error: 'Not found.' }, 404);
  try {
    if (Number(request.headers.get('content-length')) > 1000) return say({ error: 'Too long.' }, 413);
    const text = await request.text(); if (text.length > 1000) return say({ error: 'Too long.' }, 413);
    let b; try { b = JSON.parse(text); } catch { b = null; } if (!b || typeof b !== 'object') return say({ error: 'Not readable.' }, 400);
    const slow = async (key) => !(await env.TRIES.limit({ key })).success, kv = env.AGREEMENTS;
    if (path === '/affiliate/in') {
      if (await slow(`aff-in:${request.headers.get('cf-connecting-ip')}`)) return say({ error: 'Too many tries. Wait a minute.' }, 429);
      const code = codeOf(b.code), kept = code && await kv.get(`affpw:${code}`);
      if (!kept || typeof b.password !== 'string' || !(await same(kept, await print(env, code, b.password)))) return say({ error: 'That code and password don’t match.' }, 401);
      return say({ pass: await passFor(env, code, now() + 30 * DAY, kept) });
    }
    const [code, until] = String(b.pass).split('.'), kept = codeOf(code) === code && await kv.get(`affpw:${code}`);
    if (!kept || !(Number(until) > now()) || !(await same(String(b.pass), await passFor(env, code, until, kept)))) return say({ error: 'Sign in again.' }, 401);
    if (await slow(`aff:${code}`)) return say({ error: 'That was a lot at once. Wait a minute, then refresh.' }, 429);
    const [who, sales, pays] = await Promise.all([getJson(kv, `aff:${code}`), all(kv, `asale:${code}:`).then((l) => rows(l, code)), all(kv, `apaid:${code}:`).then((l) => sent(rows(l, code)))]); if (!who) return say({ error: 'Sign in again.' }, 401);
    const [{ next }, opened] = await Promise.all([freshen(sales, 12 * 3600e3, b.from, env, fetchFn, now), clicks([code], env, fetchFn, now)]), s = sums(sales, pays, now);
    return say({ code, name: who.name, rate: who.rate, off: !!who.off, link: `${site(env)}/go/${code}`, clicks: opened?.[code] ?? null, customers: sales.length, owed: s.owed, waiting: s.waiting, paid: s.paid, lines: s.lines.map(({ at, plan, cut, state, ready }) => ({ at, plan, cut, state, ready })), payouts: pays.map(({ ts, cents }) => ({ ts, cents })), next });
  } catch (e) { console.error('affiliate', path, e.message); return say({ error: 'That did not work. Try again in a minute.' }, 503); }
}
