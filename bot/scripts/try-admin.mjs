// The owner's panel on this PC with made-up people: node bot/scripts/try-admin.mjs, then open http://localhost:8141/try (signs you in). Nothing here is real or leaves this PC.
import { createServer } from 'node:http';
import worker from '../src/worker.js';
import { store } from '../test/store.mjs';

export const PASSWORD = 'only-for-trying-it-out-1234';
export function world() {
  const kv = store(), put = (k, v) => kv.m.set(k, typeof v === 'string' ? v : JSON.stringify(v)), D = 86400, now = Math.floor(Date.now() / 1000); let n = 0;
  const env = { AGREEMENTS: kv, TRIES: { limit: async () => ({ success: true }) }, OWNER_PASSWORD: PASSWORD, SIGNING_KEY: Buffer.alloc(32, 7).toString('base64'), MONTHLY_CENTS: '2000', YEARLY_CENTS: '19200', STRIPE_API_KEY: ['rk', 'live', 'madeUp'].join('_'), CF_ANALYTICS_TOKEN: 'made-up', CF_ACCOUNT_ID: 'made-up' };
  const plan = (name, every, ago, state = 'active', from = '', talked = '', note = '') => {
    const uid = '9' + String(++n).padStart(19, '0'), email = name.includes('@') ? name : `${name.toLowerCase().replace(' ', '.')}@example.com`, len = every === 'year' ? 365 : 30, start = now - (ago % len) * D, end = start + len * D;
    const t = { active: [end, end + 14 * D], ending: [end, end], late: [now - 2 * D, now + 12 * D], ended: [now - 4 * D, now - 4 * D] }[state];
    put(`monthly:${uid}`, { ts: (now - ago * D) * 1000, uid, sub: `sub_${n}`, customer: `cus_madeup${n}`, session: `cs_test_madeupmadeup${n}`, email, every, state, paid: t[0], stops: t[1], start, synced: now }); put(`memail:${email}`, uid); put(`msession:cs_test_madeupmadeup${n}`, uid);
    if (!name.includes('@')) put(`crm:f:${email}`, { name, email: '', from, talked }); if (note) put(`crm:n:${(now - 3 * D) * 1000 + n}-madeup:${email}`, JSON.stringify(note)); return [uid, email];
  };
  plan('Marcus Hale', 'month', 2, 'active', 'TikTok', '2026-12-25', 'Runs four evals at once. Wants the consistency rule on the dashboard.'); plan('priya.nair@example.com', 'year', 3); plan('Dylan Ortiz', 'month', 32, 'late', 'TikTok', '2026-12-12', 'Asked about Tradovate login.'); plan('Elena Rossi', 'month', 5, 'active', 'YouTube'); plan('Tyler Brandt', 'month', 7, 'active', 'TikTok', '2026-12-20');
  plan('Sam Whitaker', 'month', 28, 'ending', 'Google', '2026-12-18', 'Leaving because the prop firm closed the account.'); plan('Chloe Tran', 'year', 9, 'active', 'TikTok', '2026-12-19', 'Posts futures recaps. Could be a partner.'); plan('Ben Archer', 'year', 40, 'active', 'Google'); const [uid] = plan('Grace Kim', 'month', 36, 'ended', 'TikTok', '2026-12-02'); put(`mcut:${uid}`, String(now - 4 * D));
  plan('"<img src=x onerror=window.hacked=1>"@example.com', 'month', 12); put('purchase:VOID-AAAA-BBBB', { session: 'cs_test_madeuponce01', uid: '9'.repeat(20), pi: 'pi_madeup', email: 'kai.morgan@example.com', status: 'claimed', ts: (now - 31 * D) * 1000 }); put('email:kai.morgan@example.com', 'VOID-AAAA-BBBB'); put('session:cs_test_madeuponce01', 'VOID-AAAA-BBBB'); put('gift:jonah beck', { uid: '9' + '1'.repeat(19), ts: (now - 4 * D) * 1000 }); put('gift:marcus.hale@example.com', { uid: '9' + '2'.repeat(19), ts: (now - 4 * D) * 1000 });
  return env;
}
const real = globalThis.fetch, V = [18, 22, 31, 27, 24, 19, 16, 28, 35, 41, 38, 30, 26, 23, 34, 47, 52, 44, 39, 31, 29, 42, 58, 66, 49, 45, 61, 73, 54, 48];
globalThis.fetch = async (url, o) => {      // Cloudflare and Stripe, made up
  if (!/^https:\/\/api\.(cloudflare|stripe)\.com\//.test(url)) return real(url, o); if (url.includes('stripe')) return new Response('{}', { status: o.method === 'DELETE' ? 404 : 200 });
  const from = Date.parse(JSON.parse(o.body).variables.from), days = Math.round((Date.now() - from) / 86400e3 + 0.49), v = V.slice(-days), all = v.reduce((a, b) => a + b, 0), row = (d, x, y, c = y) => ({ dimensions: { [d]: x }, sum: { visits: Math.round(all * y) }, count: Math.round(all * c) });
  return Response.json({ data: { viewer: { accounts: [{ days: v.map((n, i) => ({ dimensions: { date: new Date(from + i * 86400e3).toISOString().slice(0, 10) }, sum: { visits: n }, count: n })), pages: [row('requestPath', '/', 0, .86), row('requestPath', '/pricing/', 0, .29), row('requestPath', '/features/', 0, .24), row('requestPath', '/help/', 0, .09)], sources: [row('refererHost', 'www.tiktok.com', .41), row('refererHost', '', .22), row('refererHost', 'www.google.com', .17), row('refererHost', 'm.youtube.com', .12), row('refererHost', 'out.reddit.com', .08)], countries: [row('countryName', 'US', .7), row('countryName', 'CA', .2), row('countryName', 'GB', .1)], devices: [row('deviceType', 'mobile', .7), row('deviceType', 'desktop', .3)] }] } } });
};
export function serve(env, port) {
  const srv = createServer(async (q, a) => {
    const at = `http://${q.headers.host}`, chunks = []; for await (const c of q) chunks.push(c); const body = Buffer.concat(chunks), go = (path, o) => worker.fetch(new Request(at + path, o), env);
    const r = q.url === '/try' ? await go('/admin/in', { method: 'POST', headers: { origin: at }, body: JSON.stringify({ password: PASSWORD }) }) : await go(q.url, { method: q.method, headers: q.headers, ...(q.method === 'POST' ? { body } : {}) });
    const cookies = r.headers.getSetCookie(); a.writeHead(q.url === '/try' ? 302 : r.status, { ...Object.fromEntries(r.headers), ...(cookies.length ? { 'set-cookie': cookies } : {}), ...(q.url === '/try' ? { location: '/admin' } : {}) }); a.end(Buffer.from(await r.arrayBuffer()));
  });
  return new Promise((ok) => srv.listen(port, 'localhost', () => ok(srv)));
}
if (process.argv[1]?.endsWith('try-admin.mjs')) { const s = await serve(world(), 8141); console.log(`http://localhost:${s.address().port}/try`); }
