# Medallion

A New York taxi game, as a first playable mockup. Pick people up, drive them where they are going, earn the meter and a tip. There is no other goal.

    python3 -m http.server -d web        # then open http://localhost:8000/medallion/
    node scripts/check.mjs medallion     # the gate

## What works

Driving with a chase camera, one-way streets and avenues, traffic that obeys lights, passengers with their own idea of a good ride, a meter and tips,
directions, a radio, and weather and time of day that change by themselves. The menu sets either one by hand.
Not built yet: spending money (cab decals, apartment, clubs, bars, delis), getting out of the cab.

## How it is made

- `city.js`: streets, blocks, one-way signs, traffic lights and directions. `lots()` gives the buildings of a block: an outline and a height each
- `fleet.js`: loads vehicles, people and scanned surfaces. The man's walk is baked into a picture, so a crowd is one draw call
- `rules.js`: driving, traffic, riders and money, with no graphics. `test.mjs` plays it with a robot
- `world.js`: builds blocks as you come near and drops them behind you. `shapes.js` makes street furniture, `art.js` the signs
- `looks.js`: all materials. Rooms behind windows, shop fronts, bricks, puddles and car paint are worked out per pixel, so walls stay plain rectangles
- `gfx.js`: draws a frame. Lamps and headlights are one picture of the street seen from above, so hundreds cost one texture read
- `sky.js`: hour and weather turned into light. `radio.js`: the stations. `main.js`: input, camera, words on screen

Sounds, vehicles, people and surfaces are downloaded (`credits.json`); streets, windows, shops and signs are generated. Every business and film on the signs is invented.
C changes the camera: high, higher, low.

Useful addresses: `?auto` drives by itself, `?hour=19&weather=clear` (clear, rain, fog, snow), `?q=0` to `?q=6` holds one quality step (0 is best), `?seed=3`.

## Real city data

`manhattan.json` holds 5,537 real building outlines with their roof heights and years, 14th to 59th St from 11th to 5th Ave, from NYC Open Data
("Building Footprints", 5zhs-2jue). `python3 web/medallion/tools/city_data.py` makes it again (needs `shapely`). East of 5th Ave the blocks are still invented,
because the avenues there are not evenly spaced and the game's grid is. What is not real: the street grid is regular, so each block is stretched a little to fit;
Broadway is missing; what a building is made of is guessed from its height and year; windows, shops and setbacks are made up.
Collision (`wall()`) treats a block as a rectangle, so open plazas cannot be driven on.

## Vehicles

    node web/medallion/tools/fuse.mjs cab downloaded.glb out/       # also sedan, van: one mesh, one atlas, parts marked, lighter copies for far away
    node scripts/asset.mjs pack out/cab.glb web/medallion --as hero --id cab --name ... --by ... --license CC-BY --source ...

`cab` is `hero`, `cab-near` and `van` are `prop`, the `-far` ones are `far`, `sedan` is `hero`. The originals come from Sketchfab by way of Objaverse; addresses are in `credits.json`.
