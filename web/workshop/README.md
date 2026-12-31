# The Lamplighter

A short scene in which you walk with Oren down a dark street and light its five lamps. It exists to show, and to test, what the shared kit can do.
Not on the games site.

    python3 -m http.server -d web        # then open /workshop/
    node web/workshop/test.mjs           # walks the street without a browser
    node scripts/check.mjs workshop

- `words.story.txt`: everything that is said. `rules.js`: the street, the lamps and walking. `main.js`: picture, camera, sound and music.
- Oren is a figure from the Universal Animation Library with six of its moves (`models/`, see `credits.json`). His clothes are made in `dress` and `wear`.
- Each lamp brings in another layer of the music. All sounds and music are made by code.
- Skills it uses: animate, cutscene, particles, sound-effects, music, write-story, lighting-and-look, game-feel.
