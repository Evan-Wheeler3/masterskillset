---
name: lighting-and-look
description: Give a three.js scene a strong look with light, colour, materials, fog and composition at phone speed. Use when a game or film looks flat, dark, grey or generic, or before building a new scene.
metadata:
  group: Picture
  proof: node scripts/check.mjs workshop --static
---

# Lighting and look

Decide first, in one line: time of day, weather, two main colours, and the one thing to look at. Example: "blue winter night, one warm lamp".

- **One idea of light.** One main light with shadows, a `HemisphereLight` for the sky and the ground, and one small accent. Warm against cold does most of
  the work. A player's figure needs its own soft light from the camera side, or it goes dark in front of lit scenery.
- **Colour.** Three or four, with one kept for what matters: the player, goals or danger. Shadows are coloured, never black.
- **Squint.** In a small grey picture, the main subject must still stand out from what is behind it.
- **Depth.** Something near, the subject, something far. Fog in the sky's colour separates them and hides where the world ends.
- **Output.** `ACESFilmicToneMapping`, with `toneMappingExposure` set by eye. Colour pictures drawn on a canvas need `colorSpace = SRGBColorSpace`; forget it and
  glows turn white.
- **Materials.** Mostly rough. One or two shiny things catch the eye. Metal needs surroundings to reflect: `RoomEnvironment` or an HDRI from Poly Haven.

Cheap tricks that look expensive:

- A glow is a soft picture on a plane with additive blending, not a screen effect. A pool of light on the ground is the same thing lying flat.
- Many lamps, one real light: move it to the nearest lamp. `web/workshop/main.js` does this with five lamps.
- Vertex colours: darker near the ground and in corners looks like soft shadow, and is free.
- Light that never changes: bake it. `web/arena` bakes its light in Blender.
- Whole rooms: `web/cold-haul/tools` models them in Python, bakes a log light map, and the page photographs each room for its shine. Tune with a bake at
  512 px and 24 samples (1 minute); the final one takes 20. If light looks like bar codes or lamps glow in the wrong place, the light map places no longer match the
  model: anything that removes points after packing must renumber them too.
- Shadows: cover only what is near the player, 1024 px, and use `normalBias` against stripes.

Look at pictures at phone size on every pass. Compare with a photo or painting of the same mood, and name the largest difference.
