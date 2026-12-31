---
name: add-model
description: Find, download, pack or check 3D models for a web project in this repository. Use whenever a .glb, .gltf or Poly Haven asset is needed, or a game's models are too heavy.
---

# Add a model

First time in a session: `npm ci --prefix scripts` (a second).

    node scripts/asset.mjs find lantern brass                      # searches the catalogue. Never read assets/catalog.json, it is 1 MB
    node scripts/asset.mjs get Lantern_01 web/<id> --as prop       # any Poly Haven model id
    node scripts/asset.mjs pack in.glb web/<id> --as hero --name "Knight" --by "Ann" --license CC-BY --source https://...

Both write `web/<id>/models/<name>.glb` and `credits.json`. Load it with `models(renderer)` from `web/kit/v1/models.js`.

- `hero` is looked at closely, `prop` is used or walked past, `far` is scenery. Pick the smallest that looks right in the shot.
- Something that appears often should be `far` and an `InstancedMesh`.
- After packing, look at it in the game at the distance it is seen. If it broke, use the next class up or fix the source; do not raise the limit.
- Only CC0, CC-BY, MIT and our own work. This repository is public, so nothing from BlenderKit, Fab or a scan of a home.
- CC-BY needs a visible credit in the game.
