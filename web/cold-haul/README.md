# Cold Haul

Fly, mine and look after an old asteroid hauler, then sleep your way back to the moon that buys the ore.

You wake in a cryo pod aboard the *Second Wind*. Fly to marked ore, keep the beam's heat in the band until the rock cracks, and pull the pieces in.
Carry the canisters to the racks: metals level across A and B, ice in the cold. Keep the air, coolant, breakers and lenses in order, or ask Halloran to help.
With the contract filled, set course, sleep three months and land at Kestrel Depot. Nothing here can kill you.
A new game opens with a card and the log he records before every sleep (`opening.js`). Its words are the scene `log` at the top of `words.story.txt`: change them there, and the timing follows. Press twice to skip.
Plays with keys and a mouse, by touch, or with a PS5 or Xbox controller; the hints on the screen follow whichever is in use.

    python3 -m http.server -d web        # then open http://localhost:8000/cold-haul/ (add ?debug for window.coldHaul)
    node scripts/check.mjs cold-haul     # the gate
    node web/cold-haul/test.mjs          # a robot fills a contract, sleeps, lands and is paid

| File | What it does |
| --- | --- |
| `rules.js` | The game with no graphics: flight, mining, cargo, wear, Halloran, pay. Tune it in `RULES`, `CONTRACTS` and `UPGRADES` |
| `main.js`, `screens.js` | Controls, camera, sound, talk, the sleep, marks over the view; the live screens in the ship |
| `cabin.js`, `space.js` | Inside: rooms, people, canisters, doors. Outside: rocks, planet, hull, beam, depot |
| `look.js`, `signs.js` | Materials, and the camera's own glow, tone and grain; every label on the ship |
| `words.story.txt` | All of Halloran's lines, in the kit's story form |
| `layout.json` | Where everything is. Written by `tools/interior.py`; do not edit it |

## Building the ship again

The ship, depot and suit are made by the Python files in `tools/`. The light in the rooms is path-traced in Blender Cycles and saved as a picture.

    python3 -m venv ve && ve/bin/pip install bpy pyoidn scipy pillow numpy && npm ci --prefix scripts
    cd web/cold-haul
    ve/bin/python tools/interior.py --quick --build /tmp/ch    # 1 minute, for looking. The real one, without --quick, takes 20
    ve/bin/python tools/exterior.py --build /tmp/ch            # hull and depot, 3 minutes
    node ../../scripts/asset.mjs moves && ve/bin/python tools/suit.py --build /tmp/ch

The room models and `tex/lm_*.webp` must come from the same run: each run lays the light picture out afresh.
`tools/textures.mjs` and `tools/props.mjs` fetch the scanned surfaces and props.

Scans, props and rocks are CC0 from Poly Haven, moves are Quaternius's CC0 library, sounds are CC0 from Freesound. `credits.json` names everyone.
