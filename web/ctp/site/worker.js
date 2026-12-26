// The Daily CTP server. It gives each player one wind and one throw a day, and works out where it landed itself: a score sent by a browser is never used.
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from '@simplewebauthn/server';
import { ALL, challenge, dayAt, rules, zone } from '../day.js';
import { DISCS, play } from '../flight.js';
import { NAMES, skyOf } from '../mood.js';
import { place } from '../real.js';
import { change, windFor } from './winds.js';
import { EMPTY, enter, groupsOf, leave, peek, start } from './groups.js';
import { answer, clear, leave as toGoogle, ready } from './google.js';
import { ask as remind, fits, key as signer, rounds, stop, zoned } from './remind.js';

const LAND = {}, OB = 1e6, TOP = 50;
const rude = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
const num = (x, a, b) => typeof x === 'number' && x >= a && x <= b;
// Each hole's land is read when it is first needed, then kept
const land = (env, id) => LAND[id] ||= env.ASSETS.fetch(`https://assets/courses/${id}/play.json`).then(r => { if (!r.ok) throw Error(`land ${id} ${r.status}`); return r.json(); }).catch(e => { delete LAND[id]; throw e; });
export async function score(env, day, t, wind, course, look) {   // course, look: an owner's test
  const hole = place(await land(env, (course || challenge(day).course).id), wind, course ? 0 : rules(day), skyOf(course ? look : challenge(day).look)), o = play(t, hole), r = { ...o, x: o.s.p[0], z: o.s.p[2] };
  return { lie: [...o.s.p, ...o.s.n].map(v => +v.toFixed(3)), ft: +o.ft.toFixed(3), zone: zone(r, hole), place: (o.ob ? OB : 0) + (o.ace ? 0 : Math.max(1, Math.round(o.ft * 12))) };
}

// Only a throw the game itself could make: today's disc, sliders within range, and rounded the way the game rounds them
function legal(t, day, any = false) {   // any: an owner's test, with whichever disc
  if (!t || (any ? !(Number.isInteger(t.disc) && t.disc > 3 && DISCS[t.disc]) : t.disc !== challenge(day).disc) || (t.hand !== 1 && t.hand !== -1) || !num(t.power, .06, 1) || !num(t.aim, -30, 30) || !num(t.tilt, -35, 35) || !num(t.loft, 0, 12)) return null;
  return { disc: t.disc, hand: t.hand, power: +t.power.toFixed(4), aim: +t.aim.toFixed(2), tilt: +t.tilt.toFixed(1), loft: +t.loft.toFixed(1) };
}
// Days turn over at each player's own midnight, so a day is open while it is that date somewhere on Earth
const newest = now => dayAt(now + 14 * 36e5), oldest = now => dayAt(now - 12 * 36e5);
const tidy = (s, most = 16) => String(s ?? '').normalize('NFKC').replace(/[\p{C}\p{M}\s]+/gu, ' ').trim().slice(0, most).trim();

const json = (body, status = 200, more = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...more } });
class Refused extends Error { constructor(status, code) { super(code); this.status = status; } }
const named = (s, most) => { const n = tidy(s, most); if (!/[\p{L}\p{N}]/u.test(n)) throw new Refused(400, 'name'); if (rude.hasMatch(n)) throw new Refused(422, 'rude'); return n; };
const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const COOKIE = 'ctp', keyOf = req => (req.headers.get('cookie') || '').match(/(?:^|;\s*)ctp=([\w-]{40,60})(?:;|$)/)?.[1];
const whoIs = async (req, env) => { const k = keyOf(req); return k ? env.DB.prepare('SELECT id, name, hidden, owner, gone, EXISTS (SELECT 1 FROM passkeys WHERE player = players.id) face, EXISTS (SELECT 1 FROM googles WHERE player = players.id) google FROM players WHERE key = ?1 OR id = (SELECT player FROM devices WHERE hash = ?1)').bind(await hash(k)).first().then(p => p && { ...p, saved: p.face || p.google }) : null; };
const fresh = () => b64(crypto.getRandomValues(new Uint8Array(32))), b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''), un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function join(env) {
  const key = fresh(), id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO players (id, key, made) VALUES (?, ?, ?)').bind(id, await hash(key), Date.now()).run(); return { me: { id, name: null, hidden: 0 }, key };
}
const cookie = (url, key) => ({ 'set-cookie': `${COOKIE}=${key}; Path=/; Max-Age=34560000; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}` });

