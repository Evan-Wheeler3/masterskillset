#!/usr/bin/env python3
"""Download everything On the Fly is built from (about 400 MB, not in Git). Python 3.9+, no dependencies, no account.

  python3 web/on-the-fly/fetch.py

Furniture, food and surfaces come from Poly Haven (CC0) and go to assets/downloads/, next to the catalogue's own files.
Grandpa is "Animated Old Man Character" by Théo Lerbeil (CC BY 4.0), from the Objaverse collection.
"""
import hashlib, json, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "assets/downloads"
PROPS = """ArmChair_01 sofa_03 throw_pillows_01 Television_01 modern_wooden_cabinet CoffeeTable_01 round_wooden_table_01
painted_wooden_chair_01 side_table_tall_01 vintage_oil_lamp vintage_grandfather_clock_01 wooden_bookshelf_worn decorative_book_set_01
carrot_cake croissant bananas food_apple_01 wooden_bowl_01 wooden_cutting_board tea_set_01 wine_bottles_01 ceiling_fan
hanging_picture_frame_02 fancy_picture_frame_01 fancy_picture_frame_02 potted_plant_01 potted_plant_02 potted_plant_04
ceramic_vase_01 rubber_duck_toy Ukulele_01 standing_picture_frame_01 round_spectacles""".split()
SURFACES = "floral_jacquard herringbone_parquet quatrefoil_jacquard_fabric velour_velvet plastered_wall".split()
GRANDPA = "https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-149/3f74a8547aaf422686bb28768f7ce27c.glb"


def get(url):
    for wait in (5, 20, 40, None):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-downloader/1.0"}), timeout=90).read()
        except urllib.error.HTTPError as e:
            if e.code != 429 or wait is None:
                raise
            time.sleep(wait)  # the site is asking us to slow down


def save(url, dest, md5=None):
    if dest.exists() and (not md5 or hashlib.md5(dest.read_bytes()).hexdigest() == md5):
        return 0
    data = get(url)
    if md5 and hashlib.md5(data).hexdigest() != md5:
        raise OSError("wrong checksum: " + url)
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return len(data)


def asset(job):
    aid, kind = job
    f = json.loads(get(f"https://api.polyhaven.com/files/{aid}"))
    base, want = OUT / kind / aid / "2k", []
    if kind == "props":
        x = f["fbx"]["2k"]["fbx"]
        want = [(x, f"{aid}_2k.fbx"), *((v, k) for k, v in x["include"].items())]
    else:
        for role in ("Diffuse", "nor_dx", "arm", "Rough"):
            if role in f:
                x = f[role]["2k"]["jpg"]
                want.append((x, x["url"].rsplit("/", 1)[1]))
    for x, rel in want:
        dest = (base / rel).resolve()
        if base.resolve() not in dest.parents:
            raise ValueError("unsafe path " + rel)
        save(x["url"], dest, x["md5"])
    return aid


def main():
    failed = []
    with ThreadPoolExecutor(8) as pool:
        jobs = {a: pool.submit(asset, (a, k)) for k, l in (("props", PROPS), ("surfaces", SURFACES)) for a in l}
        jobs["grandpa"] = pool.submit(save, GRANDPA, ROOT / "downloads/on-the-fly/grandpa.glb")
        for a, j in jobs.items():
            try:
                j.result()
            except Exception as e:
                failed.append(f"{a}: {e!r}")
    print(len(jobs) - len(failed), "ready")
    if failed:
        sys.exit("FAILED:\n  " + "\n  ".join(failed))


if __name__ == "__main__":
    main()
