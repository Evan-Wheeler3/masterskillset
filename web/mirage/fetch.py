#!/usr/bin/env python3
"""Download everything the build scripts need into web/mirage/downloads/ (ignored by Git).

  python3 web/mirage/fetch.py

Models, ground textures and skies are CC0 from Poly Haven; animations are CC0 by Quaternius (OpenGameArt);
body data is MakeHuman's (CC0), taken from the `anny` package; sounds are CC0 from Freesound (needs an API token there).
"""
import json, os, subprocess, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

D = Path(__file__).resolve().parent / "downloads"
MODELS = """bolt_action_rifle_7_62 service_pistol wild_rooibos_bush searsia_lucida namaqualand_boulder_02 namaqualand_boulder_03
namaqualand_boulder_04 namaqualand_boulder_05 namaqualand_boulder_06 namaqualand_boulders_01 namaqualand_cliff_02 namaqualand_rocks_01 namaqualand_stones_01
modular_fort_01 old_military_crate wooden_military_crate covered_car modular_electricity_poles vintage_radio_transceiver dead_quiver_branch_01
quiver_tree_02 dead_quiver_trunk Barrel_01 metal_jerrycan_green old_military_compressor grass_medium_01 old_tyre""".split()
GROUND = "gravelly_sand sandy_gravel_02 dry_ground_rocks mud_cracked_dry_03 rock_face_03 hessian_230 hessian_380 terlenka brown_leather".split()
SKIES = "rustig_koppie_puresky wasteland_clouds_puresky qwantani_sunrise_puresky".split()
SOUNDS = {"shots": 184360, "shotfar": 431826, "silenced": 182815, "bolt": 267895, "impact": 319229, "impact2": 319222, "ricochet": 30932,
          "wind": 104320, "steps": 352870, "crawl": 478381, "heart": 32857, "inhale": 169931, "bush": 117884, "engine": 529215, "siren": 239498, "burst": 520935, "radio": 169279, "grasswind": 146436}
UA = {"User-Agent": "asset-downloader/1.0"}


def get(url, dest, size=None):
    if dest.exists() and (size is None or dest.stat().st_size == size): return
    dest.parent.mkdir(parents=True, exist_ok=True)
    for t in range(4):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()
            if size and len(data) != size: raise OSError("short file")
            dest.write_bytes(data); return
        except OSError as e:
            if t == 3: raise RuntimeError(f"{url}: {e}")


def api(u): return json.load(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60))


def model(a):
    f = api(f"https://api.polyhaven.com/files/{a}")
    for k in ("Alpha", "dry_diff"):  # plants keep their cut-outs in a separate picture that the glTF leaves out
        if k in f: g = f[k]["2k"]["png" if "png" in f[k]["2k"] else "jpg"]; get(g["url"], D / "models" / a / "textures" / f"{a}_{k.lower()}_2k{Path(g['url']).suffix}", g["size"])
    for g in api(f"https://api.polyhaven.com/files/{a}")["gltf"]["2k"].values():
        get(g["url"], D / "models" / a / f"{a}.gltf", g["size"])
        for rel, f in g["include"].items(): get(f["url"], D / "models" / a / rel, f["size"])


def ground(a):
    f = api(f"https://api.polyhaven.com/files/{a}")
    for k in ("Diffuse", "nor_gl", "Rough", "Displacement", "AO", "Mask", "opacity"):
        if k in f: g = f[k]["2k"]["jpg" if "jpg" in f[k]["2k"] else "png"]; get(g["url"], D / "ground" / a / f"{k}{Path(g['url']).suffix}", g["size"])


def sky(a): g = api(f"https://api.polyhaven.com/files/{a}")["hdri"]["4k"]["hdr"]; get(g["url"], D / "sky" / f"{a}.hdr", g["size"])


def sound(kv):
    name, i = kv; q = f"?token={os.environ['FREESOUND_TOKEN']}" if "FREESOUND_TOKEN" in os.environ else ""
    r = api(f"https://freesound.org/apiv2/sounds/{i}/{q}")
    assert "publicdomain/zero" in r["license"], (name, r["license"])
    get(r["previews"]["preview-hq-mp3"], D / "sound" / f"{name}.mp3")


def moves(z):
    f = D / f"universal_animation_library{z}standard.zip"; get(f"https://opengameart.org/sites/default/files/{f.name}", f)
    zipfile.ZipFile(f).extractall(D / f"moves{z}")


def body(_):
    if (D / "anny").exists(): return
    subprocess.run(["pip", "download", "anny==0.6.2", "--no-deps", "-q", "-d", str(D)], check=True)
    zipfile.ZipFile(next(D.glob("anny*.whl"))).extractall(D / "anny")


if __name__ == "__main__":
    with ThreadPoolExecutor(12) as ex:
        jobs = [ex.submit(fn, a) for fn, xs in ((model, MODELS), (ground, GROUND), (sky, SKIES), (sound, SOUNDS.items()), (moves, ("", "_2")), (body, (0,))) for a in xs]
        for j in jobs:
            try: j.result()
            except Exception as e: print("FAILED", repr(e))
