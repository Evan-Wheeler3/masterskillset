#!/usr/bin/env python3
"""Last step: put the sky, the libraries and the lettering next to the room, and list every file the page must load.

  python3 scripts/download_assets.py --res 2k --id meadow_2
  python3 web/on-the-fly/pack.py            # needs numpy, Pillow, bpy and npm
"""
import io, json, subprocess, tarfile, tempfile
from pathlib import Path
import bpy
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT, LIB = HERE / "build", HERE / "build/lib"
LIB.mkdir(parents=True, exist_ok=True)
NPM = {"three@0.180.0": {"build/three.module.min.js": "three.module.min.js", "build/three.core.min.js": "three.core.min.js", "examples/jsm/loaders/GLTFLoader.js": "addons/loaders/GLTFLoader.js", "examples/jsm/utils/BufferGeometryUtils.js": "addons/utils/BufferGeometryUtils.js", "LICENSE": "three.LICENSE"},
       "three-mesh-bvh@0.9.1": {"build/index.module.js": "three-mesh-bvh.js", "LICENSE": "three-mesh-bvh.LICENSE"},
       "@fontsource/shrikhand@5.2.6": {"files/shrikhand-latin-400-normal.woff2": "title.woff2", "LICENSE": "title.LICENSE"},
       "@fontsource-variable/figtree@5.2.8": {"files/figtree-latin-wght-normal.woff2": "text.woff2", "LICENSE": "text.LICENSE"}}
for pkg, files in NPM.items():
    if all((LIB / f).exists() for f in files.values()): continue
    with tempfile.TemporaryDirectory() as tmp:
        name = json.loads(subprocess.run(["npm", "pack", pkg, "--json"], cwd=tmp, capture_output=True, check=True, text=True).stdout)
        name = (name[0] if isinstance(name, list) else next(iter(name.values())))["filename"]
        with tarfile.open(next(Path(tmp).glob("*.tgz"))) as t:
            for src, dst in files.items():
                (LIB / dst).parent.mkdir(parents=True, exist_ok=True); (LIB / dst).write_bytes(t.extractfile("package/" + src).read())
    print("library", pkg)

im = bpy.data.images.load(str(next((HERE.parent.parent / "assets/downloads/hdri/meadow_2/2k").glob("*.exr"))))
px = np.empty(im.size[0] * im.size[1] * im.channels, np.float32); im.pixels.foreach_get(px); px = px.reshape(im.size[1], im.size[0], im.channels)[::-1, :, :3]
v = px * (.42 / np.median(px.max(-1))); v = v / (1 + np.maximum(v - .55, 0) * .7); v = np.clip(v, 0, 1); v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
Image.fromarray((v * 255 + .5).astype(np.uint8)).save(OUT / "sky.webp", quality=84, method=6)

room, gran, snd = (json.loads((OUT / f).read_text()) for f in ("scene.json", "grandpa.json", "sounds.json"))
files = [*room["files"], "sky.webp", "grandpa.bin", *(p["map"] for p in gran["parts"]), *(n + ".mp3" for n in snd["names"])]
sizes, blobs = [], []
for f in files: blobs.append((OUT / f).read_bytes()); sizes.append([f, len(blobs[-1])])
(OUT / "game.bin").write_bytes(b"".join(blobs))  # one download: the page cuts it up again with these sizes
total = sum(n for _, n in sizes)
(OUT / "game.json").write_text(json.dumps(dict(room=room, grandpa=gran, sounds=snd, files=sizes, bytes=total)))
print("done", len(files), "files", round(total / 1e6, 1), "MB")
