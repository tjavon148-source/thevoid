// Signs personal keys for The Void. A key is  VOID1.<payload>.<signature>  (all base64url).
// The payload is {"u":"<discord user id>","k":"buyer|gift|giveaway"}. The extension holds only the PUBLIC key and checks
// the signature on the buyer's own computer, so nothing is sent anywhere. The private key is the Worker secret SIGNING_KEY
// (a base64 32-byte seed) and must never be committed or pasted into chat.
const PKCS8_ED25519_PREFIX = Uint8Array.from([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20]);
export const KINDS = ['buyer', 'gift', 'giveaway'];

const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function signer(seedB64) {
  if (!seedB64) throw new Error('no-signing-key');
  const seed = fromB64(seedB64.trim());
  if (seed.length !== 32) throw new Error('bad-signing-key');
  const pkcs8 = new Uint8Array(PKCS8_ED25519_PREFIX.length + 32);
  pkcs8.set(PKCS8_ED25519_PREFIX); pkcs8.set(seed, PKCS8_ED25519_PREFIX.length);
  const key = await crypto.subtle.importKey('pkcs8', pkcs8, { name: 'Ed25519' }, false, ['sign']);
  return async (text) => b64u(new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, key, new TextEncoder().encode(text))));
}

// Monthly keys:  VOID2.<payload>.<signature>. The payload is {"u":number,"s":state,"p":paid until,"e":stops working,"t":made at}, times in seconds.
export async function signPass(seedB64, { u, s, p, e, t }) {
  if (!/^9\d{19}$/.test(String(u)) || ![p, e, t].every(Number.isSafeInteger)) throw new Error('bad-pass');
  const body = `VOID2.${b64u(new TextEncoder().encode(JSON.stringify({ u: String(u), s, p, e, t })))}`;
  return `${body}.${await (await signer(seedB64))(body)}`;
}
/** The payload when we signed this key, else null. Signing the same text again gives the same signature, so no second key is needed. */
export async function passIsOurs(seedB64, raw) {
  const m = /^(VOID2\.([A-Za-z0-9_-]{20,400}))\.([A-Za-z0-9_-]{86})$/.exec(String(raw || '').trim());
  if (!m) return null;
  const want = await (await signer(seedB64))(m[1]);
  let d = want.length ^ m[3].length; for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ m[3].charCodeAt(i);
  if (d) return null;
  try { return JSON.parse(new TextDecoder().decode(fromB64(m[2].replace(/-/g, '+').replace(/_/g, '/')))); } catch { return null; }
}

export async function signKey(seedB64, userId, kind = 'buyer') {
  if (!seedB64) throw new Error('no-signing-key');
  if (!/^\d{5,25}$/.test(String(userId))) throw new Error('bad-user');
  if (!KINDS.includes(kind)) throw new Error('bad-kind');
  const payload = b64u(new TextEncoder().encode(JSON.stringify({ u: String(userId), k: kind })));
  return `VOID1.${payload}.${await (await signer(seedB64))(`VOID1.${payload}`)}`;
}
