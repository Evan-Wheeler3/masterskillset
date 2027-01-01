// Some phones draw 30 frames a second whatever they are asked, for example in Low Power Mode. Quality then sees "late" frames and keeps lowering the picture for nothing.
// This notices: an even 30 that stays the same after the picture got lighter is a cap. Then 30 is on time, and the picture goes back up.
export function pace(quality) {
  let list = [], seen = null, capped = false; const fast = { late: quality.late, good: quality.good };
  return ms => {
    if (quality.auto && ms < 250) { list.push(ms); if (list.length === 40) { const s = [...list].sort((a, b) => a - b), mid = s[20], even = s.filter(v => Math.abs(v - 33.3) < 3).length > 32; list = [];
      if (capped) { if (mid < 24) { capped = false; seen = null; Object.assign(quality, fast); } } else if (!even) seen = null; else if (seen === null) seen = quality.at; else if (quality.at > seen) { capped = true; quality.late = 42; quality.good = 35.5; quality.go(Math.max(0, seen - 1)); quality.reset(); } } }
    quality.frame(ms);
  };
}
