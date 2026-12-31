# First Heat

Live at https://evan-wheeler3.github.io/masterskillset/forge/.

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
