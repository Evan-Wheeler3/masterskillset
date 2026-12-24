// Groups of friends. A group is a name and a code nobody could guess: whoever has its link can join, and only members see its scores
const MOST = 50, EACH = 10, CODE = /^[a-z2-9]{12}$/;
const made = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
// Each of a player's groups, with today's throws best first, then those yet to throw
export async function groupsOf(env, me, day) {
  const rows = (await env.DB.prepare('SELECT g.code, g.name title, p.id, p.name, s.ft, s.zone, s.place FROM members mine JOIN crews g ON g.code = mine.crew JOIN members m ON m.crew = g.code JOIN players p ON p.id = m.player LEFT JOIN scores s ON s.player = p.id AND s.day = ?2 WHERE mine.player = ?1 AND p.name IS NOT NULL AND (p.hidden = 0 OR p.id = ?1) ORDER BY mine.at, g.code, s.place IS NULL, s.place, s.at, p.name').bind(me.id, day).all()).results, all = [];
  for (const r of rows) { let g = all.at(-1); if (g?.code !== r.code) all.push(g = { code: r.code, name: r.title, rows: [] }); const up = g.rows.at(-1), i = g.rows.length; g.rows.push({ name: r.name, ...(r.id === me.id && { me: true }), ...(r.place !== null && { ft: r.ft, zone: r.zone, place: r.place, rank: up?.place === r.place ? up.rank : i + 1 }) }); }
  for (const g of all) for (const r of g.rows) delete r.place; return all;
}
export async function peek(env, me, code, Refused) {   // what an invitation shows
  if (!CODE.test(code || '')) throw new Refused(400, 'code'); const g = await env.DB.prepare('SELECT name, (SELECT count(*) FROM members WHERE crew = code) n, EXISTS (SELECT 1 FROM members WHERE crew = code AND player = ?2) in_ FROM crews WHERE code = ?1').bind(code, me?.id ?? '').first(); if (!g) throw new Refused(404, 'no group');
  return { name: g.name, players: g.n, in: !!g.in_ };
}
export async function start(env, me, name, now, Refused) {
  const code = made(), r = await env.DB.batch([env.DB.prepare(`INSERT INTO crews (code, name, made) SELECT ?1, ?2, ?3 WHERE (SELECT count(*) FROM members WHERE player = ?4) < ${EACH}`).bind(code, name, now, me.id), env.DB.prepare('INSERT INTO members (crew, player, at) SELECT code, ?2, ?3 FROM crews WHERE code = ?1').bind(code, me.id, now)]);
  if (!r[1].meta.changes) throw new Refused(409, 'enough'); return code;
}
export async function enter(env, me, code, now, Refused) {
  const g = await peek(env, me, code, Refused); if (g.in) return;
  const r = await env.DB.prepare(`INSERT INTO members (crew, player, at) SELECT code, ?2, ?3 FROM crews WHERE code = ?1 AND (SELECT count(*) FROM members WHERE crew = ?1) < ${MOST} AND (SELECT count(*) FROM members WHERE player = ?2) < ${EACH} ON CONFLICT DO NOTHING`).bind(code, me.id, now).run(); if (!r.meta.changes) throw new Refused(409, 'full');
}
export const EMPTY = 'DELETE FROM crews WHERE NOT EXISTS (SELECT 1 FROM members WHERE crew = code)';
export const leave = (env, me, code) => env.DB.batch([env.DB.prepare('DELETE FROM members WHERE crew = ? AND player = ?').bind(String(code), me.id), env.DB.prepare('DELETE FROM crews WHERE code = ?1 AND NOT EXISTS (SELECT 1 FROM members WHERE crew = ?1)').bind(String(code))]);
