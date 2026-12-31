# Mayfly

Not on the games site. Its menu entry, for `web/index.html`:

```html
<a href="mayfly/"><img src="covers/mayfly.jpg" alt=""><div><h3>Mayfly</h3><p>Wander a quiet valley, tie your own flies, and fill a log of ever rarer fish.</p></div></a>
```

`web/mayfly/` is a cozy free-roam fly fishing game. One open valley holds a creek, falls, a lake, a river, a marsh, a mountain tarn, a gorge and the sea. Tie flies from hooks, bodies, wings, heads and colours, cast, let the fly drift, and play what takes it. There are 26 fish in the log, and rarer ones appear as the valley's care rises (release fish, clear old nets, build bird houses). Set willow traps, gather materials, cook meals that help for a while, sell at the market stall, buy better gear, and build a camp with 24 pieces from a fence to a lodge, including docks and a canoe. Day, night and rain change which fish feed. Progress is saved in the browser.

Run it from any static server; there is no build step:

    python3 -m http.server -d web        # then open http://localhost:8000/mayfly/

`tools/build_assets.py` and `tools/build_audio.sh` recreate the packed models and sounds. `tools/hero.mjs` trims the angler (KayKit Rogue) to the animations the game uses; edit its input path first. Sources and licences are in `assets/credits.json` and `assets/audio/credits.json`, and in the game under Settings. The models by Poly by Google and a few others are CC-BY; the rest is CC0.
