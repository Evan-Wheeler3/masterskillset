---
name: cutscene
description: Plan and build cutscenes, camera shots and spoken scenes for games and films. Use when a game needs an intro, ending, dialogue scene or camera move, or a film needs a shot list.
metadata:
  group: Movement
  proof: node web/kit/test.mjs
---

# Cutscene

Write the words first (write-story skill), then one shot per thought.

```js
import { cutscene, readTime } from '../kit/v1/cutscene.js';
const scene = cutscene([
  { seconds: 4, from: { eye: [6, 5, 15], look: [0, 1, 0], fov: 40 }, to: { eye: [3, 3, 10] }, text: 'Winter.' },
  { seconds: readTime(line), from: { eye: [2, 1.5, 3], look: [0, 1.4, 0], fov: 34 }, text: line, do: () => hero.play('Idle_Talking') },
], { camera, caption: t => el.textContent = t, done: start });
scene.step(dt);        // in a game
scene.show(t);         // in a film, inside frame(t). It does not run "do"
```

- `do` changes the world (opens the door, moves the hero). It also runs when the player skips, so the game always ends up in the same state. Never put
  such changes in `caption` or a timer.
- Always show a Skip button. Keep an intro under 15 seconds and let the player act soon.

## Shots

- Wide shows where, medium shows who, close shows what they feel. Go closer as it gets more personal.
- One move per shot, slow, with a reason. If unsure, hold still or push in 10 %.
- Long lens (`fov` 25 to 35) for faces, wide (50 to 65) for places.
- Two people talking: keep the camera on one side of the line between them, so each keeps looking the same way.
- Cut on an action or a sound. A phone held upright shows a narrow strip: move the camera's target towards the subject when `camera.aspect < .8`.
- Keep faces out of the bottom third, where the words are.

A whole example with a choice at the end: `act` in `web/workshop/main.js`. Look at a picture of every shot, on a phone and on a wide screen.
