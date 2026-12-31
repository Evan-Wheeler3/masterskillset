# Standards

Every project passes the gate before it goes live. The numbers are in [standards/limits.json](standards/limits.json), chosen for an iPhone 13; change them there.

    node scripts/check.mjs <project>          # games and pages
    node scripts/video.mjs check <project>    # films, or any .mp4
    node scripts/asset.mjs check <model.glb>  # 3D models

## Games and pages

| Gate | Passes when |
|---|---|
| `manifest`, `readme`, `index` | It has `project.json`, a README and a line in the main README |
| `page` | Title, description, language and phone layout are set |
| `three`, `no-cdn` | It uses the shared three.js in `web/kit`, not another version or another site |
| `pauses` | Sound stops when the tab is hidden |
| `credits`, `no-keys` | Outside assets are listed. Nothing looks like a password or key |
| `files` | At most 25 MB in Git, no file over 5 MB |
| `models` | Every model in `models/` is packed, within its class and credited |
| `sounds` | Every file in `sounds/` has the right length and size, and is credited |
| `story` | Every `.story.txt` reads well: no broken links, dead ends or lines too long for a phone |
| `test` | The test named in `project.json` passes |
| `starts`, `no-errors`, `fits` | On a phone screen it loads, starts, survives six seconds of random taps, drags and keys without an error, and does not scroll sideways |
| `download` | At most 10 MB before the player can start |
| `draw-calls`, `triangles`, `textures` | At most 250 draw calls and 1,000,000 triangles a frame, 256 MB of textures |
| `tap-targets` | Buttons are at least 40 px |

Some games have built files that are not in Git. Where they are missing, the gate borrows them from the live site and tests the code that is here. A project
with `"borrow": false` packs its files differently for the site, so its live copy is measured instead.

## Where things go

| Folder | Holds |
|---|---|
| `web/<id>/` | One game or page each. `web/kit/` is the code they share |
| `videos/<id>/` | One film each |
| `.claude/skills/` | One craft each |
| `scripts/`, `templates/`, `standards/`, `docs/` | Tools, starting points, limits, notes |
| `film/`, `video/`, `demo/`, `ios/`, `assets/` | Older projects and the asset catalogue. Nothing new goes here |

GitHub refuses anything else at the top level, and any folder in `web/` that is not a project. The list is `layout` in `standards/limits.json`.

## 3D models

| Class | Triangles | Textures | File |
|---|---|---|---|
| `hero`, seen up close | 60,000 | 2048 px | 3 MB |
| `prop` | 15,000 | 1024 px | 1 MB |
| `far` | 2,000 | 512 px | 0.3 MB |

At most 4 materials. KTX2 textures and Meshopt geometry. CC0, CC-BY, MIT or our own work only.

## Films

Long is 1920x1080, short is 1080x1920 and at most 3 minutes. H.264, BT.709, −14 LUFS, peaks under −1 dB, no accidental black or silence.
Page-made films must also draw the same picture every time and keep words clear of the buttons that apps put on top.

## How it is enforced

- GitHub runs the gate on every push, for each project that changed ([gate.yml](.github/workflows/gate.yml)).
- `scripts/publish_pages.sh` refuses a game with a new failure.
- Failures that older projects had when this began are in [standards/baseline.json](standards/baseline.json). They are reported as `known`.
  That list can only get shorter, and a new project cannot be added to it. After fixing one: `node scripts/check.mjs <project> --accept`.
- One project may have a different limit if it says why: `"limits": { "textureMB": { "max": 300, "why": "..." } }` in `project.json`.

## What the gate cannot tell

It does not measure frame rate, because that depends on the phone, and it cannot tell whether something looks good or is fun.
So before a release, someone looks at the screenshots in `standards/shots/` and plays it on a phone.

## Skills

    node scripts/skills.mjs check --prove

Each skill in `.claude/skills` is at most 120 lines, says when to use it, points only at files, commands and kit functions that exist, and names a proof
that passes. All descriptions together stay under 7,000 characters, because they are read in every session.
