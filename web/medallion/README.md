# Medallion

A New York taxi game, as a first playable mockup. Pick people up, drive them where they are going, earn the meter and a tip. There is no other goal.

    python3 -m http.server -d web        # then open http://localhost:8000/medallion/
    node scripts/check.mjs medallion     # the gate

## What works

Driving with a chase camera on the real streets, crashes that push, spin and dent cars, posts and hydrants that give way, people who cross with the light, jump clear, get knocked over and get up again, repairs from the menu, traffic that obeys lights, passengers with their own idea of a good ride, a meter and tips,
directions, a radio, and weather and time of day that change by themselves. The menu sets either one by hand.
Not built yet: spending money (cab decals, apartment, clubs, bars, delis), getting out of the cab.

## How it is made

- `city.js`: streets, blocks, one-way signs, traffic lights and directions. `lots()` gives the buildings of a block: an outline and a height each
- `fleet.js`: loads vehicles, people and scanned surfaces. The man's walk is baked into a picture, so a crowd is one draw call
- `crash.js`: two boxes meeting: who is pushed where, and how crushed each side gets. `CRUSH` in `looks.js` turns that into bent metal, once for the points and once for the shading of every pixel
- `people.js`: everyone on foot: walking, crossings, jumping clear, falling, getting up. The poses are made in `crowd()` in `fleet.js`
- `pace.js`: a phone that only draws 30 frames a second (Low Power Mode) keeps a sharp picture
- `rules.js`: driving, traffic, riders and money, with no graphics. `test.mjs` plays it with a robot
- `world.js`: builds blocks as you come near and drops them behind you. `shapes.js` makes street furniture, `art.js` the signs
- `looks.js`: all materials. Rooms behind windows, shop fronts, bricks, puddles and car paint are worked out per pixel, so walls stay plain rectangles
- `gfx.js`: draws a frame. Lamps and headlights are one picture of the street seen from above, so hundreds cost one texture read
- `sky.js`: hour and weather turned into light. `radio.js`: the stations. `main.js`: input, camera, words on screen

Sounds, vehicles, people and surfaces are downloaded (`credits.json`); streets, windows, shops and signs are generated. Every business and film on the signs is invented.
C changes the camera: high, higher, low.

Useful addresses: `?auto` drives by itself, `?hour=19&weather=clear` (clear, rain, fog, snow), `?q=0` to `?q=6` holds one quality step (0 is best), `?seed=3`.

## Real city data

`manhattan.json` covers 14th to 59th St, 11th to 1st Ave, from NYC Open Data: "Centerline" (inkn-q76z) for the roads and "Building Footprints" (5zhs-2jue).
`python3 web/medallion/tools/city_data.py` makes it again (needs `shapely`). Real, in true metres: where every avenue and street runs, its width, lanes and direction,
stretches that are closed (Bryant Park, Penn Station, Grand Central), Broadway with its car-free parts, and 9,243 building parts with height and year.

Simplified: each road has one width and direction for its whole length (the most common one), and crossings are square. Parking lanes are 2.5 m everywhere.
Broadway has no traffic, lights or directions of its own. There are no bus or bike lanes, viaducts or tunnels. All ground is flat.
Invented: windows, shops, setbacks, what a building is made of (guessed from height and year), arrows, parked cars, trees, and everything outside the area.

## Vehicles

    node web/medallion/tools/fuse.mjs cab downloaded.glb out/       # also sedan, van: one mesh, one atlas, parts marked, lighter copies for far away
    node scripts/asset.mjs pack out/cab.glb web/medallion --as hero --id cab --name ... --by ... --license CC-BY --source ...

`cab` is `hero`, `cab-near` and `van` are `prop`, the `-far` ones are `far`, `sedan` is `hero`. The originals come from Sketchfab by way of Objaverse; addresses are in `credits.json`.
