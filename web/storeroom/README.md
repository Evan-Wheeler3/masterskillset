# Castle storeroom

Live at https://evan-wheeler3.github.io/masterskillset/storeroom/.

[web/storeroom/](.) turns the storeroom into a closed room you can walk around on a phone. `build.py` simplifies the
models, calculates the lighting in Cycles and saves it into textures; `index.html` displays it with three.js.

```
pip install bpy pillow pyoidn        # plus Node.js, used to compact the mesh
python3 scripts/download_assets.py --res 2k $(python3 web/storeroom/build.py --assets)
python3 web/storeroom/build.py       # --draft for a quick preview
python3 -m http.server -d web        # then open http://localhost:8000/storeroom/
```

The built files go to `web/storeroom/build/`, which Git ignores.
