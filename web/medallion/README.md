# Medallion

A New York taxi game, as a first playable mockup. Pick people up, drive them where they are going, earn the meter and a tip. There is no other goal.

    python3 -m http.server -d web        # then open http://localhost:8000/medallion/
    node scripts/check.mjs medallion     # the gate

## What works

Driving with a chase camera, one-way streets and avenues, traffic that obeys lights, passengers with their own idea of a good ride, a meter and tips,
directions, a radio, and weather and time of day that change by themselves. The menu sets either one by hand.
Not built yet: spending money (cab decals, apartment, clubs, bars, delis), getting out of the cab.

## How it is made

- `city.js`: streets, blocks, one-way signs, traffic lights and directions. `lots()` invents the buildings: an outline and a height each
- `rules.js`: driving, traffic, riders and money, with no graphics. `test.mjs` plays it with a robot
- `world.js`: builds blocks as you come near and drops them behind you. `shapes.js` makes cars, people and street furniture, `art.js` the signs
- `looks.js`: all materials. Rooms behind windows, shop fronts, bricks, puddles and car paint are worked out per pixel, so walls stay plain rectangles
- `gfx.js`: draws a frame. Lamps and headlights are one picture of the street seen from above, so hundreds cost one texture read
- `sky.js`: hour and weather turned into light. `radio.js`: the stations. `main.js`: input, camera, words on screen

Only the sounds are downloaded; all else is generated. Every business and film on the signs is invented.

Useful addresses: `?auto` drives by itself, `?hour=19&weather=clear` (clear, rain, fog, snow), `?q=0` to `?q=6` holds one quality step (0 is best), `?seed=3`.

## Real city data

The street grid uses Manhattan's rough spacing between 14th and 59th St, but the buildings are invented. NYC Open Data publishes building footprints with
roof heights. Each has the same shape as what `lots()` returns, and `raise()` in `world.js` accepts any outline, so real blocks can replace invented ones
one at a time. Collision (`wall()` in `city.js`) still treats a block as a rectangle and would need the outlines too.
