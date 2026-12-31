# Tools we looked at

What was tried, what it measured, and what was decided. Read this before proposing another tool. Measured on the cloud machine, not a phone.

## In use

| Tool | Licence | Why |
|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) 0.180 | MIT | Every game already used it. One shared copy, 180 kB compressed, is downloaded once for all games |
| [glTF Transform](https://github.com/donmccurdy/glTF-Transform) 4.5 | MIT | Reads, cleans and packs models |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) 1.3 | MIT | Cuts triangles and packs geometry. A scanned boulder went from 66,122 triangles to 2,000 |
| [ktx2-encoder](https://github.com/gz65555/ktx2-encoder) 0.6 | MIT | Textures that stay compressed in graphics memory |
| [Playwright](https://github.com/microsoft/playwright) | Apache-2.0 | Opens games on a phone-sized screen, and draws films |
| ffmpeg | LGPL/GPL | Encodes and measures films |

## Decisions

**Geometry: Meshopt, not Draco.** Draco files are smaller, but take four to five times as long to unpack, and need a larger decoder.

| Model | Plain | Meshopt | Draco |
|---|---|---|---|
| Lantern, 33,902 triangles | 866 kB | 332 kB, 2.5 ms | 110 kB, 12.5 ms |
| Boulder, 66,122 triangles | 2,939 kB | 1,021 kB, 9.8 ms | 438 kB, 42.0 ms |

**Textures: KTX2 (ETC1S), not WebP.** The download is the same or larger, but WebP unpacks to full size in graphics memory: three 1024 px
textures take 16.8 MB, against about 4 MB with KTX2. Memory is what makes phones close a page. UASTC looks better, at six times the download.

| Model | WebP | KTX2 ETC1S | KTX2 UASTC |
|---|---|---|---|
| Lantern | 297 kB | 548 kB | 3,512 kB |
| Boulder | 657 kB | 668 kB | 4,012 kB |

**Films: our own `scripts/video.mjs`, not a framework.** It is one file on tools we already have, and drew a 10-second Short in 9 seconds.
[Remotion](https://github.com/remotion-dev/remotion) has its own licence with paid terms for larger companies.
[Motion Canvas](https://github.com/motion-canvas/motion-canvas) (MIT) had no release after February 2025 when checked.
[HyperFrames](https://www.npmjs.com/package/hyperframes) (Apache-2.0) works the same way as ours, so it is the one to try if ours falls short. These three were compared on paper only.

**No build step for games.** Minifying with esbuild saved 6 to 27 kB per game after compression. Not worth a build step.

**Movement, cutscenes, particles, sound, music, story: our own small kit files, not libraries.** Together they are about 33 kB of plain code.
Libraries were compared by licence and unpacked size; their quality was not measured.

| Craft | Looked at | Why not |
|---|---|---|
| Sound effects | [zzfx](https://github.com/KilledByAPixel/ZzFX) 1.4 (MIT, 30 kB) | Good and tiny, but its sounds are rows of bare numbers. Our recipes can be read and layered |
| Music | [Tone.js](https://github.com/Tonejs/Tone.js) 15.1 (MIT, 5.4 MB) | Far more than a game loop needs |
| Dialogue | [inkjs](https://github.com/y-lohse/inkjs) 2.4 (MIT, 6.9 MB), [bondage](https://github.com/hylyh/bondage.js) 2.2 (MIT) | Use inkjs for a game that is mostly branching story. For the rest, a page of plain text is enough |
| Cutscenes | [Theatre.js](https://github.com/theatre-js/theatre) 0.7 (core Apache-2.0, editor AGPL) | A visual editor that Claude cannot use, with no release since May 2024 |
| Particles | [three.quarks](https://github.com/Alchemist0823/three.quarks) 0.18 (MIT, 1.3 MB) | Use it for effects made in its editor. Ours is one draw call per set |
| Movement | [GSAP](https://gsap.com) 3.15 | Its own licence, not an open one |

**People's movements: the Universal Animation Library 1 and 2** by Quaternius (CC0), about 89 moves. The full file is 6.7 MB; a figure with six moves is 328 kB.

**Blender: `scripts/blender/fast.py`.** On 4 cores a test scene took 1.8 s instead of 9.6 s with 256 samples, and the pictures differed by 0.6 %.

## Use when a game needs it

| Tool | Licence | When |
|---|---|---|
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) 0.10 | MIT | Rays or collisions against detailed models. On 60,000 triangles a ray took 0.007 ms instead of 2.6 ms, after 26 ms of preparation |
| [n8ao](https://github.com/N8python/n8ao) 2.1 | CC0 | Soft contact shadows. Not measured here |
| [postprocessing](https://github.com/pmndrs/postprocessing) 6.39 | Zlib | Several screen effects in one pass. Not measured here |
| [Spark](https://github.com/sparkjsdev/spark) 2.5 | MIT | Gaussian splats, such as house scans. Not measured here |

## Skill packs for Claude

[threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) (MIT) was read, not installed. It assumes TypeScript and Vite, and its skills
overlap with the kit here. Its best habits are in our template: a seeded random generator, a robot that plays the rules, and pictures taken during play.
