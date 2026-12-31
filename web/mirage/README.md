# Mirage

Not on the games site. Its menu entry, for `web/index.html`:

```html
<a href="mirage/"><img src="covers/mirage.jpg" alt=""><div><h3>Mirage</h3><p>Tie a ghillie suit, build a rifle, and lie very still in a desert full of people looking for you.</p></div></a>
```

`web/mirage/` is a third-person desert sniper game for phone and desktop browsers. Take a contract, get to the marked viewpoint unseen, work out who is who through the scope, shoot, and leave. There are ten missions: a practice range that teaches the controls, then a checkpoint, a relay post, an officer to identify, an escort, a duel, two commanders who flee, a hill to hold, a 450 m shot in a side wind, and an open hunt. Each has three stars, and finishing one opens the next.

- On a phone, the left thumb walks and the right thumb looks. Tap a person or the scope button to aim, drag anywhere to move the sight, hold Fire to steady your breath and let go to shoot. Pinch or use the slider to zoom.
- On a computer: WASD, mouse, F or right click for the scope, Shift to steady or run, C to crouch, Z to lie down, X to stand.
- Settings has three difficulty levels, and the shot help and aim help can be turned off.

- Suit: four parts of the body, each tied with one of six fibres. How hidden you are depends on how well the fibres match the ground you are lying on, your stance and your movement.
- Rifle: scope, lens cover, barrel, muzzle, support, stock, magazine, ammunition and wrap. Parts change accuracy, bullet speed, noise, sun glint and weight.
- Bullets drop, drift in the wind and take time to arrive, and guards hear the shot only when the sound reaches them. Money, parts and suit are saved in the browser.

The game is plain JavaScript with three.js in `lib/`. The Python scripts and `sounds.sh` download the source files to `downloads/` and prepare `build/` (about 32 MB); neither folder is in Git. Run `index.py` last: it writes the file list the loader reads. All models, textures and sounds are CC0 (Poly Haven, Quaternius, MakeHuman, Freesound).

    python3 web/mirage/index.py
    python3 -m http.server -d web/mirage
