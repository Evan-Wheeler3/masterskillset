// The shared leaderboard, kept in the artifact's own database. One record per player: a name, and each day's throw.
// Scores are never taken on trust: game.js flies every saved throw again to find where it really lands.
const num = (x, a, b) => typeof x === 'number' && x >= a && x <= b, clean = s => String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 16);
export const tidy = clean;
const legal = t => t && num(t.power, 0, 1) && num(t.aim, -30, 30) && num(t.tilt, -35, 35) && num(t.loft, 0, 12) && (t.hand === 1 || t.hand === -1) && Number.isInteger(t.disc);

// state: wait, on, slow (still trying), off (no database here), read (may look but not post)
export const board = { state: 'wait', id: null, me: null, players: [] };
let db = null, tell = () => {};
const set = s => { board.state = s; tell(); };
export async function connect(changed) {
  tell = changed; const ask = self.claude?.use?.bind(self.claude); if (!ask) return set('off');
  const late = setTimeout(() => { if (board.state === 'wait') set('slow'); }, 10000);
  try {
    const user = await ask('user'); db = await ask('db'); board.id = await user?.id?.() ?? null; if (!db || !board.id) { clearTimeout(late); return set('off'); }
    const may = await user.can('data.write'), open = may === false ? 'read' : 'on';
    db.collection('players').limit(1000).onSnapshot(s => {
      board.players = s.docs.map(d => { const v = d.data() || {}, days = {}; for (const [n, e] of Object.entries(v.days && typeof v.days === 'object' ? v.days : {})) if (/^\d{1,5}$/.test(n) && legal(e?.t)) days[n] = { t: e.t, ft: num(e.ft, 0, 5000) ? e.ft : null, z: num(e.z, 0, 6) ? e.z : null, at: num(e.at, 0, 1e14) ? e.at : 9e14 }; return { id: d.id, name: clean(v.name) || 'No name', days }; });
      board.me = board.players.find(p => p.id === board.id) || null; if (!s.metadata.fromCache) { clearTimeout(late); if (board.state !== 'read') board.state = open; } tell();
    }, () => { clearTimeout(late); set('off'); });
  } catch { clearTimeout(late); set('off'); }
}
let queue = Promise.resolve();
// Saves a name and any new days. Days already there are left as they are, so the first throw of a day stands
export function post(name, days) {
  return queue = queue.catch(() => {}).then(async () => {
    const ref = db.doc(`players/${board.id}`), old = await ref.get(), had = old.exists ? old.data().days || {} : {}, add = Object.fromEntries(Object.entries(days).filter(([n]) => !had[n]));
    if (old.exists && old.data().name === name && !Object.keys(add).length) return;
    try { await (old.exists ? ref.update({ name, days: add }) : ref.set({ name, days: add })); } catch (e) { if (e?.code === 'invalid_argument') set('read'); throw e; }
  });
}
