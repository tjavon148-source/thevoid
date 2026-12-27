// The customer's page, with a pretend email service and a clock we can move. No network, no real keys, nobody real.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { accountApi } from '../src/account.js';
import { store } from './store.mjs';

const T0 = 1_800_000_000_000, MIN = 60e3, DAY = 86400e3, UID = '9' + '1'.repeat(19);
function world() {
  const kv = store(), put = (k, v) => kv.m.set(k, typeof v === 'string' ? v : JSON.stringify(v)), w = { t: T0, mails: [], status: 200, tries: [], kv, put };
  w.env = { AGREEMENTS: kv, SIGNING_KEY: Buffer.alloc(32, 7).toString('base64'), RESEND_API_KEY: 'pretend', TRIES: { limit: async ({ key }) => { w.tries.push(key); return { success: !w.full }; } } };
  w.plan = (state = 'active') => { put(`monthly:${UID}`, { ts: T0, uid: UID, session: 'cs_test_planplanplan', email: 'ann@b.co', every: 'month', state, paid: T0 / 1000 + 86400, stops: T0 / 1000 + 9e5 }); put('memail:ann@b.co', UID); put('msession:cs_test_planplanplan', UID); };
  w.once = (status = 'claimed') => { put('purchase:VOID-AAAA-BBBB', { session: 'cs_test_onceonceonce', uid: UID, email: 'old@b.co', status, ts: T0 }); put('email:old@b.co', 'VOID-AAAA-BBBB'); put('session:cs_test_onceonceonce', 'VOID-AAAA-BBBB'); };
  w.post = async (path, body) => {
    let job; const r = await accountApi(new Request(`https://x${path}`, { method: 'POST', headers: { 'cf-connecting-ip': '1.1.1.1' }, body: typeof body === 'string' ? body : JSON.stringify(body) }), w.env, path, { later: (p) => { job = p; }, now: () => w.t, fetchFn: async (url, o) => { w.mails.push({ url, headers: o.headers, ...JSON.parse(o.body) }); return { ok: w.status === 200, status: w.status }; } });
    await job; return { status: r.status, headers: r.headers, text: await r.clone().text(), ...(await r.json()) };
  };
  w.link = async (email = 'ann@b.co') => { await w.post('/account/link', { email }); return /#link=(\S+)/.exec(w.mails.at(-1)?.text)?.[1]; };
  w.plan(); return w;
}
const quiet = async (f) => { const was = console.error, out = []; console.error = (...x) => out.push(x.join(' ')); try { await f(); } finally { console.error = was; } return out.join('\n'); };

test('the link goes to the email that paid, and opens their key', async () => {
  const w = world(), link = await w.link(' Ann@B.co '), m = w.mails[0]; assert.equal(w.mails.length, 1); assert.deepEqual(m.to, ['ann@b.co']); assert.equal(m.url, 'https://api.resend.com/emails'); assert.ok(m.headers['user-agent']);
  assert.ok(m.text.includes('https://gethevoid.com/account/#link=') && m.html.includes(`/account/#link=${link}"`)); assert.ok(!/VOID[12]\./.test(m.text + m.html), 'the email never holds the key');
  const r = await w.post('/account/open', { link }); assert.equal(r.status, 200); assert.equal(r.email, 'ann@b.co'); assert.match(r.has[0].key, /^VOID2\./); assert.equal(r.has[0].what, 'Monthly'); assert.equal(r.headers.get('access-control-allow-origin'), 'https://gethevoid.com'); assert.equal(r.headers.get('cache-control'), 'no-store');
  const again = await w.post('/account/open', { pass: r.pass }); assert.equal(again.has[0].key, r.has[0].key); assert.equal(again.pass, undefined, 'a pass can’t make itself live longer');
});
test('typing an email alone gives nothing away', async () => {
  const w = world(), yes = await w.post('/account/link', { email: 'ann@b.co' }), no = await w.post('/account/link', { email: 'nobody@b.co' });
  assert.equal(yes.text, '{"ok":true}'); assert.deepEqual([yes.status, yes.text, [...yes.headers]], [no.status, no.text, [...no.headers]]); assert.equal(w.mails.length, 1); assert.ok(!w.kv.m.has('amail:nobody@b.co'), 'strangers cost no storage');
  let held = true; const slow = accountApi(new Request('https://x/account/link', { method: 'POST', body: '{"email":"ann@b.co"}' }), { ...w.env, AGREEMENTS: { ...w.kv, get: () => new Promise(() => {}) } }, '/account/link', { later: () => { held = false; } }); assert.equal((await slow).status, 200); assert.equal(held, false, 'answers before looking anyone up');
});
test('old, bent, swapped and made-up links and passes are refused', async () => {
  const w = world(), link = await w.link(), { pass } = await w.post('/account/open', { link }), [who, until, sig] = link.split('.'), other = Buffer.from('old@b.co').toString('base64url'); w.once();
  for (const bad of [{ link: pass }, { pass: link }, { link: `${other}.${until}.${sig}` }, { link: `${who}.${Number(until) + 1}.${sig}` }, { link: `${who}.${until}.${'A'.repeat(43)}` }, { link: '' }, { link: null }, { link: [link] }, { link: { a: 1 } }, { pass: 5 }, {}, { link, x: 1, pass, ...{ link: 'x' } }, { email: 'ann@b.co' }]) { const r = await w.post('/account/open', bad); assert.equal(r.status, 401, JSON.stringify(bad)); assert.ok(!r.text.includes('VOID')); }
  const key = w.env.SIGNING_KEY; w.env.SIGNING_KEY = Buffer.alloc(32, 8).toString('base64'); assert.equal((await w.post('/account/open', { link })).status, 401); w.env.SIGNING_KEY = key;
  w.t = T0 + 15 * MIN - 1; assert.equal((await w.post('/account/open', { link })).status, 200); w.t = T0 + 15 * MIN; assert.equal((await w.post('/account/open', { link })).status, 401);
  w.t = T0 + 30 * DAY - 1; assert.equal((await w.post('/account/open', { pass })).status, 200); w.t = T0 + 30 * DAY; assert.equal((await w.post('/account/open', { pass })).status, 401);
});
test('refunded and ended plans show no key, even to someone still signed in', async () => {
  const w = world(), { pass } = await w.post('/account/open', { link: await w.link() }); w.plan('ended'); let r = await w.post('/account/open', { pass }); assert.deepEqual([r.has[0].state, r.has[0].key], ['ended', null]);
  w.once(); const old = await w.post('/account/open', { link: await w.link('old@b.co') }); assert.match(old.has[0].key, /^VOID1\./); w.once('revoked'); r = await w.post('/account/open', { pass: old.pass }); assert.deepEqual([r.has[0].state, r.has[0].key], ['refunded', null]);
});
test('what still works comes first, and a free key made for that email counts', async () => {
  const w = world(); w.plan('ended'); w.put('gift:ann@b.co', { uid: UID, ts: T0 }); const r = await w.post('/account/open', { link: await w.link() }); assert.deepEqual(r.has.map((x) => [x.what, !!x.key]), [['Free key', true], ['Monthly', false]]);
});
test('nobody can flood an inbox', async () => {
  const w = world(); await w.link(); await w.link(); assert.equal(w.mails.length, 1, 'one a minute'); for (let i = 1; i < 12; i++) { w.t = T0 + i * 2 * MIN; await w.link(); } assert.equal(w.mails.length, 5, 'five a day'); w.t = T0 + DAY + 1; await w.link(); assert.equal(w.mails.length, 6);
  w.full = true; assert.equal((await w.post('/account/link', { email: 'ann@b.co' })).status, 429); w.full = false; const link = await w.link('ann@b.co'); w.full = true; assert.equal((await w.post('/account/open', { link: /#link=(\S+)/.exec(w.mails.at(-1).text)[1] })).status, 429);
});
test('emails that never left don’t count for the customer, but there is one limit for everybody together', async () => {
  const w = world(); w.status = 500; await quiet(async () => { for (let i = 0; i < 6; i++) { w.t = T0 + i * 2 * MIN; await w.link(); } }); assert.equal(w.mails.length, 6); w.status = 200; w.t += 2 * MIN; const link = await w.link(); assert.equal(w.mails.length, 7); assert.equal((await w.post('/account/open', { link })).status, 200);
  let writes = 0; const put = w.kv.put; w.kv.put = async (...a) => { writes++; return put(...a); }; for (let i = 0; i < 200; i++) w.put(`gift:p${i}@b.co`, { uid: UID, ts: T0 });
  await quiet(async () => { for (let i = 0; i < 200; i++) await w.link(`p${i}@b.co`); }); assert.equal(w.mails.length, 90); assert.ok(writes < 300, String(writes));
});
test('nonsense is turned away, and trouble stays quiet', async () => {
  const w = world(); for (const email of ['', 'ann', 'a@b', 'ann@b.co,evil@x.co', 'ann@b.co\nbcc:x@y.co', '<ann@b.co>', 5, null, ['ann@b.co'], `${'a'.repeat(200)}@b.co`]) assert.equal((await w.post('/account/link', { email })).status, 400, String(email));
  assert.equal((await w.post('/account/link', 'nope')).status, 400); assert.equal((await w.post('/account/link', '"x"')).status, 400); assert.equal((await w.post('/account/link', 'x'.repeat(2001))).status, 413); assert.equal(w.mails.length, 0);
  w.status = 500; const log = await quiet(async () => { assert.equal((await w.post('/account/link', { email: 'ann@b.co' })).text, '{"ok":true}'); }); assert.ok(log.includes('Resend said 500') && !log.includes('ann@b.co'), log);
  w.env.RESEND_API_KEY = undefined; const a = await w.post('/account/link', { email: 'ann@b.co' }), b = await w.post('/account/link', { email: 'nobody@b.co' }); assert.equal(a.status, 503); assert.equal(a.text, b.text);
});
test('the service hands these addresses over, and keeps the email going after the answer', async () => {
  const w = world(), jobs = [], real = globalThis.fetch; globalThis.fetch = async () => ({ ok: true });
  try {
    const r = await worker.fetch(new Request('https://x/account/link', { method: 'POST', body: '{"email":"ann@b.co"}' }), w.env, { waitUntil: (p) => jobs.push(p) }); assert.equal(r.status, 200); assert.equal(jobs.length, 1); await jobs[0]; assert.ok(w.kv.m.has('amail:ann@b.co'));
    assert.equal((await worker.fetch(new Request('https://x/account/open'), w.env, {})).status, 404); assert.equal((await worker.fetch(new Request('https://x/account/other', { method: 'POST' }), w.env, {})).status, 404);
  } finally { globalThis.fetch = real; }
});
