---
name: game-feel
description: Make actions in a game feel good with fast response, weight, impact, shake, sound and vibration. Use when a game works but feels flat, floaty, slow or lifeless, or when adding jumping, hitting or collecting.
metadata:
  group: Movement
  proof: node web/kit/test.mjs
---

# Game feel

```js
import { impact, spring, damp } from '../kit/v1/motion.js';
const feel = impact(); feel.hit(.5);          // 0 to 1. Shakes the camera and freezes time for a moment
dt = feel.step(dt);                           // use the dt it gives back for the world; add feel.x, feel.y, feel.roll to the camera
```

Every action needs an answer in at least three places: the thing itself, the surroundings, and sound. For a hit: the target flashes and leans (`spring.kick`),
sparks fly, a sound plays, the picture shakes, the controller hums (`input.shake`).

- **Answer at once.** The first picture after a press must show a change. Put the wind-up in the enemy, not in the player.
- **Forgive.** Accept a jump 0.1 s after leaving the edge and 0.1 s before landing. Make goals a little larger than they look, dangers a little smaller.
- **Control.** Start fast, stop faster. Fall faster than you rise: about twice the gravity on the way down.
- **Scale it.** Small things small. If everything shakes, nothing does. Freeze 0.03 to 0.1 s, only for big hits.
- **Camera.** Follows with `damp`, looks a little ahead of the movement, never cuts during play.
- **Comfort.** `impact` is still when the player asks for less motion. Keep it when you write your own. No fast flashing.

Test the rules with numbers in `test.mjs` (jump height, time to full speed), so that later changes do not spoil them.
- Digging, biting or breaking: each hit must leave a hole the size and shape of the piece that came off, and the piece in the hand must match it. If the ground is a grid, a cell may be at most a third of the smallest piece; use fine blocks only where somebody dug (`web/dig/ground.js`, `chip`). Let each next hit land beside the last one, or the bites blur into one smooth bowl.
