# Straight Down

Dig to the centre of the Earth, starting with your bare hands. A free-roaming incremental game in first person: a full dig takes about two and three quarter hours.

    python3 -m http.server -d web        # then open http://localhost:8000/dig/
    node scripts/check.mjs dig           # the gate
    node web/dig/test.mjs -v             # a robot walks, digs, carries and shops to the centre, and prints when it buys each tool

Walk anywhere in the meadow and dig in any direction. Ore goes in your bag; carry it (or take the rope) to the tent to sell it. Dirt pays too, much less.
Money buys tools, gear and crew in any order: nothing is unlocked by depth.
The ring is always centred on the crosshair and as wide as the next piece, and only that is dug, and the view holds still while digging.
Mouse and keyboard: WASD, mouse, left button or F digs, Space jumps, Shift runs, E shop, R rope, Q swaps tools. Phone: left thumb walks, right thumb looks, round
button digs, as does holding or tapping the ground. Controllers work too.

- `rules.js`: tools, gear, crew, layers, ores and finds, as data. Prices and hardness were fitted with the robot, so run the test after changing them.
- `ground.js`: the ground as distances on a grid: dig, collide, cast a ray, turn a chunk into triangles. Hands and small tools break whole pieces (`chip`) out of a second, 5 cm grid that exists only where somebody dug; big machines carve the 40 cm one (`carve`). A save is the list of both.
- `game.js`: walking, biting, ore, bag and shop, with no graphics.
- `world.js`: how it looks: ground, grass, forest, camp, sky, light. `clods.js`: lumps of earth that break off and fly.
- `arms.js`: the two arms. The elbow follows the wrist, and fingers close until they touch the handle. `swing.js`: the movement of each dig, as keys over time.
- `tools.js`: everything held or found. `fist(g, z, side, r)` marks where a hand holds a tool. Spoon, trowel and spade are scans, the rest is code.
- `main.js`: camera, controls, sound and screens.

The depth shown is real. The world follows it exactly for the first 2 m, then ever faster; it is 157 m from the grass to the core.

The arm comes from MakeHuman's CC0 body. To build it again, unpack the npm package `ara3d-data` 1.4.0 and run
`python3 -I make-arms.py <its assets folder> arm.glb`, then `node scripts/asset.mjs pack arm.glb web/dig --as hero --id arm ...`.
Everything borrowed is in `credits.json`.
- After every change run `node web/dig/stamp.mjs`. It gives the files a new version, and an open or stored copy of the game on a phone then updates itself.
