// Saved progress. Never throws: private browsing and full storage just mean nothing is kept.
//   const save = store('my-game', { best: 0 }, 1); save.data.best = 5; save.keep();
export function store(key, blank, version = 1, upgrade = old => old) {
  let data = structuredClone(blank);
  try { const old = JSON.parse(localStorage.getItem(key)); if (old && typeof old === 'object') data = { ...data, ...(old.v === version ? old.d : upgrade(old.d ?? old, old.v ?? 0)) }; } catch { }
  return { data, keep() { try { localStorage.setItem(key, JSON.stringify({ v: version, d: this.data })); return true; } catch { return false; } }, wipe() { this.data = structuredClone(blank); try { localStorage.removeItem(key); } catch { } } };
}
