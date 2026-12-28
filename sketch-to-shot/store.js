// Saves in this browser (IndexedDB). On claude.ai it also keeps a private copy with the person's account,
// so a project survives cleared browser data and opens on another device. Newest copy of each item wins.
const open = new Promise((ok, no) => { try { const r = indexedDB.open('storyboard', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } });
open.catch(() => { }); const mem = new Map();
const tx = async (mode, fn) => { const db = await open; return new Promise((ok, no) => { const t = db.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); };
let cloud = null, base = '', onstate = () => { }; const wait = new Map();
export const status = f => { onstate = f; };
export async function all() { try { const [k, v] = await Promise.all([tx('readonly', s => s.getAllKeys()), tx('readonly', s => s.getAll())]); k.forEach((x, i) => mem.set(x, v[i])); } catch { onstate('Not saved: this browser blocks storage. Use “Save a copy”.'); } return mem; }
export async function put(key, value, { sync = true } = {}) {
  mem.set(key, value); let ok = true;
  try { await tx('readwrite', s => s.put(value, key)); } catch { ok = false; }
  if (!sync || key.startsWith('s_')) return;
  if (!cloud) return onstate(ok ? 'Saved in this browser' : 'Not saved: this browser blocks storage. Use “Save a copy”.');
  onstate('Saving…'); clearTimeout(wait.get(key)); wait.set(key, setTimeout(() => push(key), 900));
}
const busy = new Map();
function push(key) { // one write at a time per item
  const run = (busy.get(key) || Promise.resolve()).then(async () => { const v = mem.get(key); try { await cloud.doc(base + '/' + key).set({ j: JSON.stringify(v), updated: v.updated }); wait.delete(key); if (!wait.size) onstate('Saved to your account'); } catch { wait.delete(key); onstate('Saved in this browser only'); } });
  busy.set(key, run); return run;
}
export async function connect(onnew) {
  try {
    if (!window.claude?.use) return; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = db && user && await user.id(); if (!id) return;
    base = 'data/users/' + id; const snap = await db.collection(base).get(); if (snap.metadata?.fromCache) return; cloud = db;
    const seen = new Map(), fresh = [];
    snap.docs.forEach(d => { const x = d.data(); seen.set(d.id, x.updated); if (x.updated > (mem.get(d.id)?.updated || 0)) { try { const v = JSON.parse(x.j); mem.set(d.id, v); tx('readwrite', s => s.put(v, d.id)).catch(() => { }); fresh.push(d.id); } catch { } } });
    onstate('Saved to your account'); if (fresh.length) onnew(fresh);
    for (const [k, v] of mem) if (/^[pf]_/.test(k) && v.updated > 1 && v.updated > (seen.get(k) || 0)) await push(k);
  } catch { cloud = null; }
}
