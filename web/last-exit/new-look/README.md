# New look test

Renders a short anime test scene for Last Exit 1999 from sourced models. The models and sounds are not stored here; download them from the pages below.

| What | Files used | Source | Licence shown there |
|---|---|---|---|
| Characters | AvatarSample_D (`d.vrm`), AvatarSample_D_Darkness (`dd.vrm`), Sakurada Fumiriya (`fumi.vrm`), by the VRoid Project | https://opengameart.org/content/vroid-studio-cc0-models | CC0 |
| Animation | Universal Animation Library 1 (`ual1.glb`) and 2 (`ual2.glb`), by Quaternius | https://opengameart.org/content/universal-animation-library and `-2` | CC0 |
| Pistol | Ultimate Gun Pack, `Pistol_4.obj` (`gun.obj`), by Quaternius | https://opengameart.org/content/low-poly-guns-pack | CC0 |
| Helicopter | `chopper.blend`, converted with `conv.py` (`heli.glb`) | https://opengameart.org/content/half-finished-chopper | CC0 |
| Sounds | Freesound 415912, 427592, 345084, 789222, 773855, 221528, 877977, 118984, 104109 | https://freesound.org | CC0 |

Build `lib.js` with `npm i three @pixiv/three-vrm esbuild` and `esbuild entry.js --bundle --format=iife --global-name=L --minify --outfile=lib.js`. Copy `../fonts.css` here, run `node serve.js`, then `node film-run.js 0 200 1`.
