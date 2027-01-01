# Sketch to shot

Live at https://evan-wheeler3.github.io/masterskillset/sketch-to-shot/ (the site calls this folder `sketch-to-shot`).

`web/storyboard/` is a storyboard and previs tool. Draw on a white canvas, label each color or single drawing ("tired cop
running left"), and it builds a 3D shot with the same framing from about 2,500 models. Then direct it: shot sizes, angles,
lenses, camera moves, focus, blocking in plan view, light, and a pen-and-ink look. Frames hang on a corkboard, grouped by the
scenes of an attached script. Play the film, or export MP4, a PDF board and a shot list. No AI and no server: labels are
looked up in a dictionary and the camera comes from geometry.

- `catalog.js`: every label it understands and the model it stands for. Add words here.
- `view.js`: perspective. One camera, room corner, doorway and turn for each object that explain the drawn outlines together.
- `sense.js`: reads the picture as a whole first. Joins the two sides of one outline, gives parts (eyes, wheels, roof, whiskers) to the thing they belong to, and works out the framing of a close-up from where the features sit.
- `infer.js`: weighs every drawing as an uncertain clue and picks the camera, distances and indoor or outdoor setting that best explain them all together. `node bench.mjs` scores it on 400 random rough sketches with known answers (about 30 s). Run it before and after changing `solve.js`, `view.js`, `infer.js` or `catalog.js`.
- `solve.js`: camera height, tilt, distance and scale from the drawing. `pose.js`: a stick figure's pose. `node test.mjs` checks them.
- `scene.js`: the 3D stage (its `compose` nudges the camera until the finished shot is framed like the drawing), camera, moves and looks. `world.js`: sky, ground, water, weather, rooms. `rig.js`: posing people. `models.js`: props made in code. `human.js`: the lifelike person in close-ups.
- `human.py`: packs the CC0 MakeHuman body into `build/human.json`. The download command is at its top.
- `app.js`: startup. `board.js`: corkboard. `editor.js`: drawing and directing. `out.js`: playback, exports, dialogs. `core.js`: shared state. `store.js`: saving.
- `build.mjs`: prepares `build/` (about 185 MB, not in Git). Install commands are at its top, and this fetches the skies and grounds:

    python3 scripts/download_assets.py --res 2k --id kloofendal_48d_partly_cloudy_puresky --id belfast_sunset_puresky --id overcast_soil_puresky --id dikhololo_night --id qwantani_dusk_2_puresky
    python3 scripts/download_assets.py --res 1k --id aerial_grass_rock --id forrest_ground_01 --id gravelly_sand --id snow_02 --id brown_mud_dry --id asphalt_02 --id concrete_floor_worn_001 --id wood_floor_worn

Models: Polyfork (CC BY 4.0, credited in the app), Quaternius and Kenney (CC0). People in close-ups: MakeHuman (CC0). Skies and grounds: Poly Haven (CC0).
