# Forest creek film

[video/](.) is a 21-second film in one unbroken shot: a waterfall, a bee, a butterfly, and a fish that leaps for a dragonfly and misses.
The rocks, plants, trees and ground are catalogued scans; the animals, daisies and water are modelled in code. Rendered in Blender Cycles.

- `timeline.py`: the camera and what every animal does when. `creatures.py`: the animals and daisies. `creek.py`: the scene and the renderer.
- `finish.py`: mist, sun rays, colour and encoding. `sound.py`: the sound mix.
- `.github/workflows/render-creek.yml` renders it on 20 machines whenever that file changes on the film's branch. The video is the run's `forest-creek` artifact.

The sounds are CC0 recordings from Freesound by kvgarlic, Nox_Sound, SduggySounds, dslrguide, asherkaye2, qubodup, Robak1974 and Wakerone; their numbers are in `sound.py`.
