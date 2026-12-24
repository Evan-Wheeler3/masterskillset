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

`scripts/publish_pages.sh` puts the finished game on the `gh-pages` branch, which GitHub Pages serves at https://evan-wheeler3.github.io/masterskillset/. It replaces the branch's one commit each time.

`web/arena/skin.py` paints the skin, face, eyes and hair of the gladiators. `gladiators.py` calls it.

The fighters are "Stylized gladiator" by count_zero and "Gladiator" by Andy Woodhead (CC BY 4.0, adapted), and the moves are by Quaternius (CC0, links in [assets/FIGHTER.md](assets/FIGHTER.md)). The gladius, scutum, legion helmet, plate and your own arms and bracers are from Andy Woodhead's "Roman", the oval shield from his "Celt", and the parma, murmillo helmet and arm guard from his "Gladiator" (all CC BY 4.0, adapted). The emperor and the Colosseum's statues and spectators are adapted from the same three figures. The other weapons, the kite shield, room props, lion heads, horses, sand, stone and sky are from Poly Haven (CC0).

Add `#quick` to the page's address to skip the walk through the tunnel.

## Daily CTP

`web/ctp/` is a daily disc golf game for phone browsers. Everyone gets the same real hole and disc each day, their own wind, and one throw to land closest to the pin. You set the aim, height and tilt first, then pull back for power and let go.
The game needs its server, in `site/`, to give out the wind and take the throw. The files:

- `day.js`: picks each day's hole and disc from its number, and names where a throw landed. Changing it changes the days, so to change the discs add a new set with a later first day, and check it with `node test.mjs survey`.
- `flight.js`: the discs, each with a name and flight numbers (speed, glide, turn, fade) that `flies` turns into physics, and how they fly, skip and hit the basket, with no graphics, so it can be tested alone. `GROUND` lists how each kind of ground treats a disc. Bumps depend only on the spot, so the same throw always lands in the same place.
- `test.mjs`: prints how each disc flies, checks that nothing goes through the basket, then searches for a close throw in 15 winds the server could give. After changing a hole or how discs fly, run `node test.mjs survey <part> <of>` to check every wind, and update `fair` in `site/winds.js`.
- `game.js`, `sound.js`, `index.html`: the screens, controls, scoring and sounds.
- `learn.js`: the How to play pages. `sounds/`: recorded sounds and music, made by `sounds.py` and credited in `site/about.html`.
- `board.js`: the page's side of the server: the wind, the throw and the leaderboard.
- `site/`: the website. `worker.js` is the server (Cloudflare Workers with a D1 database): it gives each player one wind and one throw a day, and works out where each throw landed itself. `winds.js` picks the winds, and now and then changes the wind during a flight. Nothing on the page may mention or reveal that before the throw is in. For an older database, see the columns in `schema.sql`. To run it here: `cd site && npm install && npx wrangler d1 execute dailyctp --local --file schema.sql && npm run dev`, then `npm test` in another window. An owner can throw again after their real throw, and those throws are never saved. To make one, put the SHA-256 of a random 48-character key in the `invites` table and open `/owner#<key>` once in their browser. Every push to the connected branch is built and put online at dailyctp.com by Cloudflare. The leaderboard is worked out ahead and kept in `boards`, so a busy day stays inside the free database limits. `counts` holds daily totals of visits, shares and where people came from, never who; owners see them at `/owner`. `share.jpg` is the picture a shared link shows. New tables in `schema.sql` must be added to the live database before a push.
- `alive.js`: the 3D trees near you, drifting pollen and leaves, sunbeams and birds. Only for show.
- `real.js`, `photo.js`: turn a measured place into a playable hole, and draw it. The trees, sky and ground come from `look/`.
- `basket.js`, `disc.js`: the basket, and the discs, shaped by their flight numbers, with their plastic and stamps.

Out of bounds is anything paved, or off the map. That is a stand-in until each hole's real rules are added.

### Real holes

`course.py` rebuilds a real hole from public LiDAR, a public-domain USDA aerial photo and OpenStreetMap (which must be credited), and writes the folder `courses/<id>/`. The home picture, `poster.jpg`, is a screenshot. Crockett 1 was made with:

```
cd web/ctp && pip install numpy scipy scikit-image pillow laspy lazrs pyproj
python3 course.py crockett-1 "Crockett Park, hole 1" 35.981125 -86.768178 35.981615 -86.769060 0 35.981902,-86.768893,91 35.981996,-86.769325,94
node test.mjs 14 1
```

The ground, trees and road are measured. So are the kinds of ground: thick, dry and bare patches come from the photo's colour, unmown edges from the survey, gravel only where the map says so (none near this hole). Windows, doors and roof shingles are made up. The tee and basket come from the course map, lined up with the photo. Tree species, bushes in the woods, wall colours and the hills beyond 420 m are guesses.

The other 17 holes come from `sh crockett.sh <hole>` (run it in `web/ctp`), which holds each tee and pin. `CTP=draft` builds without the photo into `courses/cache/draft`, and `CTP=park` uses one saved photo of the park (`courses/cache/park.png`, corners in `park.json`) when the photo server is down. In the woods the fairway is found from how little the survey sees growing under the leaves, and trees beside the tee step back so their branches do not hang over it.

From day `ROTATE` (in `day.js`) the holes take turns, each with its own set of discs that can reach the pin in any wind. Holes 4 and 14 are built but left out: no throw in the game reaches them. `HOLE=6 node test.mjs` checks one hole. Owners can play any built hole (`ALL` in `day.js`) from Settings, under Test a hole; the server scores those throws but saves nothing. The server scores from `play.json`, a slim copy of `hole.json` that `site/build.mjs` makes.

### Holes from around the country

`courses/holes.json` lists every short enough US hole mapped in OpenStreetMap. To build more:

```
cd web/ctp && pip install laspy lazrs pyproj reverse_geocode
python3 away.py 4 next 20          # the 20 best places not tried yet. survey.py finds the LiDAR survey of each
node fit.mjs w1085401281 ...       # which discs can finish close in the harshest winds, saved in meta.json
python3 gather.py                  # lists the good ones in courses.js
```

`gather.py` leaves out holes with a problem (water at the pin, a building in the way), fewer than 3 fair discs or no home picture. Only owners see the rest, under Test a hole in Settings, where they mark each one good or skip. Those answers are in the `verdicts` table. To put the good ones in the daily game, add a season to `SEASONS` in `day.js` that starts on a day nobody has begun. Never change a season that has started.

Where the aerial photo could not be fetched, `course.py` paints the ground from the map and the survey. Water counts as out of bounds.

### Accounts

Playing needs no account. A player can save theirs with a passkey (`account.js`, and `passkey/` in `site/worker.js`), then sign in on another phone. What that phone had played joins the account, but a day never holds two throws. Passkeys belong to dailyctp.com, so they do not work on another address. To try them here, run `wrangler dev` with a config that has no `routes`.

The home screen shows `courses/<id>/poster.jpg` while the hole loads, if there is one. It is a screenshot of the home screen without the text.

### The photographic look

`look/` is already built, so you only need this to change it. `grow.mjs` grows trees with [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT). `trees.py` photographs each one in Blender's path tracer from 12 sides, and once from the sun for its shadow. `pack.py` packs those pictures with the sky and ground scans. `near.py` makes light 3D versions of the same trees for close up, with the sun and shade worked out in advance (`near.bin`). The first lines of each give the commands. Sky, small tree and leaf and road scans: Poly Haven. Grass and concrete scans: ambientCG. Both are CC0.

The sun's place is baked into the tree pictures, so moving it means rendering them again.