// This browser stops being whoever it was. A saved account can always be signed in to again
const part = async (env, req) => { const h = await hash(keyOf(req) || ''); return [env.DB.prepare('DELETE FROM devices WHERE hash = ?').bind(h), env.DB.prepare('UPDATE players SET key = ? WHERE key = ?').bind(await hash(fresh()), h)]; };
const holds = async (env, me) => !!(await env.DB.prepare('SELECT 1 WHERE EXISTS (SELECT 1 FROM scores WHERE player = ?1) OR EXISTS (SELECT 1 FROM members WHERE player = ?1)').bind(me.id).first());
// Signs this browser in to an account. What it had played joins that account only if nobody has saved it and the person says it is theirs, so signing in on a friend's phone never takes the friend's scores. Being an owner is never handed on
async function signIn(env, req, url, me, to, mine, more = []) {
  const key = fresh(), S = (q, ...a) => env.DB.prepare(q).bind(...a), work = [...more]; let join = me && me.id !== to && !me.saved; if (join && me.owner) throw new Refused(409, 'owner'); if (join && !mine && await holds(env, me)) throw new Refused(409, 'whose');
  if (me && !join) work.push(...await part(env, req));
  if (join) work.push(
    S('INSERT INTO deals (player, day, mph, deg) SELECT ?1, day, mph, deg FROM deals d WHERE player = ?2 AND EXISTS (SELECT 1 FROM scores s WHERE s.player = ?2 AND s.day = d.day) AND NOT EXISTS (SELECT 1 FROM scores s WHERE s.player = ?1 AND s.day = d.day) ON CONFLICT (player, day) DO UPDATE SET mph = excluded.mph, deg = excluded.deg', to, me.id),
    S('INSERT INTO scores (day, player, throw, ft, zone, place, at, air, lie) SELECT day, ?1, throw, ft, zone, place, at, air, lie FROM scores WHERE player = ?2 ON CONFLICT DO NOTHING', to, me.id),
    S('UPDATE players SET name = coalesce(name, ?1) WHERE id = ?2', me.gone ? null : me.name, to), S('UPDATE devices SET player = ?1 WHERE player = ?2', to, me.id), S('INSERT INTO members (crew, player, at) SELECT crew, ?1, at FROM members WHERE player = ?2 ON CONFLICT DO NOTHING', to, me.id), S('UPDATE reminders SET player = ?1 WHERE player = ?2', to, me.id), ...['scores', 'deals', 'members'].map(t => S(`DELETE FROM ${t} WHERE player = ?`, me.id)), S('DELETE FROM players WHERE id = ?', me.id), S('DELETE FROM boards'));
  work.push(S('INSERT INTO devices (hash, player) VALUES (?, ?)', await hash(key), to)); await env.DB.batch(work); return cookie(url, key);
}
// The day's leaderboard is worked out once and kept, so opening the page costs the same few rows however many play. The more players, the longer it is kept: other people's scores may be a little late, a player's own never is
const KEEP = n => Math.max(10, n * .12) * 1000;
async function rebuild(env, day, now) {
  const SHOWN = 'FROM scores s JOIN players p ON p.id = s.player WHERE s.day = ?1 AND p.name IS NOT NULL AND p.hidden = 0';
  const [top, all] = await env.DB.batch([env.DB.prepare(`SELECT s.player, p.name, s.ft, s.zone, s.place, s.at ${SHOWN} ORDER BY s.place, s.at LIMIT ${TOP}`).bind(day), env.DB.prepare(`SELECT s.place p, sum(p.name IS NOT NULL AND p.hidden = 0) k, count(*) n FROM scores s JOIN players p ON p.id = s.player WHERE s.day = ?1 GROUP BY s.place`).bind(day)]), every = all.results;
  const b = { top: top.results, places: every.filter(r => r.k).map(r => [r.p, r.k]), n: every.reduce((s, r) => s + r.k, 0), every: every.map(r => [r.p, r.n]) };   // every: throws with no name too
  await env.DB.batch([env.DB.prepare('INSERT INTO boards (day, until, data) VALUES (?1, ?2, ?3) ON CONFLICT (day) DO UPDATE SET until = ?2, data = ?3').bind(day, now + (day < oldest(now) ? 6e5 : KEEP(b.n)), JSON.stringify(b)), env.DB.prepare('DELETE FROM boards WHERE day < ?').bind(oldest(now) - 1)]); return b;
}
async function boardOf(env, day, fresh) {
  const now = Date.now(), r = await env.DB.prepare('SELECT until, data FROM boards WHERE day = ?').bind(day).first(); if (!r) return rebuild(env, day, now); const b = JSON.parse(r.data);
  if (fresh && b.n < 200) return rebuild(env, day, now); if (r.until > now) return b;
  const mine = await env.DB.prepare('UPDATE boards SET until = ?1 WHERE day = ?2 AND until = ?3 RETURNING day').bind(now + 15000, day, r.until).first(); return mine ? rebuild(env, day, now) : b;   // when it runs out, one visitor works it out and the rest use the last one
}
// The share of the day's other throws that finished further away, once there are enough to mean anything
const CROWD = 20, beat = (b, place) => { const all = b.every || [], n = all.reduce((s, r) => s + r[1], 0) - 1; return n < CROWD ? null : Math.floor(100 * all.reduce((s, [p, k]) => s + (p > place ? k : 0), 0) / n); };
// How a day ended: the best few, how many played, and this player's own place
async function ended(env, me, day) {
  const b = await boardOf(env, day), mine = me && await env.DB.prepare('SELECT ft, zone, place FROM scores WHERE player = ? AND day = ?').bind(me.id, day).first(); let rank = 0;
  const rows = b.top.slice(0, 10).map((r, i) => { if (!i || r.place !== b.top[i - 1].place) rank = i + 1; return { rank, name: r.name, ft: r.ft, zone: r.zone, ...(r.player === me?.id && { me: true }) }; });
  return { day, rows, players: (b.every || []).reduce((s, r) => s + r[1], 0), aces: (b.every || []).find(r => r[0] === 0)?.[1] || 0, ...(mine && { mine: { ft: mine.ft, zone: mine.zone, beat: beat(b, mine.place), ...(me.name && !me.hidden && { rank: 1 + b.places.reduce((s, [p, n]) => s + (p < mine.place ? n : 0), 0) }) } }) };
}
// Everything the page shows: the day's leaderboard, plus this player's name, place and score log
async function state(env, me, day, fresh = false) {   // wind: this player's for the day, or null if they have not started
  const [b, own] = await Promise.all([boardOf(env, day, fresh), me ? env.DB.batch([env.DB.prepare('SELECT s.day, throw, ft, zone, place, at, air, lie, mph, deg FROM scores s LEFT JOIN deals d ON d.player = s.player AND d.day = s.day WHERE s.player = ? ORDER BY s.day DESC LIMIT 1000').bind(me.id), env.DB.prepare('SELECT mph, deg FROM deals WHERE player = ? AND day = ?').bind(me.id, day)]) : []]);
  const [log, dealt] = own, mine = log?.results.find(r => r.day === day), list = b.top.filter(r => r.player !== me?.id); if (mine && me.name && !me.hidden) list.push({ ...mine, player: me.id, name: me.name }); list.sort((x, y) => x.place - y.place || x.at - y.at); let rank = 0;
  const rows = list.map((r, i) => { if (!i || r.place !== list[i - 1].place) rank = i + 1; return { rank, name: r.name, ft: r.ft, zone: r.zone, ...(r.player === me?.id && { me: true }) }; }), at = rows.findIndex(r => r.me), shown = rows.slice(0, TOP);
  if (at >= TOP) shown.push({ ...rows[at], rank: 1 + b.places.reduce((s, [p, n]) => s + (p < mine.place ? n : 0), 0) });
  return { day, rows: shown, players: Math.max(b.n, rows.length), ...(mine && { beat: beat(b, mine.place) }), name: me?.name ?? null, ...(me?.owner && { owner: true }), ...(me?.saved && { saved: true, ways: { face: !!me.face, google: !!me.google } }), ...(env.GOOGLE_ON && { google: true }), wind: dealt?.results[0] || null, days: Object.fromEntries((log?.results || []).map(r => [r.day, { t: { ...JSON.parse(r.throw), ...(r.air && { air: JSON.parse(r.air) }) }, wind: { mph: r.mph ?? 5, deg: r.deg ?? 0 }, ...(r.lie && { lie: JSON.parse(r.lie) }), ft: r.ft, zone: r.zone, at: r.at }])) };
}
// Visitor numbers. Only totals for a day are kept: nothing says who did what. Owners are left out
const EVENTS = ['open', 'new', 'learn', 'share', 'video', 'from share', 'from direct', 'from reddit', 'from facebook', 'from instagram', 'from search', 'from other'];
async function numbers(env, now) {
  const to = newest(now), from = Math.max(1, to - 29), q = (sql) => env.DB.prepare(sql).bind(from), real = 'JOIN players p ON p.id = x.player AND p.owner = 0 WHERE x.day >= ?';
  const [c, d, s] = await env.DB.batch([q('SELECT day, what, n FROM counts WHERE day >= ?'), q(`SELECT x.day, count(*) n FROM deals x ${real} GROUP BY x.day`), q(`SELECT x.day, count(*) n, sum(p.name IS NOT NULL) named, sum(x.zone = 0) aces, sum(EXISTS (SELECT 1 FROM scores y WHERE y.player = x.player AND y.day < x.day)) back, sum(EXISTS (SELECT 1 FROM scores y WHERE y.player = x.player AND y.day = x.day + 1)) next FROM scores x ${real} GROUP BY x.day`)]);
  const days = {}, at = n => days[n] ||= { day: n, open: 0, new: 0, learn: 0, share: 0, from: {}, start: 0, finish: 0, named: 0, aces: 0, back: 0, next: 0 };
  for (const r of c.results) if (r.what.startsWith('from ')) at(r.day).from[r.what.slice(5)] = r.n; else at(r.day)[r.what] = r.n; for (const r of d.results) at(r.day).start = r.n; for (const r of s.results) Object.assign(at(r.day), { finish: r.n, named: r.named, aces: r.aces, back: r.back, next: r.next });
  return { days: Object.values(days).sort((a, b) => b.day - a.day) };
}

