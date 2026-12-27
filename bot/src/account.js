// The customer's own page: type the email you paid with, open the link we send there, see your key. A key is only ever shown to someone who opened that email.
//   POST /account/link {email}          always the same answer, so nobody can find out who bought
//   POST /account/open {link} or {pass}  what they have, and for a link also a pass that keeps this browser signed in for 30 days
// Links and passes are signed, not stored. A link can be opened again until its 15 minutes are over: mail programs often open links before the reader does.
// Needs the secret RESEND_API_KEY ("Sending access" only). In KV: amail:<email> how many links went out in the last day, gone by itself after that · amail-all the same for everybody together, so sign-ins can't use up the 1,000 writes a day that payments need too.
import { find, clean } from './owner.js';
import { b64u, enc, hmac, same } from './shared.js';

const MINUTE = 60e3, DAY = 86400e3, LINK = 15 * MINUTE, PASS = 30 * DAY, PER_DAY = 5, ALL_PER_DAY = 90;
const site = (env) => env.SITE_ORIGIN || 'https://gethevoid.com';
const emailOf = (raw) => { const e = typeof raw === 'string' ? clean(raw) : ''; return e.length <= 200 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(e) ? e : null; };

/** `kind` is part of the signature, so a link never works as a pass or the other way round. */
const seal = async (env, kind, email, until) => { const who = `${b64u(enc.encode(email))}.${until}`; return `${who}.${await hmac(`void-account-${kind}|${env.SIGNING_KEY}`, who)}`; };
async function opened(env, kind, raw, now) {
  const m = /^([A-Za-z0-9_-]{4,400})\.(\d{13})\.[A-Za-z0-9_-]{43}$/.exec(typeof raw === 'string' ? raw : ''); if (!m || Number(m[2]) <= now()) return null;
  let email; try { email = new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))); } catch { return null; }
  return await same(raw, await seal(env, kind, email, m[2])) ? email : null;
}

/** Runs after the visitor has their answer, so neither the words nor the wait tell them anything. */
async function sendLink(email, env, fetchFn, now) {
  const kv = env.AGREEMENTS; if (!(await find(email, env, now)).length) return 'nobody';
  const count = async (k) => { const old = JSON.parse(await kv.get(k) || 'null'); return old && old.from > now() - DAY ? old : { from: now(), n: 0, last: 0 }; }, keep = (k, v) => kv.put(k, JSON.stringify(v), { expirationTtl: DAY / 1000 });
  const k = `amail:${email}`, sent = await count(k), every = await count('amail-all');
  if (sent.n >= PER_DAY || sent.last > now() - MINUTE) return 'enough for now';      // or someone could fill a customer's inbox, or use up our 100 free emails a day
  if (every.n >= ALL_PER_DAY) { console.error('sign-in emails: the limit for today is reached'); return 'enough for today'; }
  const last = now(); await keep('amail-all', { ...every, n: every.n + 1 }); await keep(k, { ...sent, n: sent.n + 1, last });
  const link = `${site(env)}/account/#link=${await seal(env, 'link', email, now() + LINK)}`;      // after the #, so it never reaches a server's log
  const lines = ['Open this link to see your key, reinstall the Journal or manage your plan. It works for 15 minutes.', 'If you didn’t ask for this, ignore this email. Don’t forward it: the link shows your key.'];
  const res = await fetchFn('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(10000), headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'user-agent': 'the-void/1.0' },      // Resend refuses requests that don't say who is asking
    body: JSON.stringify({ from: 'The Void <signin@gethevoid.com>', to: [email], reply_to: 'support@gethevoid.com', subject: 'Your sign-in link for The Void', text: `${lines[0]}\n\n${link}\n\n${lines[1]}`,
      html: `<div style="font:16px/1.5 system-ui,sans-serif;color:#16181a;max-width:480px"><p>${lines[0]}</p><p style="margin:28px 0"><a href="${link}" style="background:#16181a;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none">Open your Journal page</a></p><p style="color:#5c6266">${lines[1]}</p></div>` }) }).catch((e) => ({ ok: false, status: e.name }));
  if (!res.ok) { await keep(k, { ...sent, last }); throw new Error(`Resend said ${res.status}`); }      // it never arrived, so it doesn't count toward their five
  return 'sent';
}

export async function accountApi(request, env, path, { later = (p) => p, fetchFn = fetch, now = () => Date.now() } = {}) {
  const say = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'access-control-allow-origin': site(env), vary: 'origin' } });
  if (request.method !== 'POST' || !['/account/link', '/account/open'].includes(path)) return say({ error: 'Not found.' }, 404);
  if (!env.SIGNING_KEY || !env.RESEND_API_KEY) return say({ error: 'Sign-in isn’t working right now. Email support@gethevoid.com from the address you paid with.' }, 503);
  try {
    if (Number(request.headers.get('content-length')) > 2000) return say({ error: 'Too long.' }, 413);
    const text = await request.text(); if (text.length > 2000) return say({ error: 'Too long.' }, 413);
    let b; try { b = JSON.parse(text); } catch { b = null; } if (!b || typeof b !== 'object') return say({ error: 'Not readable.' }, 400);
    const slow = async (key) => !(await env.TRIES.limit({ key })).success;
    if (path === '/account/link') {
      if (await slow(`account:${request.headers.get('cf-connecting-ip')}`)) return say({ error: 'Too many tries. Wait a minute.' }, 429);
      const email = emailOf(b.email); if (!email) return say({ error: 'That email looks incomplete. It should look like name@example.com.' }, 400);
      later(sendLink(email, env, fetchFn, now).catch((e) => console.error('sign-in email', e.message))); return say({ ok: true });
    }
    const byLink = 'link' in b, email = await opened(env, byLink ? 'link' : 'pass', byLink ? b.link : b.pass, now);
    if (!email) return say({ error: byLink ? 'That link has run out. Ask for a new one.' : 'Sign in again.' }, 401);
    if (await slow(`account-open:${email}`)) return say({ error: 'That was a lot at once. Wait a minute, then refresh.' }, 429);
    const has = (await find(email, env, now)).sort((x, y) => !!y.key - !!x.key);      // what works comes first
    return say({ email, has, ...(byLink ? { pass: await seal(env, 'pass', email, now() + PASS) } : {}) });
  } catch (e) { console.error('account', path, e.message); return say({ error: 'That did not work. Try again in a minute.' }, 503); }
}
