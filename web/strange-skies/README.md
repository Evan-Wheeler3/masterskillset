# Strange Skies

Live at https://evan-wheeler3.github.io/masterskillset/strange-skies/.

`web/strange-skies/` is a space exploration game for PS5 controller, keyboard or touch. One piece of text makes a whole star system: planets, moons, a ringed giant, asteroids and a sky with a quasar. You fly from space to the ground without a loading screen, land, get out and explore on foot with a jetpack. Every world has its own plants, animals and ruins to scan into a journal. Discoveries and trade earn credits, and trading posts and a space station sell parts for a ship built from sections. The ship, credits, position and journal are saved in the browser.

Rocks, plants and crystals can be gathered with a beam and used to build bases, which stay where you put them. Bases can hold drills, greenhouses, a workbench and gates that join them.

You dress your explorer and build a blaster from parts. Some animals hunt, machines guard the ruins and pirates turn up in space; a Peaceful setting turns all of that off. Warp cells take you from star to star on a map, trading posts have jobs, and a trail of singing stones leads to the quasar. Storms, caves full of crystals, a rover, a pet and a photo mode round it off.

There is a living sea to dive into, and people at the trading posts with stories to follow over four favors each. Giant wonders stand on some worlds, and enormous animals walk, dig and swim there. Out in space there are rarer things: whales the size of a town, electric storms, a pirate warship and dead ships you can board. A star or a base can be sent to a friend as a code. There is no live multiplayer.

There is nothing to build. All shapes, colors and sounds are generated; only three.js comes along, in `lib/`.

    python3 -m http.server -d web/strange-skies
    node web/strange-skies/test.mjs          # checks worlds, prices, ships and bases without a browser

- `planets.js`: the generator. `KINDS` holds each kind of world: land shape, ground colors and what grows there. Add a kind there to add a world. `rng.js` has the seeded random numbers and noise.
- `worker.js`: runs the generator off the page's main thread. `land.js` decides which tiles are needed and draws them; tiles split in four as you get closer and melt into each other.
- `shaders.js`: light, shadows, air, clouds, seas, sky and post-processing. The camera always sits at 0,0,0 and the universe moves, so nothing jitters at large distances.
- `space.js`: sky, stars, giant, asteroids, meteors, comet. `shapes.js`: plants and rocks.
- `ship.js`: the ship as separate parts on fixed joints (`PARTS`, `STARTER`), ready for the ship builder.
- `gather.js`: what each plant and rock gives, and how much fits in the pack. `base.js`: the building pieces (`PIECES`, `SETS`), where they may go, how they look and what they stop.
- `hero.js`: looks and blaster parts. `walk.js`: the explorer. `fight.js`: machines, pirates and shots. `life.js`: animals.
- `people.js`: the people, their stories and what they say. `wonders.js`: the giant landmarks. `beasts.js`: giant animals in space and on land. `storm.js`, `warship.js`, `hulk.js`: space storms, the pirate warship and the dead ships.
- `share.js`: codes for stars and bases. `quality.js`: keeps the picture smooth. `guide.js`: the first steps. `flora.js`: plants of the newer worlds and the sea floor.
- Stars visited before the newer kinds of world existed keep their old worlds (`save.old`), so never change what an existing kind or star turns into.
- `stars.js`, `starmap.js`: where the stars are and the map. `quests.js`: jobs and the story. `sites.js`: stones, wrecks and cave mouths.
- `craft.js`: base machines and workbench recipes. `weather.js`: storms. `cave.js`: caves. `rover.js`, `pet.js`: as they say.
- `flight.js`: how the ship moves and lands. `input.js`: controller, keyboard and touch. `audio.js`: engine, wind and music.
- `main.js`: frame loop, camera, screen text and menus. It lowers the resolution when the frame rate drops.

Changing `makeSystem`, `KINDS` or the noise changes every existing world, so saved positions may no longer fit.
