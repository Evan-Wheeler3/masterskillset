# The Drowned Library

Live at https://evan-wheeler3.github.io/masterskillset/drowned-library/ (the site calls this folder `drowned-library`).

[web/library/](.) is a ruined, flooded library you walk through in first person: WASD and mouse, or two thumbs on a phone.
The hall, books, window, flora and jacaranda blossom are modelled by script; the furniture, statues, ship and tree are Poly Haven scans.
Bounced light is path-traced in Cycles for day and for night. Sunlight through the stained glass, water, reflections and light shafts run live.

```
pip install bpy pyoidn pillow scipy numpy           # plus ffmpeg and Node.js
FREESOUND_KEY=... web/library/tools/build.sh        # "draft" for a quick preview
python3 -m http.server -d web/library
```

![Day and night](../../demo/library.jpg)

The built files (about 23 MB) go to `web/library/build/`, which Git ignores. Keys: N night, T camera flight, M sound, H hide buttons.

Models, surfaces and sky: [Poly Haven](https://polyhaven.com), CC0. Sounds: Freesound, CC0:
[water](https://freesound.org/s/343742/) by rucisko, [birds](https://freesound.org/s/798842/) by WhisperingEarth,
[night](https://freesound.org/s/853607/) by hafijur_rahman, [wading](https://freesound.org/s/861369/) by ChristopherJngs,
[footsteps](https://freesound.org/s/633291/) by uniuniversal. three.js and meshoptimizer: MIT.
