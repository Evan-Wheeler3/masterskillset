---
name: make-video
description: Make, render, finish or check a film, Short or animation in this repository. Use for page-drawn motion graphics and for finishing Blender renders or footage for upload.
metadata:
  group: Start and finish
  proof: scripts/selftest.sh
---

# Make a video

1. `node scripts/new_project.mjs <id> "<Name>" "<one sentence>" --template video` gives `videos/<id>/`. Set `format` in `project.json` to `short` or `long`, and add a line to the main `README.md`.
2. Write down the beats first: what is seen and heard at each second. A Short needs its subject on screen in the first second.
3. Edit `index.html`. `frame(t)` draws any moment from `t` alone: no clocks, `Math.random` or CSS animations. Mark all words with `data-text`.
4. Look before rendering: `node scripts/video.mjs still <id> 0.5 3 8`, then open the pictures.
5. `render <id> --draft` for timing, then `render <id>`. It evens the loudness, encodes for upload and runs the gate. The film is in `videos/<id>/out/`, which stays out of Git.

three.js works here too: import it from `/web/kit/three-0.180.0/three.module.min.js`, use `preserveDrawingBuffer: true`, and render inside `frame(t)`.
For loading, set `film.ready` to a promise.

Filming a real game for a reel: before the page loads, replace `performance.now` and `requestAnimationFrame` with a queue that you step by 1/30 s, screenshot after each step, and pipe to ffmpeg.
It stays smooth however slow the machine is (about 1 frame a second at 1080×1920). Skip the draw calls while winding forward.

Films from Blender or a camera: `node scripts/video.mjs finish in.mp4 out.mp4`, then `check out.mp4`.

Sound: `place()` from the music skill inside `film.sound`. Shots and camera: the cutscene skill. Blender: the render-blender skill.
