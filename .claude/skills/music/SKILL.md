---
name: music
description: Compose music from code for games and films, with six moods, layers that follow the action and an exact length for video. Use when a project needs a theme, background music, tension, a victory tune or a film score.
metadata:
  group: Sound
  proof: node web/kit/browser-test.mjs
---

# Music

```js
import { compose, play, place } from '../kit/v1/music.js';
const song = compose({ mood: 'calm', seed: 3 });               // calm happy heroic tense spooky night
const tune = play(sound.ctx, sound.out, song);                 // a game: loops. Only after the first touch, when sound.ctx exists
tune.part('drums', false); tune.level(.4); tune.stop(2);
place(ctx, ctx.destination, song, seconds);                    // a film: inside film.sound(ctx, seconds). Fades out at the end
```

- A song is plain data: `parts.lead` is a list of `[step, length, pitches]`, where a step is a sixteenth and 60 is middle C. Change notes, `bpm`, `voices`
  and `mix` directly. A seed always gives the same song; store the mood and the seed.
- Follow the action with layers, not with new songs: start with `pad`, bring in `bass`, `arp`, `lead` and `drums` as things grow. `web/workshop` does this.
- One idea, repeated and changed. Leave gaps: silence before a big moment makes it bigger.
- Under speech, turn `lead` off and the level to about .4.
- For a film, choose `bpm` so that cuts fall on beats: a beat is 60 / bpm seconds, a bar is four.
- You cannot hear it. Offer the user two or three seeds to choose from.
- A recorded piece: `node scripts/sound.mjs pack theme.wav web/my-game --as music --name theme --by "..." --license CC0 --source "..."`. Three minutes at most.
