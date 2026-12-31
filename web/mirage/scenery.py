#!/usr/bin/env python3
"""Rocks, plants, the fort and the props: simplify them and shrink their pictures. Writes build/scenery.* and the pictures.

  pip install bpy pillow numpy
  python3 web/mirage/fetch.py && python3 web/mirage/scenery.py
"""
import sys
from concurrent.futures import ThreadPoolExecutor
from pack import *

P = Pack("scenery"); JOBS = []
def tex(aid, key, name, size, q=80, rough=True):
    d = SRC / "models" / aid / "textures"
    f = lambda k: next(iter(sorted(d.glob(f"{key}_{k}_2k.*"))), None)
    a, n, r = f("diff"), f("nor_gl"), f("arm") or f("rough"); assert a, (aid, key, sorted(p.name for p in d.iterdir()))
    JOBS.append((a, name + "_c", size, q)); JOBS.append((n, name + "_n", size, 84))
    if rough and r: JOBS.append((r, name + "_r", size // 2, 74))

def one(aid, name, lods, objs=None, key=None, size=1024, turn=None, rough=False):
    o = load(aid); o = join([v for k, v in o.items() if objs is None or any(k.startswith(x) for x in objs)], name)
    c = [Vector(b) for b in o.bound_box]; mid = sum(c, Vector()) / 8; o.data.transform(Matrix.Translation((-mid.x, -mid.y, 0)))
    P.mesh(name, [reduce(o, n) for n in lods], {m.name: name for m in o.data.materials} if len(o.data.materials) == 1 else None)
    tex(aid, key or aid, name, size, rough=rough); clear()

clear()
for i, k in ((2, "boulder_02"), (3, "boulder_03"), (4, "boulder_04"), (5, "namaqualand_boulder_05"), (6, "namaqualand_boulder_06")):
    a = f"namaqualand_boulder_0{i}"; key = k if list((SRC / "models" / a / "textures").glob(k + "_diff*")) else a
    one(a, f"rock{i}", (3600, 500), key=key)
one("namaqualand_cliff_02", "cliff", (14000, 2200), key=next(p.name.split("_diff")[0] for p in (SRC / "models/namaqualand_cliff_02/textures").glob("*_diff*")), size=2048)
for aid, n, parts, lods in (("namaqualand_boulders_01", "small", "ab", (420, 70)), ("namaqualand_rocks_01", "cobble", "abcd", (240, 40))):
    o = load(aid)
    for (k, v), c in zip(sorted(o.items()), parts):
        b = [Vector(x) for x in v.bound_box]; m = sum(b, Vector()) / 8; v.data.transform(Matrix.Translation((-m.x, -m.y, 0)))
        P.mesh(n + c, [reduce(v, t) for t in lods], {v.data.materials[0].name: n})
    tex(aid, next(p.name.split("_diff")[0] for p in (SRC / "models" / aid / "textures").glob("*_diff*")), n, 1024, rough=False); clear()
one("quiver_tree_02", "quiver", (9000, 1500)); one("dead_quiver_trunk", "trunk", (1500, 250), size=512); one("dead_quiver_branch_01", "branch", (700, 100), size=512)
one("old_military_crate", "crate", (3600, 500), objs=[f"old_military_crate_{x}_a" for x in ("lid", "loop", "latch")] + ["old_military_crate_a"], rough=True)
one("wooden_military_crate", "chest", (4200, 500), rough=True); one("covered_car", "car", (6500, 1500), rough=True); one("Barrel_01", "barrel", (1900, 300), key="Barrel_01_explosive", size=512, rough=True)
one("metal_jerrycan_green", "jerrycan", (1800, 200), size=512, rough=True); one("old_tyre", "tyre", (1400, 200), size=512)
one("old_military_compressor", "engine", (9000, 1200), objs=["old_military_compressor"], rough=True); one("vintage_radio_transceiver", "radio", (6000, 700), rough=True)
JOBS[-3:] = [(a, n.replace("radio_", "vintage_radio_transceiver_"), z, q) for a, n, z, q in JOBS[-3:]]
one("modular_electricity_poles", "pole", (5200, 500), objs=["preset_02"], rough=False)
o = load("modular_fort_01")
for k, v in sorted(o.items()):
    n = k.replace("modular_fort_01_", "fort_"); b = [Vector(x) for x in v.bound_box]; lo = Vector((min(p.x for p in b), min(p.y for p in b), 0))
    if "tower" in n: lo = sum(b, Vector()) / 8; lo.z = 0
    v.data.transform(Matrix.Translation((-lo.x, -lo.y, 0))); P.mesh(n, [v, reduce(v, max(60, tris(v) // 5))], {m.name: m.name.replace("modular_fort_01_", "fort_") for m in v.data.materials})
for m in ("wall", "trim", "plaster"): tex("modular_fort_01", f"modular_fort_01_{m}", f"fort_{m}_1", 1024)
tex("vintage_radio_transceiver", "vintage_radio_transceiver_accessories", "vintage_radio_transceiver_accessories", 512)
clear()
tex("modular_electricity_poles", "modular_electricity_poles_pieces", "modular_electricity_poles_pieces", 512, rough=False)
P.save()
g = SRC / "ground"
for a, n, s in (("gravelly_sand", "g_gravel", 1024), ("sandy_gravel_02", "g_sand", 1024), ("dry_ground_rocks", "g_stony", 1024), ("mud_cracked_dry_03", "g_crack", 1024), ("rock_face_03", "g_rock", 1024), ("hessian_230", "hessian", 512), ("hessian_380", "burlap", 512), ("terlenka", "cloth", 512), ("brown_leather", "leather", 512)):
    f = lambda k: next((g / a).glob(k + ".*"), None)
    JOBS += [(f("Diffuse"), n + "_c", s, 82), (f("nor_gl"), n + "_n", s, 84)]
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda j: picture(*j), JOBS))
