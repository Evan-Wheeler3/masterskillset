---
name: sound-effects
description: Make sound effects from code, or find, license, trim and level recorded ones from Freesound. Use when a game or film needs clicks, hits, steps, doors, ambience or any other sound that is not music.
metadata:
  group: Sound
  proof: node web/kit/test.mjs
---

# Sound effects

Made by code first: nothing to download and nobody to credit.

```js
import { effects, RECIPES } from '../kit/v1/sfx.js';
const fx = effects(sound); fx('hit', { volume: .6 });      // sound = audio() from web/kit/v1/audio.js
```

There are 16 recipes, from `click` to `door`. A new one is a layer or a list of them: a sharp start (noise), a body (a falling tone) and a tail.
Films: `synth('hit')` gives samples for an `AudioBuffer`.

Real recordings for things people know by ear: animals, crowds, rain, voices, engines.

    node scripts/sound.mjs find sword clang                                     # CC0 and CC-BY only
    node scripts/sound.mjs find forest birds --long                             # for ambience
    node scripts/sound.mjs get 326853 web/my-game --as effect --name clang      # trimmed, levelled, mono, credited
    node scripts/sound.mjs check web/my-game/sounds/clang.mp3

- Choose by rating and downloads, and prefer CC0. CC-BY needs a visible credit.
- Nothing may sound like a loop: 8 to 20 recordings of each kind, shuffled, each with its own pitch, level and brightness; engines and places from random stretches faded together. `web/delete-florida/ears.js` does it.
- After a batch, read every name in `credits.json`: a "footstep" once was a victory jingle.
- Freesound refuses everything (403) for a long time after about 60 quick downloads: one every few seconds. OpenGameArt has whole CC0 packs for `sound.mjs pack`.
- You cannot hear. Say so, choose by name and length, and tell the user which sounds to listen to.
- Every action answers within 50 ms. Vary the pitch of repeats (`fx` does this). Steps and clicks quiet, rewards and danger clear.
- Loudness, from loud to soft: speech, important events, music, ambience. Use `pan` for things to the side.
- Everything must be playable with the sound off.
