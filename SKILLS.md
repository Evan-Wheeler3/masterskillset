# Skills

What Claude knows how to do in this repository. Each skill has working code behind it and a proof that shows the code still works. Claude picks the right one from
its description; you can also ask for one by name, such as `/music`.

    node scripts/skills.mjs check --prove        # the gate for skills. GitHub runs it on every change
    node scripts/skills.mjs new ...              # add one: see the grow-skills skill

[The Lamplighter](web/workshop) uses most of them in one short scene.

<!-- skills -->

### Start and finish

| Skill | What it does | Proof |
|---|---|---|
| [make-video](.claude/skills/make-video/SKILL.md) | Make, render, finish or check a film, Short or animation in this repository. | `scripts/selftest.sh` |
| [new-game](.claude/skills/new-game/SKILL.md) | Start or build a browser game or 3D web page in this repository, from the template to a passing gate. | `scripts/selftest.sh` |
| [ship](.claude/skills/ship/SKILL.md) | Check, commit and publish a project from this repository, or work out why the gate failed. | `scripts/selftest.sh` |

### Story

| Skill | What it does | Proof |
|---|---|---|
| [design-levels](.claude/skills/design-levels/SKILL.md) | Design levels, difficulty, goals and rewards for games, and prove with a robot player that they can be won. | `node web/workshop/test.mjs` |
| [write-story](.claude/skills/write-story/SKILL.md) | Write and check stories, dialogue, choices, narration and scripts for games and films. | `node web/kit/test.mjs` |

### Picture

| Skill | What it does | Proof |
|---|---|---|
| [add-model](.claude/skills/add-model/SKILL.md) | Find, download, pack or check 3D models for a web project in this repository. | `scripts/selftest.sh` |
| [lighting-and-look](.claude/skills/lighting-and-look/SKILL.md) | Give a three.js scene a strong look with light, colour, materials, fog and composition at phone speed. | `node scripts/check.mjs workshop --static` |
| [particles](.claude/skills/particles/SKILL.md) | Add sparks, fire, smoke, dust, magic, confetti, snow and other particle effects in one draw call. | `node web/kit/browser-test.mjs` |
| [render-blender](.claude/skills/render-blender/SKILL.md) | Render stills and films in Blender Cycles quickly on a machine without a graphics card, with tested settings, drafts and renders that resume. | `python3 scripts/blender/fast.py` |

### Movement

| Skill | What it does | Proof |
|---|---|---|
| [animate](.claude/skills/animate/SKILL.md) | Animate people, animals, objects and screens in games and films, with ready-made CC0 character moves and shared easing, springs and blending. | `node web/kit/browser-test.mjs` |
| [cutscene](.claude/skills/cutscene/SKILL.md) | Plan and build cutscenes, camera shots and spoken scenes for games and films. | `node web/kit/test.mjs` |
| [game-feel](.claude/skills/game-feel/SKILL.md) | Make actions in a game feel good with fast response, weight, impact, shake, sound and vibration. | `node web/kit/test.mjs` |

### Sound

| Skill | What it does | Proof |
|---|---|---|
| [music](.claude/skills/music/SKILL.md) | Compose music from code for games and films, with six moods, layers that follow the action and an exact length for video. | `node web/kit/browser-test.mjs` |
| [sound-effects](.claude/skills/sound-effects/SKILL.md) | Make sound effects from code, or find, license, trim and level recorded ones from Freesound. | `node web/kit/test.mjs` |

### Quality

| Skill | What it does | Proof |
|---|---|---|
| [grow-skills](.claude/skills/grow-skills/SKILL.md) | Add, improve or review a skill in this repository, so that each stays short, true and proven. | `node scripts/skills.mjs check` |
| [optimize](.claude/skills/optimize/SKILL.md) | Find out why a game is slow, heavy or crashes a phone, and fix the biggest cause first. | `node web/kit/browser-test.mjs` |

<!-- /skills -->

Skills for Unreal Engine that were looked at but not installed: [docs/UNREAL_SKILLS.md](docs/UNREAL_SKILLS.md).
