---
name: particles
description: Add sparks, fire, smoke, dust, magic, confetti, snow and other particle effects in one draw call. Use when something explodes, burns, lands, lights up, is collected or celebrated, or for weather.
metadata:
  group: Picture
  proof: node web/kit/browser-test.mjs
---

# Particles

```js
import { particles, KINDS } from '../kit/v1/particles.js';
const glow = particles(THREE, 600), solid = particles(THREE, 600, { glow: false }); scene.add(glow.mesh, solid.mesh);
glow.emit('sparks', [x, y, z], { count: 30, dir: [0, 1, 0] }); solid.emit('dust', [x, 0, z]); glow.step(dt); solid.step(dt);
```

- Glowing: `sparks`, `burst`, `fire`, `magic`. Solid: `smoke`, `dust`, `confetti`. The graphics chip moves them, so hundreds cost the page nothing.
- Your own kind is an object with the same fields as in `KINDS`. Snow is an example in `web/workshop/main.js`.
- Steady effects (fire, smoke) emit a few each step, by time: `if ((wait -= dt) < 0) { emit; wait = .05; }`, not by frame.
- An event is two or three layers: a quick `burst`, then `sparks`, then a little `smoke`. With a sound and a shake it feels like one thing.
- The limit is how much of the screen they cover, not how many there are. Big soft smoke near the camera is what slows phones: use few, and fewer on low
  quality rungs.
- `max` is a ring: when it is full the oldest go first. Set it to the most you see at once.
- Films: add everything beforehand with `step` and `emit`, then call `at(t)` inside `frame(t)`. Same seed, same picture.
