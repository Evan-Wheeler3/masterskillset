# Changeover

Not on the games site. Its menu entry, for `web/index.html`:

```html
<a href="changeover/"><img src="covers/changeover.jpg" alt=""><div><h3>Changeover</h3><p>A slow evening running the projectors at a 1930s movie theater. There is a cat.</p></div></a>
```

`web/changeover/` is a relaxing voxel game: you are the projectionist of the Luna, a small theater in the 1930s. Thread a reel, light the arc lamp, focus the picture, and switch projectors when the dot blinks in the top right corner. Between reels you can rewind, drink tea or pet the cat. One card holds all the controls: a title, one sentence and the next thing to do, with a "Do it for me" for the fiddly parts. Nothing can be lost: a missed changeover shows a "One moment please" slide until you are ready. Takings buy things for the booth and new films. Progress is saved in the browser.

Everything is generated when the page loads, so there is nothing to build.

    python3 -m http.server -d web        # then open http://localhost:8000/changeover/

- `main.js`: the evening, cameras, controls, prices and main loop. `stage()` decides what the card says and offers at every moment.
- `films.js`: the five films, three 72-second reels each, with sets, cast, camera cuts and title cards.
- `projection.js`: the old-print look, title cards, the light beam and bloom.
- `place.js`: the booth, the hall and the street. `sound.js`: synthesised music and sounds.
- `vox.js`: voxel models, people, and a baker that stores how much of each lamp reaches every voxel face, so lamps can dim without real-time shadows.

Add `?fast` to run the reels six times faster.
