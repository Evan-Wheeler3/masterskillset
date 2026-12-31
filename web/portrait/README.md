# Portrait lessons

Live at https://evan-wheeler3.github.io/masterskillset/portrait/.

A phone-first page that turns a photo of a face into a pencil portrait lesson for complete beginners. No build step: open `index.html` from any web server.

- `app.js`, `app.css`: screens, lesson player, grid, zoom, photo overlay, saved progress (IndexedDB)
- `analyse.js`: face points, head angle, background removal, light and sharpness checks, and every shape in the lesson. `applyEdits` takes the points and hairline a person dragged
- `lessons.js`: the ordered steps with their instruction, measurements and tip; painting
- `check.js`: finds the drawn box in a photo of the drawing, straightens it and names the biggest errors
- `geometry.js`, `pencil.js`: masks, straight-edged shapes, graphite marks

Photos are never uploaded. A content security policy in `index.html` also blocks the usage logging that MediaPipe tries to send.

## Files not in git

`vendor/` (33 MB) holds MediaPipe tasks-vision 1.5.0 and its two models:

- `vision_bundle.js` (renamed from `.mjs`, which `scripts/publish_pages.sh` skips), `vision_wasm_internal.js`, `vision_wasm_internal.wasm` and `LICENSE` from the npm package `@mediapipe/tasks-vision`
- `face.bin`: `face_landmarker.task`
- `seg.bin`: `selfie_multiclass_256x256.tflite`

If a file changes, update its size in `FILES` at the top of `app.js`.

`sample.jpg` and `home.jpg` come from Ernest Hemingway's 1923 passport photo (public domain, Wikimedia Commons). The font is Atkinson Hyperlegible Next (`fonts/LICENSE`).
