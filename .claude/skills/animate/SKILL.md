---
name: animate
description: Animate people, animals, objects and screens in games and films, with ready-made CC0 character moves and shared easing, springs and blending. Use when something must walk, fight, gesture, open, bounce or react, or when movement looks stiff.
metadata:
  group: Movement
  proof: node web/kit/browser-test.mjs
---

# Animate

## People: use recorded moves

    node scripts/asset.mjs moves sword                       # about 89 CC0 moves in two sets
    node scripts/asset.mjs get moves:1 web/my-game --as hero --id guard --clips Idle_Loop,Walk_Loop,Jog_Fwd_Loop,Interact
    node scripts/asset.mjs clips web/my-game/models/guard.glb

Take only the moves you need: six moves with the figure are 328 kB, the whole set is 6.7 MB. The sets have different skeletons, so one figure uses one
set. Names ending in `_RM` move the figure themselves; use the ones without it in games.

```js
import { character } from '../kit/v1/character.js';
const hero = character(THREE, gltf.scene, gltf.animations, { walk: 1.5, run: 3.7 });   // the speeds at which the feet do not slide
hero.move(speed); hero.once('attack', { done: () => {} }); hero.step(dt);
```

- The figure is a plain mannequin. Dress it: colour it by bone and hang clothes on bones, as `dress` and `wear` do in `web/workshop/main.js`.
- Tune `walk` and `run` by watching the feet against the ground.
- Several copies: `clone` from `three/addons/utils/SkeletonUtils.js`, and start each at a different time (`mixer.setTime`).

## The player's own hands, in first person

Do not model hands from code: people see at once that they are wrong. `web/dig` has a real CC0 arm (MakeHuman, 1 MB, about 25,000 triangles with its sleeve)
with every finger joint. Copy `web/dig/models/arm.glb` with its credit, and `arms.js`: `hold(side, matrix, r)` closes the fingers around a handle, `free(side, pose)`
poses an empty hand, and shoulder and elbow follow. Move the camera towards the target until the hand touches it. Judge a movement as a strip of
pictures at fixed times.

## Things and screens: use code

```js
import { damp, spring, track, EASE } from '../kit/v1/motion.js';
```

- `damp` follows a moving target (cameras, health bars). `spring` overshoots and settles (lids, signs, anything hit). `track` plays keys at exact times
  and works in films, because it depends on time alone.
- Prepare, act, follow through: a small move the other way first, a fast action, a slow end. Nothing starts or stops at once.
- Big things move slowly. Let parts lag behind what they hang from. Give repeated things different start times.
- Interface: 120 to 250 ms. Respect `prefers-reduced-motion`.

## Judge it

Take pictures 0.1 s apart and look at the poses: each should read as a dark outline. Check that feet stay put and hands reach what they touch.
- A repeated action (dig, chop, hammer) looks clean as one closed loop: last key equals the first, a smooth curve that never overshoots through the keys, and the effect fired when the tool is *in* the thing, not when it arrives. Slow it by slowing the action itself (`web/dig`: 2.6 to 0.7 digs a second), and let it finish after the button is released. Check top speed and the seam in numbers, then a strip of frames.
