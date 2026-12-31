# Hako Drift

Not on the games site. Its menu entry, for `web/index.html`:

```html
<a href="hako-drift/"><img src="covers/hako-drift.jpg" alt=""><div><h3>Hako Drift</h3><p>Slide a boxy old coupe through rain and neon. Touch, keyboard or controller.</p></div></a>
```

`web/hako-drift/` is an arcade drifting game made for an old 4:3 CRT TV and a PS5 controller; a keyboard works too, and phones get touch controls. Three courses (neon streets, bay expressway, mountain pass), three cars, and three modes: drift score, race and night drive. Records and settings are saved in the browser.

Everything is drawn and synthesised by the page, music included; it only downloads three.js. TV setup in the menu fixes a squashed picture and cut-off edges.

    python3 -m http.server -d web        # then open http://localhost:8000/hako-drift/
    node web/hako-drift/test.mjs         # checks the courses and has a robot drive every car

- `track.js`: course shapes. `drive.js`: driving, drifting, scoring and rivals. Neither draws anything, so they can be tested alone.
- `world.js`: streets, signs, bay and mountain. `car.js`: the cars. `render.js`: wet road, rain, spray and bloom.
- `hud.js`: menus and dials. `audio.js`: engine, tyres and the three songs. `input.js`: controller, rumble and keyboard. `touch.js`: phone controls. `main.js`: modes, camera and game loop.
- `pack.py`: packs the game into one file that runs offline by double-clicking it. Its opening lines list what it needs. Run it with `fonts` after adding new Japanese letters.
