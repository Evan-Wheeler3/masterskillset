# masterskillset

A catalogue of 3D assets for Unreal Engine 5, a script that downloads them, and a shortlist of matching Claude skills.
The asset files themselves are not in Git.

| File | What it is |
|---|---|
| [assets/CATALOG.md](assets/CATALOG.md) | 177 CC0 assets with preview, source, license, formats, texture size, triangles and file size |
| [assets/catalog.json](assets/catalog.json) | The same data plus every download URL, for scripts |
| [assets/FAB.md](assets/FAB.md) | Fab listings that would fill the gaps. Needs your login; some cost money |
| [demo/](demo) | Rendered sample scenes and the script that builds them |
| [web/storeroom/](web/storeroom) | The storeroom as a walkable page for phone browsers |
| [web/index.html](web/index.html) | The games menu, live at https://evan-wheeler3.github.io/masterskillset/ |
| [web/skyray/](web/skyray) | Skyray, a 3D creature dueling and collecting game for phone browsers |
| [web/last-exit/](web/last-exit) | Last Exit 1999, an anime story and racing game for a CRT TV and a PS5 controller |
| [assets/FIGHTER.md](assets/FIGHTER.md) | Fighter models and sword-fighting animations for the gladiator game |
| [SKILLS.md](SKILLS.md) | Claude skills for Unreal and Blender. None installed |

## Download

    python3 scripts/download_assets.py --list
    python3 scripts/download_assets.py --category rocks --category hdri --res 2k
    python3 scripts/download_assets.py --id boulder_01 --res 4k
    python3 scripts/download_assets.py --all --dry-run

Needs Python 3.9+ and nothing else. Files go to `assets/downloads/`, which Git ignores. The whole set is 7.6 GB at 2K,
22.6 GB at 4K and 65.6 GB at 8K. Re-running skips files that are already complete.

## Demo

Four scenes built only from catalogued assets, at 2K textures. Rendered in Blender Cycles (a path tracer), **not Unreal**:
they show the quality of the assets, not real-time performance or how Lumen will light them.

| | |
|---|---|
| ![Forest](demo/forest.jpg) | ![Storeroom](demo/storeroom.jpg) |
| ![Desert](demo/desert.jpg) | ![Alley](demo/alley.jpg) |

[demo/render_demo.py](demo/render_demo.py) rebuilds them; the commands are at the top of the file.

### Walkable browser version

[web/storeroom/](web/storeroom) turns the storeroom into a closed room you can walk around on a phone. `build.py` simplifies the
models, calculates the lighting in Cycles and saves it into textures; `index.html` displays it with three.js.

```
pip install bpy pillow pyoidn        # plus Node.js, used to compact the mesh
python3 scripts/download_assets.py --res 2k $(python3 web/storeroom/build.py --assets)
python3 web/storeroom/build.py       # --draft for a quick preview
python3 -m http.server -d web/storeroom
```

The built files go to `web/storeroom/build/`, which Git ignores.

## Importing into Unreal

- Models come as FBX with DirectX normal maps, which Unreal expects. The FBX still names the OpenGL map, so assign the
  `_nor_dx` texture yourself. The few assets with only OpenGL normals are noted in the catalogue: tick *Flip Green Channel*.
- `_arm` textures pack ambient occlusion (R), roughness (G) and metallic (B). Turn sRGB off for these and for roughness maps.
- Enable Nanite on the dense rocks and trees. `pine_tree_01` alone is 17 million triangles.
- This has not been tested in an Unreal project yet.

## Gaps

| Category | What is missing | Best option |
|---|---|---|
| Characters | No realistic, rigged CC0 humans. The six listed are low-poly placeholders | MetaHuman, City Sample Crowds or Paragon on Fab (free) |
| Animations | No realistic CC0 clips found. The four listed are low-poly animated models | Game Animation Sample on Fab (free) |
| Terrain | No heightmaps: ambientCG's Terrain001-005 fit, but every file returned HTTP 400 on 2026-12-22. Ground materials are covered | Heightmap pack on Fab (free, CC BY), or retry ambientCG |
| Buildings | Only modular facades, a fort and parts. No complete or scanned buildings | City Sample Buildings or Modular Rural Cabins on Fab (free) |
| Vegetation | Few tree species, and no wind animation | Megaplants on Fab (free) |

Poly Pizza blocks scripted downloads, so its ten placeholder models must be saved from their pages by hand, and their
texture size, file size and preview image are not recorded, only linked.

## Changing the selection

Edit `assets/selection.json`, then run `python3 scripts/build_catalog.py` (needs Pillow).

## Arena test fight

`web/arena/` is a first-person sword and shield fight for phone browsers, made to test the combat of a gladiator game.
Swipe to swing, tap to jab, hold to block, flick to dodge. Tap, then hold and let go to throw your weapon; walk over it to pick it up. When the ring flashes, swipe along its arrows to parry. Shields wear out and break; blood can be turned off. Each fight pays gold to spend in the armory; gold and gear are saved in the browser.

