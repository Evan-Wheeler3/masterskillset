---
name: new-game
description: Start or build a browser game or 3D web page in this repository, from the template to a passing gate. Use for any new game, toy, visualiser or interactive page, and when adding a big feature to a game made from the template.
metadata:
  group: Start and finish
  proof: scripts/selftest.sh
---

# New game

1. `node scripts/new_project.mjs <id> "<Name>" "<one sentence>"` gives `web/<id>/`: a small working game that already passes every gate.
2. Add a line for it to the main `README.md`.
3. Replace the rules first (`rules.js`, no graphics) and make `test.mjs` play them with a robot: the game ends, a good player wins, a bad one does not.
4. Then the picture and feel (`main.js`), then the page's own colours, fonts and layout. The template's look is a placeholder; do not ship it.
5. `node scripts/check.mjs <id>` often. Open `standards/shots/<id>-1.jpg` and `-2.jpg` and judge them as a player would.

The kit in `web/kit/v1` has the loop, quality ladder, controls, sound, model loading and saving. The comment at the top of each file shows its use, so
read that and not the whole file. Do not write these again. Models: use the add-model skill.

Staying inside the limits:
- Repeated things: `InstancedMesh`. Still things that share a material: merge them. Each separate mesh is a draw call, and shadows draw it again.
- One light with shadows. Prefer light baked into textures or vertex colours to more lights.
- Make nothing new inside `step` or `draw`: reuse vectors and arrays, because clearing up causes stutter.
- Load what the first screen needs, then the rest while the player reads the title.
- Full-screen effects cost most on phones. Turn them off on lower rungs of the quality ladder (`rung.detail`).
- More: the optimize skill. Movement, cutscenes, particles, effects, music and story each have a skill and a kit file; `web/workshop` uses them all.
- Many rays or collisions against detailed models: see three-mesh-bvh in `docs/TOOLS.md`.
