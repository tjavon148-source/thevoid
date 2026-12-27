// Finds a buyer's key, or makes a free one. Only the owner's panel (admin.js) uses this.
import { signKey } from './license.js';
import { codeForSession } from './purchase.js';
import { monthlyForSession, planName } from './monthly.js';

const getJson = async (kv, k) => { const v = await kv.get(k); return v ? JSON.parse(v) : null; };
export const clean = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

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

/** Made from the name, so two presses at once give one key too. 20 digits starting with 9: never a Discord id. Knowing it is no use without our signature. */
async function giftUid(q) { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`void-gift:${q}`))); return '9' + [...b.slice(0, 19)].map((x) => x % 10).join(''); }
/** The same name always gets the same key back, so pressing twice can't make two. */
export async function gift(who, env, now = () => Date.now()) {
  const q = clean(who); if (q.length < 2 || q.length > 100) return { error: 'Type who it is for: a name or an email.' };
  const old = await getJson(env.AGREEMENTS, `gift:${q}`), rec = old || { uid: await giftUid(q), ts: now() }, key = await signKey(env.SIGNING_KEY, rec.uid, 'gift');
  if (!old) await env.AGREEMENTS.put(`gift:${q}`, JSON.stringify(rec));
  return { found: [{ what: 'Free key', state: old ? 'made before' : 'new', since: day(rec.ts), key }] };
}
