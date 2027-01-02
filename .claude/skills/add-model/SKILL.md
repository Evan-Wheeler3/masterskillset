---
name: add-model
description: Find, download, pack or check 3D models for a web project in this repository. Use whenever a .glb, .gltf or Poly Haven asset is needed, or a game's models are too heavy.
metadata:
  group: Picture
  proof: scripts/selftest.sh
---

# Add a model

First time in a session: `npm ci --prefix scripts` (a second).

    node scripts/asset.mjs find lantern brass                      # searches the catalogue. Never read assets/catalog.json, it is 1 MB
    node scripts/asset.mjs find fox --online --animated            # Poly Pizza too: simple models, many of them animated
    node scripts/asset.mjs get Lantern_01 web/<id> --as prop       # any Poly Haven model id
    node scripts/asset.mjs pack in.glb web/<id> --as hero --name "Knight" --by "Ann" --license CC-BY --source https://...

Poly Haven has realistic scans. Poly Pizza has simple, cheerful low-poly models; do not mix the two styles in one scene. Its file server often
refuses cloud machines: the tool then prints the page to download from by hand and the `pack` command to run.
People and their movements: see the animate skill.

A low-poly model next to realistic scans: smooth it instead of rejecting it. `web/delete-florida/make-dog.mjs` joins the materials into vertex colours,
shares points, subdivides once and keeps the skeleton (1,950 to 7,800 triangles, 155 kB); `dog.js` adds fur in one draw call. Quaternius' animals are
also in the CC0 npm package `@netforge/asset-library-files`, when Poly Pizza and his own folder refuse.
For anything odd (tools, buildings, food, vehicles, some animals) the npm packages `pengcut-models-1` to `-10` hold 2,700 simple models by Polyfork, CC BY 4.0. `web/delete-florida/make-kit.mjs`
puts the chosen ones in one small file. Only the plain GLBs may be shared, not Polyfork's HD or `.mjs` editions.

`get` and `pack` write `web/<id>/models/<name>.glb` and `credits.json`. Load it with `models(renderer)` from `web/kit/v1/models.js`.

- `hero` is looked at closely, `prop` is used or walked past, `far` is scenery. Pick the smallest that looks right in the shot.
- Something that appears often should be `far` and an `InstancedMesh`.
- After packing, look at it in the game at the distance it is seen. If it broke, use the next class up or fix the source; do not raise the limit.
- Only CC0, CC-BY, MIT and our own work. This repository is public, so nothing from BlenderKit, Fab or a scan of a home.
- CC-BY needs a visible credit in the game.
