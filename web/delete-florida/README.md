# Delete Florida

Dig a canal along Florida's northern border, starting with your bare hands, until the state breaks off and floats away. Five chapters, about an hour. At the end of each one you eat a Georgia peach and grow ten times as tall, so the same 92 steps of ground stand for a longer piece of the real 797 km (495 mile) border.

    python3 -m http.server -d web                  # then open http://localhost:8000/delete-florida/
    node scripts/check.mjs delete-florida          # the gate
    node web/delete-florida/test.mjs -v            # a robot plays it to the end, and prints when it buys each tool
    node web/delete-florida/stamp.mjs              # after every change: gives the files a new version

The player never sees the word chapter: to them it is one game in which they grow. Saves of the old test build start over (a copy stays under `florida-test-build`).

You start in the Atlantic and dig west to the Gulf. The sea follows through whatever is dug below the waterline. Nothing but digging ever moves the ground (the owner asked for that): looking back, you see exactly the line you dug. The one exception is the ending, where `rip` opens the crack just before Florida slides off; that is never saved.
Progress is how much of the way is flooded. The stand that buys dirt moves along. West is -x, Florida is +z, the sea is at height 0.

Scale: one step is 1, 10, 100, 1,000 and 5,700 m (`STAGES` in `rules.js`). The border length is measured from the US Census outline by `make-map.py`. Roads and cities in the last two chapters stand where they really are; cars, houses, ships and planes have about their real size next to you. The tools (Ohio, the Moon) are jokes and are not to scale.

- `rules.js`: chapters, tools, gear, crew, ground, news, finds, jobs and achievements, as data. Prices were fitted with the robot, so run the test after changing them.
- `ground.js`: the ground as distances on a grid: dig, collide, cast a ray, turn a piece into triangles. Same method as [web/dig](../dig).
- `sea.js`: which 20 cm squares are open and how full they are. Water spreads from a full square to its neighbours.
- `game.js`: walking, swimming, digging, the bag, the stand, with no graphics.
- `world.js`: how it looks. `uSplit`, `uRock` and `uCrack` move everything south of the canal at the end; `drift` in the shaders is the only place that does it.
- `scenery.js`: what stands on the land in each chapter. `see` sends only what the camera can see; `dig` and `step` take away what you dig up or step on. `make-toys.mjs` packs the cars and houses.
- `crew.js`: the helpers (not the dog) and their jobs. They dig, haul, burrow and push on the Georgia side, and the alligator swims in the canal, so nobody is in the way. Their pits are drawn on top: the real ground only changes where you dig. `make-crew.mjs` packs the ones with a skeleton.
- `kit.js`, `models/kit.glb`: 22 things in one file, most of them tools, with colours in the corners instead of pictures. `make-kit.mjs <folder>` builds it from the unpacked npm packages `pengcut-models-1` to `-10` (Polyfork, CC BY 4.0), and the mole and the alligator too.
- `panels.js`: shop, logbook and settings. `story.js`: lessons, the opening, the newspapers. Both are mostly text.
- `make-south.py`: bakes `assets/south.webp` (how far each place is from the sea, for the last chapter) and `ohio.js`.
- `map.js`: the Earth. Title, map and ending are the same ball and shader; coasts are stored as distances, so they stay sharp at any zoom.
- `dog.js`, `mind.js`: the dogs. `mind.js` decides what a dog does and where it goes (tested without a picture), `dog.js` shows it: recorded moves, fur in layers, head and tail. `make-dog.mjs` makes the model from Quaternius' Shiba Inu; its first lines say how.
- `main.js`: `chart` is the map's moving and zooming. Also camera, controls, sound, screens, the opening (`opening`), growing (`grown`, `growing`) and the ending (`filmed`, `orbit`, `papers`). `arms.js`, `swing.js`, `tools.js`, `clods.js` came from `web/dig`.
- `make-map.py`: bakes the map pictures and `border.js`. Its first lines say how.

What keeps it fast: only what is in view and near is drawn, grass is sorted by square, dug blocks that are left alone are joined into 8 m pieces, the sun's shadow
is redrawn only when needed, and the map is drawn instead of the world, never on top of it. Everything borrowed is in `credits.json`.
