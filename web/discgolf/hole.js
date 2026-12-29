// Small helpers shared by the rules and the picture.
export const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// Trees by 8 m square, so the flight only checks the ones beside it. m: how far a tree reaches
export function byPlace(trees, m) {
  const grid = new Map(), key = (i, j) => i * 1000 + j, none = [], cell = k => Math.floor(k / 8);
  for (const t of trees) for (let q = typeof m === 'function' ? m(t) : m, i = cell(t.x - q); i <= cell(t.x + q); i++) for (let j = cell(t.z - q); j <= cell(t.z + q); j++) { const k = key(i, j); grid.has(k) ? grid.get(k).push(t) : grid.set(k, [t]); }
  return (x, z) => grid.get(key(cell(x), cell(z))) || none;
}