async function body(req, most = 1000) {
  const o = req.headers.get('origin'); if (!o || o !== new URL(req.url).origin) throw new Refused(403, 'origin'); if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) throw new Refused(415, 'type');
  if (!(+req.headers.get('content-length') <= most)) throw new Refused(413, 'size'); const s = await req.text(); try { const b = JSON.parse(s); if (b && typeof b === 'object') return b; } catch {} throw new Refused(400, 'json');
}
// Back from Google. Always ends on the game's own page, with a word for how it went
async function google(req, env, url, now) {
  const end = (word, set) => { const h = new Headers({ location: `/?account=${word}`, 'cache-control': 'no-store' }); h.append('set-cookie', clear(url)); if (set) h.append('set-cookie', set['set-cookie']); return new Response(null, { status: 302, headers: h }); };
  if (!ready(env, url) || !(await env.CROWD.limit({ key: req.headers.get('cf-connecting-ip') || 'local' })).success) return end('error'); if (url.searchParams.get('error') === 'access_denied') return end('stopped');
  try {
    const who = await answer(req, env, url); if (!who) return end('error'); const [me, g] = await Promise.all([whoIs(req, env), env.DB.prepare('SELECT player FROM googles WHERE id = ?').bind(who.id).first()]);
    const tie = p => env.DB.batch([env.DB.prepare('INSERT INTO googles (id, player, made) VALUES (?, ?, ?)').bind(who.id, p.id, now), env.DB.prepare('UPDATE players SET gone = NULL WHERE id = ?').bind(p.id)]);
    if (who.how === 'link') { if (!me) return end('error'); if (g) return end(g.player === me.id ? 'in' : 'taken'); if (me.google) return end('has'); await tie(me); return end('linked'); }
    if (g) return end('in', g.player === me?.id ? null : await signIn(env, req, url, me, g.player, who.how === 'mine'));
    if (me && !me.saved) { if (who.how !== 'mine' && (me.owner || await holds(env, me))) return end('whose'); await tie(me); return end('saved'); }
    const j = await join(env); await tie(j.me); if (me) await env.DB.batch(await part(env, req)); return end('new', cookie(url, j.key));
  } catch (e) { if (e instanceof Refused) return end(e.message); console.error(JSON.stringify({ path: url.pathname, error: String(e?.stack || e) })); return end('error'); }
}
async function api(req, env, url) {
  const now = Date.now(), post = req.method === 'POST', path = url.pathname.slice(5), whole = d => { if (!Number.isInteger(d) || d < 1 || d > newest(now)) throw new Refused(400, 'day'); return d; };
  if (post) { const k = keyOf(req); if (!(await env.CROWD.limit({ key: req.headers.get('cf-connecting-ip') || 'local' })).success || k && !(await env.LIMIT.limit({ key: await hash(k) })).success) throw new Refused(429, 'slow down'); }   // each player has their own allowance, so a crowd on one wifi can all play
  if (path === 'state' && req.method === 'GET') return json(await state(env, await whoIs(req, env), whole(+url.searchParams.get('day'))));
  if (path === 'numbers' && req.method === 'GET') { if (!(await whoIs(req, env))?.owner) throw new Refused(403, 'owner only'); return json(await numbers(env, now)); }
  if (path === 'verdicts' && req.method === 'GET') { if (!(await whoIs(req, env))?.owner) throw new Refused(403, 'owner only'); return json(Object.fromEntries((await env.DB.prepare('SELECT hole, ok, note FROM verdicts').all()).results.map(r => [r.hole, { ok: r.ok, note: r.note }]))); }
  if (path === 'ended' && req.method === 'GET') { const day = whole(+url.searchParams.get('day')); if (day < oldest(now) - 1) throw new Refused(400, 'too old'); return json(await ended(env, await whoIs(req, env), day)); }
  // For an owner: names people have picked lately, and group names, to hide any that are not fit to show
  if (path === 'names' && req.method === 'GET') {
    if (!(await whoIs(req, env))?.owner) throw new Refused(403, 'owner only'); const [p, g] = await env.DB.batch([env.DB.prepare('SELECT id, name, hidden, max(s.day) day FROM players JOIN scores s ON s.player = id WHERE name IS NOT NULL AND s.day >= ? GROUP BY id ORDER BY hidden DESC, day DESC, name LIMIT 500').bind(newest(now) - 7), env.DB.prepare('SELECT code, name FROM crews ORDER BY made DESC LIMIT 200')]); return json({ players: p.results, groups: g.results });
  }
  if (path === 'group' && req.method === 'GET') return json(await peek(env, await whoIs(req, env), url.searchParams.get('code'), Refused));
  if (path === 'groups' && req.method === 'GET') { const me = await whoIs(req, env), day = whole(+url.searchParams.get('day')); return json({ groups: me ? await groupsOf(env, me, day) : [] }); }
  if (path === 'remind' && req.method === 'GET') return json({ key: (await signer(env)).open });
  if (path === 'google/back' && req.method === 'GET') return google(req, env, url, now);
  if (!post) throw new Refused(404, 'none');
  if (path === 'group/start' || path === 'group/join') {   // a name is needed, because friends see each other's
    const b = await body(req), day = whole(b.day), title = path === 'group/start' && named(b.title, 24); let me = await whoIs(req, env), more = {}; const name = me?.name ? null : named(b.name); if (!title) await peek(env, me, b.code, Refused);
    if (!me) { const j = await join(env); me = j.me; more = cookie(url, j.key); } const code = title ? await start(env, me, title, now, Refused) : (await enter(env, me, b.code, now, Refused), b.code); if (name) await env.DB.prepare('UPDATE players SET name = ?, gone = NULL WHERE id = ?').bind(name, me.id).run();
    return json({ code, groups: await groupsOf(env, me, day) }, 200, more);
  }
  if (path === 'group/leave') { const b = await body(req), day = whole(b.day), me = await whoIs(req, env); if (!me) throw new Refused(401, 'who'); await leave(env, me, b.code); return json({ groups: await groupsOf(env, me, day) }); }
  if (path === 'remind') {
    const b = await body(req, 2000); if (!fits(b.endpoint)) throw new Refused(400, 'address'); if (b.off) { await stop(env, b.endpoint); return json({ ok: true }); } if (!zoned(b.zone) || !Number.isInteger(b.hour) || !num(b.hour, 0, 23)) throw new Refused(400, 'time');
    let me = await whoIs(req, env), more = {}; if (!me) { const j = await join(env); me = j.me; more = cookie(url, j.key); } await remind(env, me, b, now); return json({ ok: true }, 200, more);
  }
  if (path === 'verdict') {   // an owner says whether a hole is good enough for the daily game
    const b = await body(req), me = await whoIs(req, env); if (!me?.owner) throw new Refused(403, 'owner only'); if (!ALL.some(c => c.id === b.hole) || ![0, 1].includes(b.ok)) throw new Refused(400, 'hole');
    await env.DB.prepare('INSERT INTO verdicts (hole, ok, note, at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (hole) DO UPDATE SET ok = ?2, note = ?3, at = ?4').bind(b.hole, b.ok, String(b.note ?? '').slice(0, 300), now).run(); return json({ ok: true });
  }
  if (path === 'hide') {   // the player still sees their own name, so they have no reason to come back with a worse one
    const b = await body(req); if (!(await whoIs(req, env))?.owner) throw new Refused(403, 'owner only'); if (b.group) await env.DB.prepare("UPDATE crews SET name = 'Friends' WHERE code = ?").bind(String(b.group)).run(); else await env.DB.batch([env.DB.prepare('UPDATE players SET hidden = ? WHERE id = ?').bind(b.hidden ? 1 : 0, String(b.id)), env.DB.prepare('DELETE FROM boards')]); return json({ ok: true });
  }
  // Accounts. A passkey is made and kept by the player's phone, which proves it is them by face, finger or screen lock. The server holds only the public half: no email and no password
  const RP = { id: url.hostname, name: 'Daily CTP' }, ask = async c => { await env.DB.batch([env.DB.prepare('DELETE FROM asks WHERE until < ?').bind(now), env.DB.prepare('INSERT INTO asks (challenge, until) VALUES (?, ?)').bind(c, now + 3e5)]); }, asked = async c => !!(await env.DB.prepare('DELETE FROM asks WHERE challenge = ? AND until > ? RETURNING challenge').bind(c, now).first()), check = f => f().catch(e => { if (e instanceof Refused) throw e; throw new Refused(400, 'passkey'); });
  if (path === 'passkey/new') {
    await body(req); let me = await whoIs(req, env), more = {}; if (!me) { const j = await join(env); me = j.me; more = cookie(url, j.key); } const has = (await env.DB.prepare('SELECT id FROM passkeys WHERE player = ?').bind(me.id).all()).results; if (has.length > 9) throw new Refused(409, 'enough');
    const o = await generateRegistrationOptions({ rpID: RP.id, rpName: RP.name, userName: me.name || 'Daily CTP player', userID: new TextEncoder().encode(me.id), attestationType: 'none', excludeCredentials: has, authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' } }); await ask(o.challenge); return json(o, 200, more);
  }
  if (path === 'passkey/save') {
    const b = await body(req, 8000), me = await whoIs(req, env); if (!me) throw new Refused(401, 'who'); const v = await check(() => verifyRegistrationResponse({ response: b, expectedChallenge: asked, expectedOrigin: url.origin, expectedRPID: RP.id, requireUserVerification: false })); if (!v.verified) throw new Refused(400, 'passkey');
    const c = v.registrationInfo.credential; await env.DB.batch([env.DB.prepare('INSERT INTO passkeys (id, player, public, counter, made) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(c.id, me.id, b64(c.publicKey), c.counter, now), env.DB.prepare('UPDATE players SET gone = NULL WHERE id = ?').bind(me.id)]); return json({ ok: true });
  }
  if (path === 'passkey/ask') { await body(req); const o = await generateAuthenticationOptions({ rpID: RP.id, userVerification: 'preferred' }); await ask(o.challenge); return json(o); }
  if (path === 'passkey/enter') {
    const b = await body(req, 8000), k = typeof b.id === 'string' && await env.DB.prepare('SELECT id, player, public, counter FROM passkeys WHERE id = ?').bind(b.id).first(); if (!k) throw new Refused(404, 'no account');
    const v = await check(() => verifyAuthenticationResponse({ response: b, expectedChallenge: asked, expectedOrigin: url.origin, expectedRPID: RP.id, requireUserVerification: false, credential: { id: k.id, publicKey: un64(k.public), counter: k.counter } })); if (!v.verified) throw new Refused(400, 'passkey');
    return json({ ok: true }, 200, await signIn(env, req, url, await whoIs(req, env), k.player, b.mine === true, [env.DB.prepare('UPDATE passkeys SET counter = ? WHERE id = ?').bind(v.authenticationInfo.newCounter, k.id)]));
  }
  if (path === 'google') {   // how: link adds Google to the account this browser is in. enter signs in. mine signs in and says the throws on this browser are theirs
    const b = await body(req); if (!ready(env, url)) throw new Refused(404, 'off'); if (!['link', 'enter', 'mine'].includes(b.how)) throw new Refused(400, 'how'); const o = await toGoogle(env, url, b.how); return json({ to: o.to }, 200, { 'set-cookie': o.cookie });
  }
  if (path === 'out') { await body(req); const me = await whoIs(req, env); if (me && !me.saved) throw new Refused(409, 'not saved'); if (me) await env.DB.batch(await part(env, req)); return json({ ok: true }, 200, cookie(url, '')); }
  if (path === 'deal') {   // the start of a player's day: their wind, which stays the same however often they ask
    const b = await body(req), day = whole(b.day); if (day < oldest(now)) throw new Refused(409, 'day over'); const over = 'SELECT id FROM players WHERE gone < ?';
    await env.DB.batch([`DELETE FROM scores WHERE player IN (${over})`, `DELETE FROM deals WHERE player IN (${over})`, `DELETE FROM devices WHERE player IN (${over})`, 'DELETE FROM players WHERE gone < ?'].map(q => env.DB.prepare(q).bind(oldest(now))));
    let me = await whoIs(req, env), more = {}; if (!me) { const j = await join(env); me = j.me; more = cookie(url, j.key); }
    const w = windFor(challenge(day).disc); await env.DB.prepare('INSERT INTO deals (player, day, mph, deg) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(me.id, day, w.mph, w.deg).run(); return json(await state(env, me, day), 200, more);
  }
  if (path === 'throw') {
    const b = await body(req), day = whole(b.day); if (day < oldest(now)) throw new Refused(409, 'day over'); const t = legal(b.throw, day); if (!t) throw new Refused(400, 'throw');
    const me = await whoIs(req, env), wind = me && await env.DB.prepare('SELECT mph, deg FROM deals WHERE player = ? AND day = ?').bind(me.id, day).first(); if (!wind) throw new Refused(409, 'no wind yet');
    const air = change(wind), s = await score(env, day, { ...t, air }, wind); await env.DB.prepare('INSERT INTO scores (day, player, throw, ft, zone, place, at, air, lie) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING').bind(day, me.id, JSON.stringify(t), s.ft, s.zone, s.place, now, air && JSON.stringify(air), JSON.stringify(s.lie)).run();
    return json(await state(env, me, day, !!me.name));
  }
  if (path === 'again') {   // owners only, once their real throw is in: another wind, then another throw. Nothing is saved. With a hole's id (pages opened before 24 December send Crockett's hole number), a test of that hole with any disc, which needs no real throw unless it is today's hole
    const b = await body(req), day = whole(b.day), me = await whoIs(req, env); if (!me?.owner) throw new Refused(403, 'owner only'); const test = b.hole === undefined ? null : ALL.find(c => c.id === (Number.isInteger(b.hole) ? `crockett-${b.hole}` : b.hole)); if (test === undefined) throw new Refused(400, 'hole');
    if ((!test || test.id === challenge(day).course.id) && !(await env.DB.prepare('SELECT 1 FROM scores WHERE player = ? AND day = ?').bind(me.id, day).first())) throw new Refused(409, 'throw first');
    if (!b.throw) return json({ wind: windFor(challenge(day).disc) }); const t = legal(b.throw, day, !!test), w = b.wind; if (!t || !num(w?.mph, 0, 20) || !num(w?.deg, 0, 360)) throw new Refused(400, 'throw');
    const wind = { mph: w.mph, deg: w.deg }, air = change(wind), s = await score(env, day, { ...t, air }, wind, test || undefined, NAMES[b.look] ? b.look : 'sun'); return json({ t: { ...t, ...(air && { air }) }, wind, ft: s.ft, zone: s.zone, lie: s.lie, at: now });
  }
  if (path === 'owner') {   // a one-time key turns this browser's player into an owner
    const b = await body(req); if (typeof b.key !== 'string' || !/^[\w-]{40,60}$/.test(b.key)) throw new Refused(400, 'key'); const used = await env.DB.prepare('DELETE FROM invites WHERE hash = ? RETURNING hash').bind(await hash(b.key)).first(); if (!used) throw new Refused(403, 'used or wrong');
    let me = await whoIs(req, env), more = {}; if (!me) { const j = await join(env); me = j.me; more = cookie(url, j.key); } await env.DB.prepare('UPDATE players SET owner = 1 WHERE id = ?').bind(me.id).run(); return json({ ok: true }, 200, more);
  }
  if (path === 'name') {
    const b = await body(req), day = whole(b.day), me = await whoIs(req, env); if (!me) throw new Refused(401, 'throw first'); const name = named(b.name);
    await env.DB.prepare('UPDATE players SET name = ?, gone = NULL WHERE id = ?').bind(name, me.id).run(); return json(await state(env, { ...me, name }, day, true));
  }
  if (path === 'forget') {   // deletes the player and every score. A day already started keeps its wind and throw, without a name, until it is over: deleting is not a way to throw again
    await body(req); const me = await whoIs(req, env); if (!me) return json({ ok: true }); const from = oldest(now);
    await env.DB.batch([env.DB.prepare('DELETE FROM scores WHERE player = ? AND day < ?').bind(me.id, from), env.DB.prepare('DELETE FROM deals WHERE player = ? AND day < ?').bind(me.id, from), env.DB.prepare('UPDATE players SET name = NULL, gone = (SELECT max(day) FROM deals WHERE player = ?1) WHERE id = ?1').bind(me.id), env.DB.prepare('DELETE FROM players WHERE id = ? AND gone IS NULL').bind(me.id), ...['passkeys', 'googles', 'members', 'reminders'].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE player = ?`).bind(me.id)), env.DB.prepare(EMPTY), env.DB.prepare('DELETE FROM devices WHERE player = ?1 AND NOT EXISTS (SELECT 1 FROM players WHERE id = ?1)').bind(me.id), env.DB.prepare('DELETE FROM boards')]);
    return json({ ok: true, today: !!(await whoIs(req, env)) });
  }
  if (path === 'count') {
    const b = await body(req), day = whole(b.day), what = [...new Set(Array.isArray(b.what) ? b.what : [])].filter(w => EVENTS.includes(w)).slice(0, 4); if (!what.length || day < oldest(now)) throw new Refused(400, 'what'); if ((await whoIs(req, env))?.owner) return json({ ok: true });
    await env.DB.batch(what.map(w => env.DB.prepare('INSERT INTO counts (day, what, n) VALUES (?, ?, 1) ON CONFLICT (day, what) DO UPDATE SET n = n + 1').bind(day, w))); return json({ ok: true });
  }
  throw new Refused(404, 'none');
}
export default {
  async scheduled(e, env) { await rounds(env, Date.now(), 'https://dailyctp.com'); },
  async fetch(req, env) {
    const url = new URL(req.url); if (!url.pathname.startsWith('/api/')) return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
    env = { ...env, GOOGLE_ON: ready(env, url) }; try { return await api(req, env, url); } catch (e) { if (e instanceof Refused) return json({ error: e.message }, e.status); console.error(JSON.stringify({ path: url.pathname, error: String(e?.stack || e) })); return json({ error: 'server' }, 500); }
  },
};
