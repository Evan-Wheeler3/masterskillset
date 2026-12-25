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
| [web/skyray/](web/skyray) | Skyray, a one-thumb 3D flight game for phone browsers |
| [web/forge/](web/forge) | First Heat, a blacksmith game for phone and desktop browsers |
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

`web/skyray/` is a boss-hunting flight game for iPhone browsers. You steer a glowing manta ray through four seas, each held by a giant serpent. Gather lights to charge a strike, dodge its attacks until its heart opens, line up and tap. Every heart you break makes it shorter; when it falls, a gate opens and you choose an upgrade. Each hit costs a ray from your flock. If you lose, you can retry from that sea. Drag to steer, drag down to dive. There are no models, textures or sound files: everything is generated when the page loads, so there is nothing to build.

    python3 -m http.server -d web/skyray

- `main.js`: drawing, game loop, input and screens. It lowers the picture resolution when the frame rate drops.
- `shaders.js`: sky, sea, rocks, rays and post-processing. The clouds are drawn once per sea at load, so each frame only looks them up.
- `serpent.js`: the four serpents: how they move and attack, and how they are drawn.
- `shapes.js`: rocks, arches, manta rays and whale. The rock collisions use the same tables as the rock meshes.
- `course.js`: draws a safe line first and builds the rocks around it, so there is always a way through.
- `sea.js`: the sea bed, corals, kelp, fish and jellyfish, and the gates.
- `chapters.js`: colours, light and weather. `audio.js`: synthesised sound.

Add `?check` to the address to print shader errors.

## First Heat

`web/forge/` is a blacksmith shop played like a busy diner. Customers queue with orders and lose patience. You work on several pieces at once: heat, forge, quench, temper, grind, fit the handle, test the edge. Steel in the fire heats and tempers while you are elsewhere, and burns if you forget it. Each day needs enough gold for a star; new weapons arrive on days 2, 3, 5 and 7, and gold buys better tools. It runs in phone and desktop browsers.

    pip install bpy pillow pyoidn scikit-image scipy    # plus Node.js and ffmpeg
    python3 web/forge/build.py       # models, textures and baked light; --draft is quicker and noisier
    python3 assets/download_fighters.py; for i in 0 1 2 3 4 5; do python3 web/forge/customers.py $i; done; python3 web/forge/customers.py sheet
    web/forge/media.sh               # three.js and the sounds; needs a Freesound key in FREESOUND_TOKEN
    python3 -m http.server -d web/forge

- `steel.js`: the metal, with no graphics. Each design is a row of stages from bar to blade, and each blow moves the steel under it toward the next stage. Volume is kept throughout. Heat really flows, at game speed.
- `rules.js`: customers, days, prices, upgrades and every timing window. Change the difficulty here.
- `balance.mjs`: robot smiths forge every design and print blows, heats and seconds. Run it after changing `steel.js`.
- `smithy.js`: the room, fire, tools, sparks and glowing steel. `stations.js`: quench barrel, grindstone, handles, things to chop, the shop front. `main.js`: the working day, input, cameras and screens. `audio.js`: sound.
- `build.py`: fetches the models, sculpts the anvil, tongs and brick forge, and bakes daylight and firelight separately so the fire can flicker. `customers.py`: dresses and poses the six customers and draws them; run it after `build.py`.

Models and textures are from Poly Haven; the anvil, tongs, bricks and stump are made by `build.py`. Sounds are from Freesound: "Hammering metall" by jokallset, "Hammer and anvil" by Duasun, "fire2" by tc630. All CC0. The customers are adapted from "Roman", "Celt" and "Gladiator" by Andy Woodhead (CC BY 4.0). `build/` is not in Git, so run the build steps before `scripts/publish_pages.sh forge web/forge`.
