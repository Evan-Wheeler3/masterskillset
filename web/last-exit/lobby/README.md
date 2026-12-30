# Last Exit 1999: The Fortieth Floor

Mission 1 of the story, playable. Anime action from the side, with a camera that swings in. PS5 controller or keyboard.

- `STORY.md`: the whole story, 16 missions with scenes and dialogue.
- `python3 build.py [out.html]` packs everything into one HTML file.
- To work on it, serve this folder and open `index.html`. `?manual` stops the clock so a test can call `step(1/60)` and `draw()`.

| File | What it does |
|---|---|
| `rig.js` | Cel shader, characters, moves, posing, guns, sunglasses |
| `set.js` | The lobby, city, helicopter, fortieth floor, bedroom |
| `fx.js` | Glass, sparks, fire, bullets, and the final picture (bloom, grain, speed lines) |
| `audio.js` | Sound, music, slow-motion pitch |
| `main.js` | Loading, controller, menus, subtitles, clock |
| `play.js` | Hibiki, Collectors, Kuroda, the helicopter, camera |
| `story.js` | Cutscene player and scenes, title screen |
| `tools/` | How the assets were made from their sources |

Assets are all free to use and change: characters are VRoid sample models (CC0), moves are Quaternius Universal Animation Library 1 and 2 (CC0), sounds are CC0 recordings from Freesound. Full source list: `../new-look/README.md`.
