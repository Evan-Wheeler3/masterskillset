---
name: optimize
description: Find out why a game is slow, heavy or crashes a phone, and fix the biggest cause first. Use when frames drop, a phone gets hot, loading is long, memory is high, or the gate fails on draw-calls, triangles, textures or download.
metadata:
  group: Quality
  proof: node web/kit/browser-test.mjs
---

# Optimize

Measure, change one thing, measure again. `node scripts/check.mjs <id>` prints draw calls, triangles, texture memory and download.

| What you see | Usual cause | Fix |
|---|---|---|
| Faster in a smaller window | Too many pixels | Lower rung of the quality ladder, fewer full-screen effects, less see-through |
| Many draw calls | One mesh per thing | `InstancedMesh`, merged geometry, one material with vertex colours |
| Many triangles | Everything drawn everywhere | Do not draw what is behind the camera, simpler models far away, fewer things in the shadow pass |
| Stutter now and then | New objects each frame, or shaders built late | Reuse vectors and arrays, `renderer.compileAsync` while loading |
| Phone closes the page | Texture memory | KTX2 with `node scripts/asset.mjs pack`, 1024 px, `free()` from `web/kit/v1/models.js` |
| Slow start | All loaded at once | First screen first, the rest behind the title |

- **Culling instances.** three.js draws all copies in an `InstancedMesh` or none. For fields and forests sort copies into tiles and draw the visible ones:
  `cull` in `web/mayfly/gfx.js`, `view` in `web/woolmoor/felt.js`. They cut triangles by 50 % and 19 % with not one pixel changed.
- **Few hundred mixed copies.** Put the near ones first, then the visible ones, and lower `count` in `onBeforeShadow` so the shadow pass draws only the near ones
  (`see` in `web/delete-florida/scenery.js`: 1.93M to 0.98M triangles). Merge a model's parts by material at load (`weld` in its `tools.js`: a bridge went from about 70 draws to 2).
- **Grass that follows the player** (`lawns` and `mow` in `web/dig/world.js`): keep it in squares and copy only the squares in view into one buffer. 810,000
  triangles became 220,000 in the same picture.
- **Textures read from three sides** (triplanar): skip a side whose weight is 0 with a plain `if` around `texture2D`. Frames took 35 to 40 % less time in a cave.
  The same with `textureGrad` was slower than no skipping at all.
- **Lights that go on and off**: every set of visible lights is another shader. Compile each set while loading (`ready` in `web/dig/world.js`).
- **Shadows draw everything again.** Turn `castShadow` off for small and distant things, and update every second frame.
- **Things a shader moves are still hidden by their old place.** Stretch `boundingSphere` with the movement. Turning `frustumCulled` off instead went from 90 to 486 draw calls.
- **Find the heavy draw before cutting.** Wrap `drawElements` and its three sisters on `WebGL2RenderingContext.prototype` and list count by size. In `web/delete-florida` it was not the dug ground but near grass and clods.
- **Prove that nothing changed.** Take the same picture with and without the change and compare pixels. Then break it on purpose, to know the comparison works.
- **Collisions against detailed models**: three-mesh-bvh, see `docs/TOOLS.md`.
- The test machine has no graphics card. Counts are exact there, frame rates are not: ask the user to try it on their phone.
