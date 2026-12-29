# Crockett Disc Golf

A full disc golf game on the 18 holes of Crockett Park: a bag of discs, putting, a scorecard, computer players, and rounds with friends by invite code. It began as a copy of `web/ctp` (Daily CTP) and shares nothing with it at run time.

## Files

| File | What it does |
| --- | --- |
| `flight.js` | The discs and how they fly. The page and the server both run it, so a throw always lands in the same place |
| `round.js` | The rules: turns, tee honors, penalties, drops, scores |
| `table.js` | Connects the page to a round, on this phone or on the server |
| `bots.js` | Computer players |
| `game.js`, `index.html`, `card.js` | The page: controls, cameras, screens, scorecard, stats |
| `people.js`, `people.py` | The golfers. `people.py` makes `look/people.bin` |
| `scenes.js`, `titles.js`, `cuts.js`, `up1-5.js`, `down1-5.js`, `kit.js`, `stage.js`, `moves.js` | Zebra Mode: which cutscenes there are, their titles, the scenes (good scores in `up`, bad in `down`), the props and characters they share, the stage they play on, and the emotes | `toon.js` draws the ink outlines and cartoon faces the Zebra Mode scenes use.
| `site/worker.js` | The server. Each round is one Durable Object, found by its code |
| `courses/` | The holes, made by the tools in `web/ctp` |

## Zebra Mode

The same holes and scoring, with sprinting, jumping, emotes and a cutscene for every hole that is not a par. Nothing in it changes a throw, a lie or a score, and its stats are kept apart.

There are two pools, good and bad. The server picks the scene, so everyone sees the same one. To add a scene, write it in one of the `up` or `down` files, add its name to a pool in `scenes.js` and its title to `titles.js`.

Only the player who threw can fast forward, in every mode, and it speeds up for everyone. The host can for computer players and for someone who has left.

## Rules used

- Every hole is par 3. Set real pars in `PARS` in `round.js`.
- Pavement, water, buildings and off the map are out of bounds: one stroke, and a drop one meter in from where the disc went out.
- The best score on the last hole tees off first, and a tie keeps the old order. After the tee, the farthest from the pin throws.
- Ten strokes is the most on one hole. A player who loses the connection can be skipped, and comes back with the same phone.

## Run it

    cd site
    npm install
    npm run dev        # builds, then serves on http://localhost:8787

## Tests

    node test.mjs             # rules and flight
    node test.mjs rounds 1 9  # computer players on holes 1 to 9
    cd site && npm test       # three players on a running server

## Put it online

`site/wrangler.jsonc` uses its own name, `crockett-disc-golf`, so it never touches Daily CTP. Build with `npm run build`, then `npx wrangler deploy`.
