---
name: ship
description: Check, commit and publish a project from this repository, or work out why the gate failed. Use before every push, and when asked to publish a game or fix a failing gate.
metadata:
  group: Start and finish
  proof: scripts/selftest.sh
---

# Ship

1. `node scripts/check.mjs <id>`, or `node scripts/video.mjs check <id>`. Fix what is marked `NEW`. `known` failures are old; fixing them is welcome, then run again with `--accept`.
2. Look at the screenshots in `standards/shots/`. A pass does not mean it looks good.
3. Commit and push to the working branch. GitHub runs the same gate.
4. Publish only when asked: `scripts/publish_pages.sh <folder on the site> web/<id>`. A new game needs a link in `web/index.html` and a 3:2 cover in `web/covers/`.

Never edit `standards/baseline.json` by hand, raise a limit to get a pass, or turn off a check. If a limit is wrong for one project, set `limits` with a `why` in its `project.json` and tell the user.

Common fixes:
- `download`: load the first screen only, pack models (add-model skill), sound as mono MP3 at 96 kbit/s.
- `textures`: KTX2 through `scripts/asset.mjs`. A 2048 px picture takes 22 MB of graphics memory as PNG, JPEG or WebP, and about 5 MB as KTX2.
- `draw-calls`: `InstancedMesh`, merged geometry, fewer things that cast shadows.
- `starts`: is `start` in `project.json` the button that is there when loading ends?
