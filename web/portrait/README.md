# Portrait lessons (in progress)

Teaches a beginner to draw a pencil portrait from their own photo. Awaiting approval of the static mockups; not a working app yet.

| File | What it does |
|---|---|
| `geometry.js` | Image and polygon helpers, including the straight-edge simplifier |
| `analyse.js` | Photo to face landmarks, masks, tones, shapes, patches and the 3D ball-and-jaw head |
| `lessons.js` | Turns the shapes into ordered one-action steps, paints them, and compares a drawing with the photo |
| `pencil.js` | Pencil lines, hatching and graphite rendering |
| `mock.html`, `mock.js`, `mock.css` | Static review screens |

Everything runs in the browser. `mock.html` needs these in `vendor/` (ignored by Git):
`vision_bundle.mjs` and `wasm/` from the npm package `@mediapipe/tasks-vision`, plus `models/face_landmarker.task` and
`models/seg.tflite` (selfie_multiclass_256x256) from Google's MediaPipe model store.
Open `mock.html?photo=<url>&screen=block-12` through a local web server.

Font: Atkinson Hyperlegible Next, licence in `fonts/LICENSE`.
