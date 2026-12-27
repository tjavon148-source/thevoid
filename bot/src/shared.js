// Small things more than one file needs.
export const enc = new TextEncoder(), b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/** Compares fingerprints, so neither the length nor the first wrong letter shows in the timing. */
export async function same(a, b) {
  const print = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s))), [x, y] = await Promise.all([print(a), print(b)]);
  let d = 0; for (let i = 0; i < 32; i++) d |= x[i] ^ y[i];
  return d === 0;
}
export async function hmac(secret, text) { return b64u(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(text))); }
export async function many(kv, names) {      // up to 100 at a time, which Cloudflare counts as one question
  const out = new Map(); for (let i = 0; i < names.length; i += 100) for (const [k, v] of await kv.get(names.slice(i, i + 100))) if (v) out.set(k, v);
  return out;
}
export async function all(kv, prefix) {
  const names = []; let cursor;
  do { const r = await kv.list({ prefix, cursor }); names.push(...r.keys.map((k) => k.name)); cursor = r.list_complete ? undefined : r.cursor; } while (cursor);
  return [...await many(kv, names)].map(([k, v]) => [k.slice(prefix.length), v]);
}
