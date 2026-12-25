# On the Fly

You are a housefly with one day to live, a bucket list, and a very grumpy old man with a swatter. Cross off six of the eight items and the window opens. Three generations of flies share one day; each death lets the next egg inherit a trait.

Everything here is separate from the arena and the storeroom. It reads the shared scripts and assets and changes none of them.

## Controls

| | Phone | Computer |
| --- | --- | --- |
| Fly | Hold a thumb down; lift it to hover | W speeds up, S brakes |
| Turn, climb, dive | Push that thumb | Mouse, or A and D to turn |
| Walk, once landed | Left thumb | W A S D |
| Look around, once landed | Right thumb | Mouse |
| Take off, or dash | The round button | Space |
| Bucket list | Top right | Tab |
| Pause | Top left | P or Esc |

In the air you always face where you fly. To look and move separately instead, pause and change "Flying".

Touch any surface to land on it: walls, ceiling, fan, television, Grandpa. Points come from staying close to him. Watch for the shadow, which shows where the swatter will land.

## Build

`build/` is not in Git. From the repository's root, with Python 3.13 and Node.js:

```sh
pip install bpy pillow pyoidn numpy
python3 web/on-the-fly/fetch.py
python3 scripts/download_assets.py --res 2k --id book_encyclopedia_set_01
python3 scripts/download_assets.py --res 2k --id meadow_2
python3 web/on-the-fly/build.py      # the room and its light; add --draft for a fast one
python3 web/on-the-fly/grandpa.py
python3 web/on-the-fly/sounds.py     # needs FREESOUND_TOKEN
python3 web/on-the-fly/pack.py       # libraries, fonts, the file list
python3 -m http.server -d web/on-the-fly
```

If the full bake is interrupted, run it again with `--reuse`.

## Files

- `index.html`, `game.js`: the page, the rules, flying, landing and the camera
- `world.js`: the room, its light through the day, collision, television, vases, window
- `grandpa.js`: Grandpa's body, moods, aim and slipper
- `fly.js`, `sound.js`: the fly, and all sound
- `build.py`, `patterns.py`, `grandpa.py`, `sounds.py`, `pack.py`, `fetch.py`: make `build/`

## Credits

- Grandpa: ["Animated Old Man Character" by Théo Lerbeil](https://sketchfab.com/3d-models/3f74a8547aaf422686bb28768f7ce27c), CC BY 4.0. Changed: resized, smoothed, given a new skeleton and animated in code.
- Furniture, food, surfaces and the meadow: [Poly Haven](https://polyhaven.com), CC0.
- Sounds: Freesound contributors, CC0, each listed in `credits.json`. The music is composed in `sounds.py`.
- three.js and three-mesh-bvh (MIT), Shrikhand and Figtree (SIL Open Font License). Their licences are copied into `build/lib`.
- The wallpaper, the rug, the fly, the swatter and the football match are drawn in code.
