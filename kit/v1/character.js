// Plays a model's animations and blends between them.
//   const hero = character(THREE, clone(gltf.scene), gltf.animations); hero.move(speed); hero.once('attack'); each frame: hero.step(dt)
// Names are matched loosely: 'run' finds "Armature|Run_Loop". Many copies of one model: clone from three/addons/utils/SkeletonUtils.js
export const findClip = (clips, name) => { const n = name.toLowerCase(), t = clips.map(c => [c, c.name.toLowerCase().replace(/^.*\|/, '')]); return (t.find(([, k]) => k === n) || t.filter(([, k]) => new RegExp(`(^|[^a-z])${n}([^a-z]|$)`).test(k)).sort((a, b) => a[1].length - b[1].length)[0] || t.filter(([, k]) => k.includes(n)).sort((a, b) => a[1].length - b[1].length)[0])?.[0]; };
export function character(THREE, root, clips, { walk = 1.6, run = 4.5 } = {}) {
  const mixer = new THREE.AnimationMixer(root), acts = {}, get = n => { if (!(n in acts)) { const c = findClip(clips, n); acts[n] = c ? mixer.clipAction(c) : null; } return acts[n]; }; let now = null, busy = null;
  const play = (n, { fade = .2, speed = 1 } = {}) => { const a = get(n); if (!a) return false; a.timeScale = speed; if (a === now) return true; a.reset().setLoop(THREE.LoopRepeat).fadeIn(now ? fade : 0).play(); now?.fadeOut(fade); now = a; return true; };
  mixer.addEventListener('finished', e => { if (e.action === busy?.a) { const b = busy; busy = null; b.done?.(); if (!busy) play(b.back); } }); let gait = 'idle';
  return { root, mixer, clips: clips.map(c => c.name), play,
    // Idle, walk or run, with the legs matched to the ground speed so the feet do not slide. A little slack stops it flickering between two
    move(v) { const edge = (walk + run) / 2; gait = v < .15 ? 'idle' : v > edge * (gait === 'run' ? .85 : 1.1) && get('run') ? 'run' : 'walk'; if (!busy) play(gait, { speed: gait === 'idle' ? 1 : v / (gait === 'run' ? run : walk) }); },
    once(n, { fade = .1, speed = 1, back = gait, done } = {}) { const a = get(n); if (!a) return false; a.reset().setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.timeScale = speed; a.fadeIn(fade).play(); if (now !== a) now?.fadeOut(fade); now = a; busy = { a, done, back }; return true; },
    step(dt) { mixer.update(dt); }, stop() { mixer.stopAllAction(); mixer.uncacheRoot(root); } };
}
