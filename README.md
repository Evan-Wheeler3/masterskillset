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
| [web/strange-skies/](web/strange-skies) | Strange Skies, a space exploration game with worlds made from a seed |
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

## Strange Skies

`web/strange-skies/` is a space exploration game for PS5 controller, keyboard or touch. One piece of text makes a whole star system: planets, moons, a ringed giant, asteroids and a sky with a quasar. You fly from space to the ground without a loading screen, land, get out and explore on foot with a jetpack. Every world has its own plants, animals and ruins to scan into a journal. Discoveries and trade earn credits, and trading posts and a space station sell parts for a ship built from sections. The ship, credits, position and journal are saved in the browser.

Rocks, plants and crystals can be gathered with a beam and used to build bases, which stay where you put them. Bases can hold drills, greenhouses, a workbench and gates that join them.

You dress your explorer and build a blaster from parts. Some animals hunt, machines guard the ruins and pirates turn up in space; a Peaceful setting turns all of that off. Warp cells take you from star to star on a map, trading posts have jobs, and a trail of singing stones leads to the quasar. Storms, caves full of crystals, a rover, a pet and a photo mode round it off.

There is a living sea to dive into, and people at the trading posts with stories to follow over four favors each. Giant wonders stand on some worlds, and enormous animals walk, dig and swim there. Out in space there are rarer things: whales the size of a town, electric storms, a pirate warship and dead ships you can board. A star or a base can be sent to a friend as a code. There is no live multiplayer.

There is nothing to build. All shapes, colors and sounds are generated; only three.js comes along, in `lib/`.

    python3 -m http.server -d web/strange-skies
    node web/strange-skies/test.mjs          # checks worlds, prices, ships and bases without a browser

- `planets.js`: the generator. `KINDS` holds each kind of world: land shape, ground colors and what grows there. Add a kind there to add a world. `rng.js` has the seeded random numbers and noise.
- `worker.js`: runs the generator off the page's main thread. `land.js` decides which tiles are needed and draws them; tiles split in four as you get closer and melt into each other.
- `shaders.js`: light, shadows, air, clouds, seas, sky and post-processing. The camera always sits at 0,0,0 and the universe moves, so nothing jitters at large distances.
- `space.js`: sky, stars, giant, asteroids, meteors, comet. `shapes.js`: plants and rocks.
- `ship.js`: the ship as separate parts on fixed joints (`PARTS`, `STARTER`), ready for the ship builder.
- `gather.js`: what each plant and rock gives, and how much fits in the pack. `base.js`: the building pieces (`PIECES`, `SETS`), where they may go, how they look and what they stop.
- `hero.js`: looks and blaster parts. `walk.js`: the explorer. `fight.js`: machines, pirates and shots. `life.js`: animals.
- `people.js`: the people, their stories and what they say. `wonders.js`: the giant landmarks. `beasts.js`: giant animals in space and on land. `storm.js`, `warship.js`, `hulk.js`: space storms, the pirate warship and the dead ships.
- `share.js`: codes for stars and bases. `quality.js`: keeps the picture smooth. `guide.js`: the first steps. `flora.js`: plants of the newer worlds and the sea floor.
- Stars visited before the newer kinds of world existed keep their old worlds (`save.old`), so never change what an existing kind or star turns into.
- `stars.js`, `starmap.js`: where the stars are and the map. `quests.js`: jobs and the story. `sites.js`: stones, wrecks and cave mouths.
- `craft.js`: base machines and workbench recipes. `weather.js`: storms. `cave.js`: caves. `rover.js`, `pet.js`: as they say.
- `flight.js`: how the ship moves and lands. `input.js`: controller, keyboard and touch. `audio.js`: engine, wind and music.
- `main.js`: frame loop, camera, screen text and menus. It lowers the resolution when the frame rate drops.

Changing `makeSystem`, `KINDS` or the noise changes every existing world, so saved positions may no longer fit.
