// Groups of friends. A group is a name and a code nobody could guess: whoever has its link can join, and only members see its scores
const MOST = 50, EACH = 10, CODE = /^[a-z2-9]{12}$/;
const made = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
// The week runs Monday to Sunday. Points by where each throw ended, so a missed day costs you and one bad day does not
export const monday = n => n - (n + 1) % 7;
const POINTS = 'CASE s.zone WHEN 0 THEN 10 WHEN 1 THEN 5 WHEN 2 THEN 3 WHEN 3 THEN 2 WHEN 4 THEN 1 ELSE 0 END';
// Each of a player's groups, with today's throws best first, then those yet to throw
export async function groupsOf(env, me, day) {
  const from = monday(day), [one, two] = await env.DB.batch([env.DB.prepare('SELECT g.code, g.name title, p.id, p.name, s.ft, s.zone, s.place FROM members mine JOIN crews g ON g.code = mine.crew JOIN members m ON m.crew = g.code JOIN players p ON p.id = m.player LEFT JOIN scores s ON s.player = p.id AND s.day = ?2 WHERE mine.player = ?1 AND p.name IS NOT NULL AND (p.hidden = 0 OR p.id = ?1) ORDER BY mine.at, g.code, s.place IS NULL, s.place, s.at, p.name').bind(me.id, day),
    env.DB.prepare(`SELECT m.crew code, p.id, p.name, sum(CASE WHEN s.day >= ?2 THEN ${POINTS} ELSE 0 END) now, sum(s.day >= ?2) n, sum(CASE WHEN s.day < ?2 THEN ${POINTS} ELSE 0 END) was FROM members mine JOIN members m ON m.crew = mine.crew JOIN players p ON p.id = m.player LEFT JOIN scores s ON s.player = p.id AND s.day BETWEEN ?2 - 7 AND ?3 WHERE mine.player = ?1 AND p.name IS NOT NULL AND (p.hidden = 0 OR p.id = ?1) GROUP BY m.crew, p.id ORDER BY m.crew, now DESC, n DESC, p.name`).bind(me.id, from, day)]), rows = one.results, all = [];
  for (const r of rows) { let g = all.at(-1); if (g?.code !== r.code) all.push(g = { code: r.code, name: r.title, rows: [] }); const up = g.rows.at(-1), i = g.rows.length; g.rows.push({ name: r.name, ...(r.id === me.id && { me: true }), ...(r.place !== null && { ft: r.ft, zone: r.zone, place: r.place, rank: up?.place === r.place ? up.rank : i + 1 }) }); }
  for (const g of all) {
    for (const r of g.rows) delete r.place; const w = two.results.filter(r => r.code === g.code), best = Math.max(0, ...w.map(r => r.was)); let rank = 0;
    g.week = w.map((r, i) => { if (!i || r.now !== w[i - 1].now) rank = i + 1; return { rank, name: r.name, points: r.now, throws: r.n || 0, ...(r.id === me.id && { me: true }) }; }); if (best) g.last = { points: best, names: w.filter(r => r.was === best).map(r => r.name) };
  } return all;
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
