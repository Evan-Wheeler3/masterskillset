# Last Exit 1999

Missions 1 and 2 of the story, playable, with every line voiced. Anime action from the side, with a camera that swings in. PS5 controller or keyboard.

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
| `script.js` | Every spoken line. `STORY.md` must match it: `python3 tools/check-script.py` |
| `voice.js` | Where each recorded line sits in `voices.bin`, and how open the mouth is (made by `tools/voice-pack.py`) |
| `props.js` | Furniture, elevators, pay phones, the street outside, snow |
| `roofs.js` | The rooftops of mission 2 |
| `mission1.js`, `mission2.js` | Who you fight, where, and what is said |
| `play.js` | Hibiki, Collectors, Kuroda, the helicopter, camera |
| `story.js` | Cutscene player and scenes, title screen |
| `tools/` | How the assets were made from their sources |

Difficulty numbers are in one place: `D` in `play.js`.

Assets are all free to use and change: furniture, pay phones and roof equipment are Poly Haven models (CC0); voices were made with Kokoro-82M (Apache-2.0), run locally; characters are VRoid sample models (CC0), including Sendagaya Shino as Juno, moves are Quaternius Universal Animation Library 1 and 2 (CC0), sounds are CC0 recordings from Freesound. Full source list: `../new-look/README.md`.
