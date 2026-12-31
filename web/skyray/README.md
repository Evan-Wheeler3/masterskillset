# Skyray

Live at https://evan-wheeler3.github.io/masterskillset/skyray/.

`web/skyray/` is a flying, dueling and collecting game for iPhone browsers. Pick a first creature and fly it through seven worlds. Creatures come out to face you, and each meeting turns into a turn-based duel: choose one of four moves, then tap as the rings meet to hit harder or dodge. Win and that creature joins you, to fly as and to duel with. At the end of each stretch you pick one of three portals. There are 25 creatures to find, each world has a guardian, and the last one appears once you have the other 24. Drag to steer, drag down to dive, tap to dash. Progress is saved in the browser.

There are no models, textures or sound files: everything is generated when the page loads, so there is nothing to build. `kit.js` holds the body parts, `creatures.js` the 25 bodies, `roster.js` their stats and moves, `duel.js` the rules and `battle.js` the staging.

    python3 -m http.server -d web        # then open http://localhost:8000/skyray/

- `main.js`: drawing, game loop, input and screens. It lowers the picture resolution when the frame rate drops.
- `shaders.js`: sky, sea, rocks and post-processing. The clouds are drawn once per world, so each frame only looks them up.
- `fx.js`: move effects, portals and the warp tunnel.
- `shapes.js`: rocks, arches and whale. The rock collisions use the same tables as the rock meshes.
- `course.js`: draws a safe line first and builds the rocks around it, so there is always a way through.
- `sea.js`: the sea bed, corals, kelp, fish and jellyfish.
- `chapters.js`: colours, light and weather. `audio.js`: synthesised sound.

Add `?check` to the address to print shader errors.
