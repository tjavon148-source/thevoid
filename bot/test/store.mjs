/** A stand-in for Cloudflare's storage: get one or many, put, delete, list in pages. */
export const store = (m = new Map()) => ({ m, get: async (k) => (Array.isArray(k) ? new Map(k.map((x) => [x, m.get(x) ?? null])) : m.get(k) ?? null), put: async (k, v) => { m.set(k, v); }, delete: async (k) => { m.delete(k); },
  list: async ({ prefix, cursor }) => { const l = [...m.keys()].filter((k) => k.startsWith(prefix)).sort(), at = Number(cursor || 0); return { keys: l.slice(at, at + 3).map((name) => ({ name })), list_complete: at + 3 >= l.length, cursor: String(at + 3) }; } });
