// The page's side of the leaderboard. The server in site/ keeps the scores and decides where every throw landed.
export const tidy = s => String(s ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 16);
// state: wait, on, or off (no answer: a bad connection, or a copy of the game with no server). days: this player's throws, as the server has them. wind: theirs for the day, once they have started it
export const board = { state: 'wait', name: null, wind: null, rows: [], days: {}, players: 0 };
let queue = Promise.resolve();
const ask = (path, body) => queue = queue.catch(() => {}).then(async () => {   // one request at a time, so the first can set the cookie
  let r; try { r = await fetch(`api/${path}`, { signal: AbortSignal.timeout(12000), ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }); } catch (e) { board.state = 'off'; throw e; }
  const d = r.headers.get('content-type')?.includes('json') ? await r.json() : null; if (!d || r.status >= 500) board.state = 'off'; if (!r.ok || !d) throw Object.assign(Error(d?.error || r.status), { status: r.status });
  Object.assign(board, { state: 'on', name: d.name, owner: !!d.owner, saved: !!d.saved, ways: d.ways || {}, google: !!d.google, wind: d.wind, rows: d.rows, days: d.days, players: d.players, beat: d.beat ?? null });
});
// Owners only: another wind, then another throw. The server saves neither
export async function again(day, wind, t, hole, look) { const r = await fetch('api/again', { signal: AbortSignal.timeout(12000), method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ day, wind, throw: t, hole, look }) }); if (!r.ok) throw Object.assign(Error(r.status), { status: r.status }); return r.json(); }
// How a day that is over ended
export async function ended(day) { const r = await fetch(`api/ended?day=${day}`, { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw Error(r.status); return r.json(); }
// Owners only: which holes are good enough
export async function verdicts(hole, ok, note) { const r = await fetch(hole ? 'api/verdict' : 'api/verdicts', { signal: AbortSignal.timeout(12000), ...(hole && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hole, ok, note }) }) }); if (!r.ok) throw Error(r.status); return r.json(); }
// Adds one to today's totals, such as how many opened the page. Nothing about who
export const count = (day, ...what) => { if (board.state === 'on' && !board.owner) fetch('api/count', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ day, what }) }).catch(() => {}); };
export const refresh = day => ask(`state?day=${day}`), deal = day => ask('deal', { day }), send = (day, t) => ask('throw', { day, throw: t }), join = (day, name) => ask('name', { day, name });
