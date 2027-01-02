---
name: design-levels
description: Design levels, difficulty, goals and rewards for games, and prove with a robot player that they can be won. Use when planning a game's structure, building a level or world, or when a game is too easy, too hard or boring.
metadata:
  group: Story
  proof: node web/workshop/test.mjs
---

# Design levels

1. **The loop, in one line**: do this, get that, so that you can do more. If ten seconds of it are not fun, more levels will not help.
2. **One new thing at a time**: show it where it is safe, use it, then combine it with something known, then twist it. Then rest.
3. **Difficulty goes up in waves**, not in a line. After each peak something easier, with a reward.
4. **Show the goal early**: a tower, a light, a sound. Light, movement and lines lead the eye; use them before arrows and text.
5. **The first minute has no reading.** The place itself allows only the right action.

A robot plays it, as in the `test.mjs` of the game template (`templates/game/test.mjs`). The rules have no graphics, so thousands of games take a second.

- A careful robot wins, one that does nothing loses, one that presses at random rarely wins.
- For levels made by code: play 200 seeds. All can be won, and none is over three times as long as the usual one.
- Test the simplest input too. In `web/workshop` the robot steered slightly to one side and passed, while a player walking straight ahead never reached a lamp.
- Also hold the main button where the player starts, and look nowhere else. In `web/delete-florida` that dug a dry hole for 45 s and the sea never came; now it must within 15 s, from five angles.
- Print time, deaths and score for each level, and change numbers from that.

Open worlds: `web/strange-skies/land.js` and `web/strange-skies/planets.js` have ground that splits into finer tiles near the player, built in a worker. Copy
the idea from there, and give the player something to see from every hill.
