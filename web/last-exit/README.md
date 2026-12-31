# Last Exit 1999

Not on the games site.

`web/last-exit/` is a story-driven anime racing game made for an old 4:3 TV fed by a computer, played with a PS5 controller or a keyboard. Fourteen chapters of drawn cutscenes and driving missions, two boss fights, and two boards where you build the road you then drive. Between chapters, free nights at the garage offer 13 side episodes about four people in the city, paid delivery orders, car upgrades, paint, and an endless run. There is also a free road builder. All art, music and sound are made in code; there are no asset files apart from two fonts.

Open `web/last-exit/index.html` in Chrome or Edge, or pack it into one file that works offline:

    python3 web/last-exit/build.py "Last Exit 1999.html"

- `story.js`: the script, missions and boards. `nights.js`: four more chapters, side stories, orders, upgrades and prices. `stage.js` plays the scenes, `cast.js` draws the characters.
- `drive.js`, `draft.js`: driving and road building. `world.js`, `render.js`: the city and the WebGL 2 renderer.
- `core.js`: saves, settings and controller input. `audio.js`: music and sound. `main.js`: menus and TV setup.
- `fonts.css`: Saira and Dela Gothic One (SIL Open Font License 1.1), cut down to the characters used. After adding Japanese text, rebuild it with `build.py --fonts`.

The first screen fits the picture to the TV. If the picture looks squashed, set Picture shape to Fill screen.
