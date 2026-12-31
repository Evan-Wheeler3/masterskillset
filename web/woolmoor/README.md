# Woolmoor

Not on the games site. Its menu entry, for `web/index.html`:

```html
<a href="woolmoor/"><img src="covers/woolmoor.jpg" alt=""><div><h3>Woolmoor</h3><p>A felt fox, a very sharp needle, and an island whose colour the moths ate.</p></div></a>
```

`web/woolmoor/` is a third-person open world adventure in which everything is fuzzy felt. You are Pip, a fox with a felting needle for a sword. Moths have eaten the colour out of three lands: beat each guardian, turn its spindle and watch the colour flow back, then face the Moth King. You can ride a ram, glide with your cape, and hunt for 24 buttons, 5 lambs and 23 guarded baskets. It plays with keyboard and mouse, a gamepad or touch. Progress is saved in the browser.

There are no models, textures or sound files, so there is nothing to build.

    python3 -m http.server -d web        # then open http://localhost:8000/woolmoor/

- `felt.js`: the fuzz. A fibre texture on the skin, a stack of thin shells above it that keep only the tall fibres, and loose hairs drawn as ribbons. Also the kit that sculpts shapes, puppets with bones, and scattered scenery.
- `models.js`: the characters, creatures and scenery, sculpted with that kit.
- `world.js`: the island's shape and colours, sea, sky, time of day, collisions and where everything stands.
- `foes.js`: enemies and bosses. `story.js`: the quest, the villagers' lines and the shop.
- `main.js`: the hero, camera, input, rendering, screens and saving. `sound.js`: synthesised sound and music.

The pause menu sets how much fuzz is drawn (Light, Full or Ultra); phones start on Light. The picture resolution drops when the frame rate does. Add `#check` to the address to print shader errors.
