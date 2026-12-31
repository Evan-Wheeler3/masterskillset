---
name: render-blender
description: Render stills and films in Blender Cycles quickly on a machine without a graphics card, with tested settings, drafts and renders that resume. Use when a Blender scene must be rendered, is too slow or noisy, or a film needs path-traced quality.
metadata:
  group: Picture
  proof: python3 scripts/blender/fast.py
---

# Render with Blender

    pip install bpy            # about 400 MB. Its version decides which Python it needs
    python3 scripts/blender/fast.py

Use `setup` and `frames` from `scripts/blender/fast.py`. Do not write render settings again.

1. **Is Blender needed?** A page-drawn film (make-video skill) renders in about real time; Blender takes seconds to minutes for each frame. Use it for
   glass, water, soft light and close-ups of scans.
2. **Frame it.** `draft=True` renders at half size with a third of the samples. Render three frames: start, middle, end. Look at them.
3. **Time it.** Seconds per frame x frames / machines at once. Tell the user before a render of over ten minutes.
4. **Render.** `frames(update, range(a, b), out)` skips finished frames, so a stopped render continues. Give each process its own range and `threads`;
   `film/render.py` ran one process per core.
5. **Finish.** `node scripts/video.mjs finish in.mp4 out.mp4`.

- Noise: denoising plus few samples beats many samples. Raise `samples` only if fine texture smears.
- What costs time: glass (`glass=True` only when seen), hair, volumes, many see-through leaves. Fog is cheaper added afterwards from depth: `video/finish.py`.
- Many copies: instances of one mesh, never copies. Models far away: fewer triangles.
- Films in which `update(frame)` depends on the frame alone can be split over many machines. `video/creek.py` was rendered on 20.
- Examples: `film/render.py` (a whole short film), `demo/moon_city/scene.py` (a still), `demo/render_demo.py` (one still over several machines).
