// Persistencia local + codificación de mundos para compartir por enlace.
const KEY = 'pmaker.levels', DRAFT = 'pmaker.draft';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const newId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);

export const Store = {
  all: () => read(KEY, []),
  save(data) {
    data.id ??= newId();
    write(KEY, [data, ...Store.all().filter(l => l.id !== data.id)]);
    return data.id;
  },
  remove: id => write(KEY, Store.all().filter(l => l.id !== id)),
  draft: { get: () => read(DRAFT, null), set: d => write(DRAFT, d) },
};

// JSON -> deflate -> base64url  (un mundo de 80x16 queda en ~200-400 caracteres)
const toB64 = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export async function encodeLevel({ name, rows, rot }) {
  return toB64(await pipe(new TextEncoder().encode(JSON.stringify({ name, rows, rot })), new CompressionStream('deflate-raw')));
}
export async function decodeLevel(code) {
  return JSON.parse(new TextDecoder().decode(await pipe(fromB64(code), new DecompressionStream('deflate-raw'))));
}
export async function shareLink(data) {
  return `${location.origin}${location.pathname}#lvl=${await encodeLevel(data)}`;
}
