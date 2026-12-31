// What you can pick up on a world, how long it takes and how much you can carry. No drawing here.
export const MATS = { wood: { name: 'Wood', price: 1, dot: '#c08a55' }, stone: { name: 'Stone', price: 1, dot: '#b5aea2' }, fiber: { name: 'Fiber', price: 1, dot: '#7fcf6a' }, metal: { name: 'Metal', price: 3, dot: '#9fb4c4' }, crystal: { name: 'Crystal', price: 5, dot: '#7fe0ff' }, gem: { name: 'Star gem', price: 60, dot: '#ffd766' } };
const FROM = { puff: 'wood', pine: 'wood', umbrella: 'wood', palm: 'wood', dead: 'wood', shroom: 'wood', tendril: 'wood', log: 'wood', bush: 'fiber', fern: 'fiber', bulb: 'fiber', agave: 'fiber', reed: 'fiber', pod: 'fiber', bloom: 'fiber', fan: 'fiber', cactus: 'fiber', boulder: 'stone', stone: 'stone', pillar: 'stone', stack: 'stone', arch: 'stone', crystal: 'crystal', shard: 'crystal', spike: 'metal', vent: 'metal', gem: 'gem', kelp: 'fiber', coral: 'stone', brain: 'stone', tubes: 'fiber', seafan: 'fiber', anemone: 'fiber', seagrass: 'fiber', clam: 'crystal', sac: 'fiber', maw: 'fiber', hive: 'stone', prism: 'crystal', geode: 'crystal', chime: 'crystal', hexes: 'stone', node: 'metal', scrap: 'metal', pipe: 'metal', pylon: 'metal' };
export const REACH = 7, PACK = 200, CRATE = 150;
// what one of these gives: { mat: amount }, or null when it is not for taking
export function gives(shape, size, tier) {
  const m = FROM[shape]; if (!m || tier === 'huge') return null; if (m === 'gem') return { gem: size > 2 ? 2 : 1 }; const small = tier === 'near', n = Math.max(1, Math.round(small ? 1 + size * 1.2 : 3 + size * .5)), out = { [m]: Math.min(24, m === 'crystal' || m === 'metal' ? Math.ceil(n * .7) : n) };
  if (shape === 'boulder') out.metal = Math.max(1, Math.round(size * .3)); if (m === 'wood' && shape !== 'log') out.fiber = Math.max(1, Math.round(n * .2)); return out;
}
export const secs = (size, tier) => tier === 'near' ? .35 : Math.min(2.6, .7 + size * .07);
export const load = mats => Object.values(mats).reduce((a, n) => a + n, 0), room = (bases = []) => PACK + CRATE * bases.reduce((a, b) => a + b.p.filter(q => q[0] === 'crate').length, 0);
// put what fits in the pack. Returns what went in
export function stow(mats, got, most) { const out = {}; let left = most - load(mats); for (const [k, n] of Object.entries(got)) { const t = Math.min(n, left); if (t > 0) { mats[k] = (mats[k] || 0) + t; out[k] = t; left -= t; } } return out; }
export const can = (mats, cost) => Object.entries(cost).every(([k, n]) => (mats[k] || 0) >= n);
export const spend = (mats, cost, back) => { for (const [k, n] of Object.entries(cost)) { mats[k] = (mats[k] || 0) + (back ? n : -n); if (!mats[k]) delete mats[k]; } };
export const need = (mats, cost) => Object.entries(cost).filter(([k, n]) => (mats[k] || 0) < n).map(([k, n]) => `${n - (mats[k] || 0)} more ${MATS[k].name.toLowerCase()}`).join(' and ');
