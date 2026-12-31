# Touchdown

Live at https://evan-wheeler3.github.io/masterskillset/touchdown/.

`web/touchdown/` is a tornado game for phone and desktop browsers. You start as a small spiral cloud on a sunny day, steer it over a voxel farm town, choose where the funnel touches down and tear things apart until it fades. Damage is money, and between storms you spend it on nine upgrades and on the next of six skies, from clear day to the last storm. Nothing improves unless it is bought. The town is rebuilt before each storm, and progress is saved in the browser.

Drag (or W A S D) to steer, Touch down / Throw button (or Space), Gust button (or G), tap or click to strike with lightning, P to pause. There are no models, textures or sound files, so there is nothing to build.

    python3 -m http.server -d web        # then open http://localhost:8000/touchdown/

- `progress.js`: skies, goals, upgrades and prices. `PAY` is what a storm earns at each sky; prices hang on it. No graphics, so it can be tested alone.
- `main.js`: game loop, steering, camera, abilities and screens. `TUNE` at the top sets how fast a storm wins back energy.
- `storm.js`: funnel, clouds, lightning, rain, sparks and the picture passes. The funnel and clouds are drawn at reduced resolution.
- `wreck.js`: destruction. The wind removes voxels weaker than it; anything no longer connected to the ground comes away as one body.
- `town.js`: voxel models, their place on the map, and the painted ground.
- `voxel.js`: colours and strength of each material, the mesher and the shared material. `audio.js`: synthesised sound.

Add `?test` to the address to stop the loop and step the game by hand through `window.game`; `game.dev(sky, level)` jumps ahead.

In shaders, never give `pow()` a negative number: Apple graphics return a broken value, which the glow turns into bright white orbs.
