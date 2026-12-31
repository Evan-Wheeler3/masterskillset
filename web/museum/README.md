# Nothing moves

Live at https://evan-wheeler3.github.io/masterskillset/nothing-moves/ (the site calls this folder `nothing-moves`).

`web/museum/` is the first step of a prop hunt game: you are the museum's night guard, watching eight cameras on black-and-white televisions. Some exhibits are intruders, played by the computer for now, and creep towards the control room when their camera is not on your main screen. It runs in phone and computer browsers.

```
pip install bpy pillow pyoidn        # plus Node.js, used to compact the mesh
python3 scripts/download_assets.py --res 1k $(python3 web/museum/build.py --assets)
python3 web/museum/build.py          # under a minute, 7 MB
python3 -m http.server -d web        # then open http://localhost:8000/museum/
```

- `game.js`: the rules, with no graphics. The numbers to tune are in `RULES` and `NIGHTS`. Only `Game.players` knows who is an intruder, so that an online version can keep it on the server.
- `balance.mjs`: plays hundreds of shifts with robot guards of different skill and prints how often each wins. Their eyesight is a guess, not measured from people.
- `world.js`: the rooms, lights, cameras and control room. `index.html`: the televisions, controls and sound.
- `sounds/`: recordings from [Freesound](https://freesound.org), all CC0: [drag](https://freesound.org/s/578488/) by PostProdDog, [creak](https://freesound.org/s/607912/) by IENBA, [zap](https://freesound.org/s/540012/) by birdswkaren, [static](https://freesound.org/s/335203/) by dotY21, [click](https://freesound.org/s/384701/) by bassmosphere, [hum](https://freesound.org/s/733736/) by chungus43A, [slam](https://freesound.org/s/406197/) by kyles, [stinger](https://freesound.org/s/725223/) by zombieallen.

The models and surfaces are from Poly Haven (CC0).
