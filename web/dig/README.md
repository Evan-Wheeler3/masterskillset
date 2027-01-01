# Straight Down

Dig to the centre of the Earth, starting with your bare hands. An incremental game in first person: a full dig takes about 25 minutes.

    python3 -m http.server -d web        # then open http://localhost:8000/dig/
    node scripts/check.mjs dig           # the gate
    node web/dig/test.mjs -v             # a robot plays it all, and prints when it buys each tool

Hold the ground to dig. Ore pays well, plain dirt pays about 5% of that. Money buys tools, skills and helpers, in any order: nothing is unlocked by depth.
Glowing cracks dig several times deeper and shake loose the ore around them. Landmarks on the way down are only something to read.
Keys: Space digs, arrows aim, B buys the tool on the button, E opens the shop, Q looks up.

- `rules.js`: the game itself, with no graphics. Prices are in `COSTS`, and how fast each depth goes is in `HARD`. Both were fitted with a robot,
  so after changing what tools, skills or ore pay, run the test and read its times.
- `world.js`: meadow, sky and the pit. The floor is a grid of heights; one shader colours floor and walls by the depth at which each layer began.
- `tools.js`: everything held, met or found, modelled in code. A new tool needs a line in `TOOLS`, a price in `COSTS` and a function in `make`.
- `main.js`: camera, hands, flying dirt, sound and screens. `index.html` and `style.css`: the page.

The depth shown is real. The picture follows it exactly for the first 3.5 m and then goes down at a speed that feels right.
Textures, sky, sounds and font are listed in `credits.json`.
