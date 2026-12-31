# New look test

Renders a short anime test scene for Last Exit 1999 from sourced models. The models and sounds are not stored here; download them from the pages below.

| What | Files used | Source | Licence shown there |
|---|---|---|---|
| Characters | AvatarSample_D (`d.vrm`), AvatarSample_D_Darkness (`dd.vrm`), Sakurada Fumiriya (`fumi.vrm`), by the VRoid Project | https://opengameart.org/content/vroid-studio-cc0-models | CC0 |
| Animation | Universal Animation Library 1 (`ual1.glb`) and 2 (`ual2.glb`), by Quaternius | https://opengameart.org/content/universal-animation-library and `-2` | CC0 |
| Pistol | Ultimate Gun Pack, `Pistol_4.obj` (`gun.obj`), by Quaternius | https://opengameart.org/content/low-poly-guns-pack | CC0 |
| Helicopter | `chopper.blend`, converted with `conv.py` (`heli.glb`) | https://opengameart.org/content/half-finished-chopper | CC0 |
| Sounds | Freesound 415912, 427592, 345084, 789222, 773855, 221528, 877977, 118984, 104109, 186932, 482993, 536763, 202537, 342465, 165394, 348242, 94778, 177242, 255111, 387222, 514299, 770200 | https://freesound.org | CC0 |

Build `lib.js` with `npm i three @pixiv/three-vrm esbuild` and `esbuild entry.js --bundle --format=iife --global-name=L --minify --outfile=lib.js`. Copy `../fonts.css` here, run `node serve.js`, then `node film-run.js 0 200 1`.

## The big lobby scene (60 frames a second)

`epic.js` holds the shots, `fx.js` the motion blending, slow motion, glass, fire and tracers. Render one shot with `node epic-run.js out 2 fight`, or four stills of it with `node epic-run.js out 1 fight -4`. `node smooth.js` reads every joint in every frame and lists any that jump. `python3 mix2.py` builds the sound from `events.json`, which `epic-run.js` writes.