- `fight.js`: the rules, with no graphics, so they can be tested alone.
- `balance.mjs`: plays hundreds of fights with robot players and prints how often each wins.
- `fighter.mjs` and `build.py`: prepare the files in `web/arena/build/` (about 22 MB, not in Git). `build.py` starts with the commands to run.
- `gladiators.py` and `gladiators.mjs`: put two free gladiators on the moves' skeleton. Run after `build.py`.
- `armory.py`: builds the weapons, shields and armor, and bakes the light of the armory. Run after `gladiators.py`; it lists the downloads it needs.
- `gear.js`: prices, effects, gold and opponents. `armory.js`: the armory scene.
- `people.py`: poses and dresses the spectators and turns them into small pictures. `crowd_sound.py`: synthesizes the crowd and the horns.
- `hands.py`: closes your fingers round a grip and paints your arms and leather bracers. Run after `armory.py`. `arms.js` bends them at the wrist and elbow to follow the weapon and shield.
- `colosseum.py`: builds the Colosseum, bakes its light and seats the people. The bake takes about 25 minutes on 4 cores. `coliseum.js` puts it all on the page.
- `king.py`: seats the emperor on his throne, with an arm that can rise. Run last. `king.js` puts him on the page.
- `tunnel.js`: the walk from the armory to the sand, with the lifting door and its sunbeams. The same tunnel then serves your opponent's gate. `colosseum.py --tunnel` builds and bakes it on its own, in about 4 minutes.
- `poses.py` and `meshes.py`: helpers for the scripts above.

After building, `scripts/publish_pages.sh arena web/arena` puts it on the games site.

`web/arena/skin.py` paints the skin, face, eyes and hair of the gladiators. `gladiators.py` calls it.

The fighters are "Stylized gladiator" by count_zero and "Gladiator" by Andy Woodhead (CC BY 4.0, adapted), and the moves are by Quaternius (CC0, links in [assets/FIGHTER.md](assets/FIGHTER.md)). The gladius, scutum, legion helmet, plate and your own arms and bracers are from Andy Woodhead's "Roman", the oval shield from his "Celt", and the parma, murmillo helmet and arm guard from his "Gladiator" (all CC BY 4.0, adapted). The emperor and the Colosseum's statues and spectators are adapted from the same three figures. The other weapons, the kite shield, room props, lion heads, horses, sand, stone and sky are from Poly Haven (CC0).

Add `#quick` to the page's address to skip the walk through the tunnel.

## Games site

https://evan-wheeler3.github.io/masterskillset/ is a menu of the games in this repository, served from the `gh-pages` branch. Each game has its own folder there. `scripts/publish_pages.sh <name> <folder>` updates one game and the menu, and leaves the others alone. To add a game, also add a link in `web/index.html` and a cover in `web/covers/`.

Coast Road is not on the site: the licence of its BlenderKit models does not allow passing them on as separate files.

## Skyray

`web/skyray/` is a flying, dueling and collecting game for iPhone browsers. Pick a first creature and fly it through seven worlds. Creatures come out to face you, and each meeting turns into a turn-based duel: choose one of four moves, then tap as the rings meet to hit harder or dodge. Win and that creature joins you, to fly as and to duel with. At the end of each stretch you pick one of three portals. There are 25 creatures to find, each world has a guardian, and the last one appears once you have the other 24. Drag to steer, drag down to dive, tap to dash. Progress is saved in the browser.

There are no models, textures or sound files: everything is generated when the page loads, so there is nothing to build. `kit.js` holds the body parts, `creatures.js` the 25 bodies, `roster.js` their stats and moves, `duel.js` the rules and `battle.js` the staging.

    python3 -m http.server -d web/skyray

- `main.js`: drawing, game loop, input and screens. It lowers the picture resolution when the frame rate drops.
- `shaders.js`: sky, sea, rocks and post-processing. The clouds are drawn once per world, so each frame only looks them up.
- `fx.js`: move effects, portals and the warp tunnel.
- `shapes.js`: rocks, arches and whale. The rock collisions use the same tables as the rock meshes.
- `course.js`: draws a safe line first and builds the rocks around it, so there is always a way through.
- `sea.js`: the sea bed, corals, kelp, fish and jellyfish.
- `chapters.js`: colours, light and weather. `audio.js`: synthesised sound.

Add `?check` to the address to print shader errors.

## Last Exit 1999

`web/last-exit/` is a story-driven anime racing game made for an old 4:3 TV fed by a computer, played with a PS5 controller or a keyboard. Fourteen chapters of drawn cutscenes and driving missions, two boss fights, and two boards where you build the road you then drive. Between chapters, free nights at the garage offer 13 side episodes about four people in the city, paid delivery orders, car upgrades, paint, and an endless run. There is also a free road builder. All art, music and sound are made in code; there are no asset files apart from two fonts.

Open `web/last-exit/index.html` in Chrome or Edge, or pack it into one file that works offline:

    python3 web/last-exit/build.py "Last Exit 1999.html"

- `story.js`: the script, missions and boards. `nights.js`: four more chapters, side stories, orders, upgrades and prices. `stage.js` plays the scenes, `cast.js` draws the characters.
- `drive.js`, `draft.js`: driving and road building. `world.js`, `render.js`: the city and the WebGL 2 renderer.
- `core.js`: saves, settings and controller input. `audio.js`: music and sound. `main.js`: menus and TV setup.
- `fonts.css`: Saira and Dela Gothic One (SIL Open Font License 1.1), cut down to the characters used. After adding Japanese text, rebuild it with `build.py --fonts`.

The first screen fits the picture to the TV. If the picture looks squashed, set Picture shape to Fill screen.
