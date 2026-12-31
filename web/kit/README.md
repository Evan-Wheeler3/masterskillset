# Kit

Code shared by every new game. On the site it sits next to the games, so a phone downloads three.js once for all of them.

| File | Gives you |
|---|---|
| `v1/loop.js` | Fixed-step loop that stops in a hidden tab |
| `v1/quality.js` | Lowers and raises picture quality to keep the frame rate |
| `v1/input.js` | Keyboard, controller and touch as one set of controls, with rumble |
| `v1/audio.js` | Sound that starts and pauses properly on iPhones |
| `v1/models.js` | Loads models packed by `scripts/asset.mjs`, and frees them |
| `v1/save.js` | Saved progress that never throws |
| `v1/motion.js` | Easing, springs, smooth following, keyframes, camera shake |
| `v1/character.js` | Plays and blends a figure's moves |
| `v1/cutscene.js` | Camera shots with captions that can be skipped, for games and films |
| `v1/particles.js` | Sparks, fire, smoke, dust and confetti in one draw call |
| `v1/sfx.js` | Sound effects made by code |
| `v1/music.js` | Music made by code: six moods, in layers |
| `v1/voxel.js` | Models and rooms from little cubes, with soft shadows and lamplight painted in |
| `v1/story.js` | Conversations and choices from a text file, and a proofreader for them |
| `v1/base.css` | Full-screen page, safe areas, 48 px buttons, panels |
| `three-0.180.0/` | three.js (MIT) with the add-ons above need |

`node web/kit/test.mjs` and `node web/kit/browser-test.mjs` test it. Live games load these files, so never change what a function in `v1` does: fix bugs there,
and put changed behaviour in `v2`. Each file starts with an example of its use.
