// The Daily CTP server. It keeps each player's one throw a day, and works out where it landed itself: a score sent by a browser is never used.
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import { challenge, dayAt, zone } from '../day.js';
import { play } from '../flight.js';
import { place } from '../real.js';
import crockett1 from '../courses/crockett-1/hole.json';

const LAND = { 'crockett-1': crockett1 }, OB = 1e6, TOP = 50;
const rude = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const num = (x, a, b) => typeof x === 'number' && x >= a && x <= b;
export function score(day, t) {
  const c = challenge(day), hole = place(LAND[c.course.id], c.seed), o = play(t, hole), r = { ...o, x: o.s.p[0], z: o.s.p[2] };
  return { ft: +o.ft.toFixed(3), zone: zone(r, hole), place: (o.ob ? OB : 0) + (o.ace ? 0 : Math.max(1, Math.round(o.ft * 12))) };
}
score(1, { disc: 2, hand: 1, power: .9, aim: 0, tilt: 0, loft: 4 });   // reads the land as the server starts, so no player waits for it

// Only a throw the game itself could make: today's disc, sliders within range, and rounded the way the game rounds them
function legal(t, day) {
  if (!t || t.disc !== challenge(day).disc || (t.hand !== 1 && t.hand !== -1) || !num(t.power, .06, 1) || !num(t.aim, -30, 30) || !num(t.tilt, -35, 35) || !num(t.loft, 0, 12)) return null;
  return { disc: t.disc, hand: t.hand, power: +t.power.toFixed(4), aim: +t.aim.toFixed(2), tilt: +t.tilt.toFixed(1), loft: +t.loft.toFixed(1) };
}
// Days turn over at each player's own midnight, so a day is open while it is that date somewhere on Earth
const newest = now => dayAt(now + 14 * 36e5), oldest = now => dayAt(now - 12 * 36e5);
const tidy = s => String(s ?? '').normalize('NFKC').replace(/[\p{C}\p{M}\s]+/gu, ' ').trim().slice(0, 16).trim();

const json = (body, status = 200, more = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...more } });
class Refused extends Error { constructor(status, code) { super(code); this.status = status; } }
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const COOKIE = 'ctp', keyOf = req => (req.headers.get('cookie') || '').match(/(?:^|;\s*)ctp=([\w-]{40,60})(?:;|$)/)?.[1];
const whoIs = async (req, env) => { const k = keyOf(req); return k ? env.DB.prepare('SELECT id, name, hidden FROM players WHERE key = ?').bind(await hash(k)).first() : null; };
async function join(env) {
  const key = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO players (id, key, made) VALUES (?, ?, ?)').bind(id, await hash(key), Date.now()).run(); return { me: { id, name: null, hidden: 0 }, key };
}
const cookie = (url, key) => ({ 'set-cookie': `${COOKIE}=${key}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}` });

// Everything the page shows: the day's leaderboard, plus this player's name, place and score log
async function state(env, me, day) {
  const SHOWN = 'FROM scores s JOIN players p ON p.id = s.player WHERE s.day = ?1 AND p.name IS NOT NULL AND p.hidden = 0';
  const ask = [env.DB.prepare(`SELECT s.player, p.name, s.ft, s.zone, s.place ${SHOWN} ORDER BY s.place, s.at LIMIT ${TOP}`).bind(day), env.DB.prepare(`SELECT count(*) n ${SHOWN}`).bind(day)];
  if (me) ask.push(env.DB.prepare('SELECT day, throw, ft, zone, place, at FROM scores WHERE player = ? ORDER BY day DESC LIMIT 1000').bind(me.id));
  const [top, all, log] = await env.DB.batch(ask), mine = log?.results.find(r => r.day === day); let rank = 0;
  const rows = top.results.map((r, i) => { if (!i || r.place !== top.results[i - 1].place) rank = i + 1; return { rank, name: r.name, ft: r.ft, zone: r.zone, ...(r.player === me?.id && { me: true }) }; });
  if (mine && me.name && !me.hidden && !rows.some(r => r.me)) { const { n } = await env.DB.prepare(`SELECT count(*) n ${SHOWN} AND s.place < ?2`).bind(day, mine.place).first(); rows.push({ rank: n + 1, name: me.name, ft: mine.ft, zone: mine.zone, me: true }); }
  return { day, rows, players: all.results[0].n, name: me?.name ?? null, days: Object.fromEntries((log?.results || []).map(r => [r.day, { t: JSON.parse(r.throw), ft: r.ft, zone: r.zone, at: r.at }])) };
}

async function body(req) {
  const o = req.headers.get('origin'); if (!o || o !== new URL(req.url).origin) throw new Refused(403, 'origin'); if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) throw new Refused(415, 'type');
  if (!(+req.headers.get('content-length') <= 1000)) throw new Refused(413, 'size'); const s = await req.text(); try { const b = JSON.parse(s); if (b && typeof b === 'object') return b; } catch {} throw new Refused(400, 'json');
}
async function api(req, env, url) {
  const now = Date.now(), post = req.method === 'POST', path = url.pathname.slice(5), whole = d => { if (!Number.isInteger(d) || d < 1 || d > newest(now)) throw new Refused(400, 'day'); return d; };
  if (post && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || 'local' })).success) throw new Refused(429, 'slow down');
  if (path === 'state' && req.method === 'GET') return json(await state(env, await whoIs(req, env), whole(+url.searchParams.get('day'))));
  if (!post) throw new Refused(404, 'none');
  if (path === 'throw') {
    const b = await body(req), day = whole(b.day); if (day < oldest(now)) throw new Refused(409, 'day over'); const t = legal(b.throw, day); if (!t) throw new Refused(400, 'throw');
    let me = await whoIs(req, env), more = {}; if (!me) { const j = await join(env); me = j.me; more = cookie(url, j.key); }
    const s = score(day, t); await env.DB.prepare('INSERT INTO scores (day, player, throw, ft, zone, place, at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(day, me.id, JSON.stringify(t), s.ft, s.zone, s.place, now).run();
    return json(await state(env, me, day), 200, more);
  }
  if (path === 'name') {
    const b = await body(req), day = whole(b.day), name = tidy(b.name), me = await whoIs(req, env); if (!me) throw new Refused(401, 'throw first'); if (!/[\p{L}\p{N}]/u.test(name)) throw new Refused(400, 'name'); if (rude.hasMatch(name)) throw new Refused(422, 'rude');
    await env.DB.prepare('UPDATE players SET name = ? WHERE id = ?').bind(name, me.id).run(); return json(await state(env, { ...me, name }, day));
  }
  if (path === 'forget') {   // deletes the player and every score they made
    await body(req); const me = await whoIs(req, env); if (me) await env.DB.batch([env.DB.prepare('DELETE FROM scores WHERE player = ?').bind(me.id), env.DB.prepare('DELETE FROM players WHERE id = ?').bind(me.id)]);
    return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax` });
  }
  throw new Refused(404, 'none');
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url); if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
    try { return await api(req, env, url); } catch (e) { if (e instanceof Refused) return json({ error: e.message }, e.status); console.error(JSON.stringify({ path: url.pathname, error: String(e?.stack || e) })); return json({ error: 'server' }, 500); }
  },
};
