# Delete Florida

Dig a canal along Florida's northern border, starting with your bare hands, until the state breaks off and floats away. A test build of a small Steam game: start to end in 20 to 40 minutes.

    python3 -m http.server -d web                  # then open http://localhost:8000/delete-florida/
    node scripts/check.mjs delete-florida          # the gate
    node web/delete-florida/test.mjs -v            # a robot plays it to the end, and prints when it buys each tool
    node web/delete-florida/stamp.mjs              # after every change: gives the files a new version

You start in the Atlantic and dig west to the Gulf. The sea follows through whatever is dug below the waterline. Nothing but digging ever moves the ground (the owner asked for that): looking back, you see exactly the line you dug. The one exception is the ending, where `rip` opens the crack just before Florida slides off; that is never saved.
Progress is how much of the way is flooded. The stand that buys dirt moves along. West is -x, Florida is +z, the sea is at height 0.

- `rules.js`: tools, gear, crew, ground, news and finds, as data. Prices were fitted with the robot, so run the test after changing them.
- `ground.js`: the ground as distances on a grid: dig, collide, cast a ray, turn a piece into triangles. Same method as [web/dig](../dig).
- `sea.js`: which 20 cm squares are open and how full they are. Water spreads from a full square to its neighbours.
- `game.js`: walking, swimming, digging, the bag, the stand, with no graphics.
- `world.js`: how it looks. `uSplit`, `uRock` and `uCrack` move everything south of the canal at the end; `drift` in the shaders is the only place that does it.
- `map.js`: the Earth. Title, map and ending are the same ball and shader; coasts are stored as distances, so they stay sharp at any zoom.
- `dog.js`, `mind.js`: the dogs. `mind.js` decides what a dog does and where it goes (tested without a picture), `dog.js` shows it: recorded moves, fur in layers, head and tail. `make-dog.mjs` makes the model from Quaternius' Shiba Inu; its first lines say how.
- `main.js`: `chart` is the map's moving and zooming. Also camera, controls, sound, screens, the ending (`filmed`, `orbit`). `arms.js`, `swing.js`, `tools.js`, `clods.js` came from `web/dig`.
- `make-map.py`: bakes the map pictures and `border.js`. Its first lines say how.

What keeps it fast: only what is in view and near is drawn, grass is sorted by square, dug blocks that are left alone are joined into 8 m pieces, the sun's shadow
is redrawn only when needed, and the map is drawn instead of the world, never on top of it. Everything borrowed is in `credits.json`.
