---
name: write-story
description: Write and check stories, dialogue, choices, narration and scripts for games and films. Use when a project needs characters, conversations, quests, a voice-over, on-screen text or a plot.
metadata:
  group: Story
  proof: node web/kit/test.mjs
---

# Write a story

Put the words in `web/<id>/words.story.txt`, not in the code. The format is at the top of `web/kit/v1/story.js`, and an example is
`web/workshop/words.story.txt`. The gate proofreads every `.story.txt`: broken links, dead ends, lines too long for a phone.

```js
import { story, proof } from '../kit/v1/story.js';
const s = story(text, { coins: 0 }); s.next();      // { who, text, mood }, { choices } or null
```

## Before writing

Answer in a line each: who wants what, what is in the way, what it costs, what is different at the end. If the last is "nothing", there is no story yet.

## Lines

- Start late, leave early. Cut greetings.
- People talk around what they want. If a line says exactly what someone feels, try an action.
- Each person has their own way of talking: length, one habit, one thing they never say. Cover the names; you should still know who speaks.
- One thought per line, under 110 characters. Concrete words: "the lamps have been dark all winter", not "times were hard".
- Read it as speech. Avoid stock phrases, speeches that explain the plot, and jokes in every line.

## Choices

- Each choice shows a different character or has a different price. "Yes" and "Yes, but politely" is not a choice.
- Later scenes must remember it (`~ helped = yes`), even in one line. Two to four options, a few words each.

## Films

A Short has one idea: the hook in the first second, a turn, the pay-off. Speech is about 2.5 words a second, so 30 seconds is at most 75 words. Say what the
picture does not show. Check every fact and keep the sources in the project's README.
