#!/usr/bin/env python3
"""Rebuild assets/catalog.json, assets/CATALOG.md and assets/previews/ from
assets/selection.json, using each source's public API. Needs Pillow.

  python3 scripts/build_catalog.py
"""
import concurrent.futures as cf
import datetime
import io
import json
import re
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
UA = {"User-Agent": "asset-catalog/1.0"}
RES = ("1k", "2k", "4k", "8k")
CC0 = "CC0 1.0"

# ambientCG's API has no polygon counts; these were measured from the 1K OBJ files.
MEASURED = json.loads((ROOT / "assets/measured.json").read_text())


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return r.read()


def js(url):
    return json.loads(get(url))


def entry(f, path=None):
    return {"path": path or f["url"].rsplit("/", 1)[1], "url": f["url"], "size": f["size"], "md5": f["md5"]}


def gltf_tris(files):
    res = min(files["gltf"], key=lambda r: int(r[:-1]))
    g = js(files["gltf"][res]["gltf"]["url"])
    tris = 0
    for m in g["meshes"]:
        for p in m["primitives"]:
            acc = p.get("indices", p["attributes"]["POSITION"])
            tris += g["accessors"][acc]["count"] // 3
    return tris


def polyhaven(kind, aid, info):
    files = js(f"https://api.polyhaven.com/files/{aid}")
    a = {
        "id": aid, "name": info["name"], "source": "Poly Haven", "page": f"https://polyhaven.com/a/{aid}",
        "license": CC0, "license_url": "https://polyhaven.com/license", "authors": sorted(info["authors"]),
        "max_texture": "x".join(map(str, info["max_resolution"])), "preview_url": info["thumbnail_url"],
        "triangles": None, "polycount_reported": info.get("polycount"), "downloads": {}, "notes": "",
    }
    # Unreal expects DirectX (green-down) normals; Poly Haven publishes both.
    dx = {}
    for k, v in files.items():
        if k.endswith("nor_dx"):
            for r, fmts in v.items():
                f = fmts.get("png") or next(iter(fmts.values()))
                dx[(r, f["url"].rsplit("/", 1)[1].rsplit(".", 1)[0])] = f
    if kind == "model":
        a["formats"] = [f for f in ("fbx", "gltf", "usd", "blend") if f in files]
        a["triangles"] = gltf_tris(files)
        for r in RES:
            if r not in files["fbx"]:
                continue
            f = files["fbx"][r]["fbx"]
            out = [entry(f)]
            for rel, inc in f.get("include", {}).items():
                stem = inc["url"].rsplit("/", 1)[1].rsplit(".", 1)[0]
                alt = dx.get((r, stem.replace("_nor_gl", "_nor_dx"))) if "_nor_gl" in stem else None
                if alt:
                    out.append(entry(alt, "textures/" + alt["url"].rsplit("/", 1)[1]))
                else:
                    out.append(entry(inc, rel))
                    if "_nor_gl" in stem:
                        a["notes"] = "Some normals are OpenGL only: flip their green channel in UE."
            a["downloads"][r] = out
        if "rigged" in info["categories"]:
            a["notes"] = (a["notes"] + " Has moving parts/rig.").strip()
    elif kind == "texture":
        a["formats"] = ["jpg", "png", "exr"]
        want = (("Diffuse", "jpg"), ("arm", "jpg"), ("Displacement", "png"))
        for r in RES:
            out = [entry(files[k][r][x]) for k, x in want if x in files.get(k, {}).get(r, {})]
            if r not in files.get("arm", {}):
                out += [entry(files[k][r]["jpg"]) for k in ("AO", "Rough", "Metal") if r in files.get(k, {})]
            out += [entry(f) for (dr, _), f in dx.items() if dr == r]
            if r in files.get("Diffuse", {}):
                a["downloads"][r] = out
        if not a["downloads"]:  # some sets name the colour map differently (several colourways)
            cols = [k for k in files if re.match(r"(?i)(diff|col)", k)]
            for r in RES:
                out = [entry(files[k][r]["jpg"]) for k in [cols[0], "arm"] if r in files.get(k, {})]
                a["downloads"][r] = out + [entry(f) for (dr, _), f in dx.items() if dr == r]
            a["notes"] = "Several colourways; first one selected."
    else:
        a["formats"] = ["hdr", "exr"]
        a["notes"] = f"{info['evs_cap']} EV range" if info.get("evs_cap") else ""
        for r in RES:
            if r in files["hdri"]:
                a["downloads"][r] = [entry(files["hdri"][r]["exr"])]
    return a


def ambientcg(kind, aid):
    q = urllib.parse.urlencode({"id": aid, "limit": 1, "include": "downloadData,imageData,dimensionsData,displayData"})
    d = js(f"https://ambientcg.com/api/v2/full_json?{q}")["foundAssets"][0]
    assert d["assetId"] == aid, aid
    dl = [f for fo in d["downloadFolders"].values() for c in fo["downloadFiletypeCategories"].values() for f in c["downloads"]]
    a = {
        "id": aid, "name": d["displayName"], "source": "ambientCG", "page": f"https://ambientcg.com/a/{aid}",
        "license": CC0, "license_url": "https://docs.ambientcg.com/license/", "authors": ["ambientCG"],
        "preview_url": d["previewImage"]["256-PNG"], "triangles": None, "polycount_reported": None,
        "downloads": {}, "notes": "",
    }
    sizes = set()
    for f in dl:
        name = f["fileName"]
        m = re.search(r"_(?:(LQ|SQ|HQ)-)?(\d+)K", name)
        if not m:
            continue
        r = m[2] + "k"
        sizes.add(int(m[2]))
        if r not in RES:
            continue
        ok = {
            "material": name.endswith("-JPG.zip"),
            "model": m[1] == "HQ" and name.endswith("-JPG.zip"),
            # height map as EXR plus colour/normal maps; the OBJ mesh is up to 2 GB and not needed for a Landscape
            "terrain": name.endswith((".exr", "-PNG.zip")),
            "hdri": name.endswith((".exr", ".zip")),
        }[kind]
        if ok:
            a["downloads"].setdefault(r, []).append({"path": name, "url": f["downloadLink"], "size": f["size"]})
    a["max_texture"] = f"{max(sizes)}K"
    a["formats"] = {"material": ["jpg", "png"], "model": ["obj", "jpg", "png"], "terrain": ["exr", "obj", "png", "jpg"],
                    "hdri": ["exr"]}[kind]
    if kind == "terrain":
        a["notes"] = "Heightmap for a UE Landscape."
        if d["dimensionX"]:
            a["notes"] += f" {d['dimensionX'] / 1e5:g} x {d['dimensionY'] / 1e5:g} km."
    if kind == "model" and aid in MEASURED:
        m = MEASURED[aid]
        a["triangles"] = m["HQ"]
        a["notes"] = f"Also LQ {m['LQ']:,} and SQ {m['SQ']:,} triangles."
    if d["creationMethod"] == "PBRPhotogrammetry":
        a["notes"] = (a["notes"] + " Photogrammetry.").strip()
    return a


def polypizza(mid):
    """Metadata only: static.poly.pizza answers scripts with a bot challenge, so files are fetched by hand."""
    d = js(f"https://api.poly.pizza/v1.1/model/{mid}")
    assert d["Licence"].startswith("CC0"), (mid, d["Licence"])
    return {
        "id": f"pizza_{mid}", "name": d["Title"], "source": "Poly Pizza", "page": f"https://poly.pizza/m/{mid}",
        "license": CC0, "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "authors": [d["Creator"]["Username"]], "preview_url": d["Thumbnail"], "formats": ["glb"],
        "max_texture": "unknown", "triangles": d["Tri Count"], "polycount_reported": d["Tri Count"],
        "manual": True, "downloads": {},
        "notes": "LOW-POLY PLACEHOLDER, not PBR. " + ("Animated. " if d["Animated"] else "") + "Download by hand from the asset page.",
    }


def preview(a):
    img = Image.open(io.BytesIO(get(a["preview_url"]))).convert("RGBA")
    img.thumbnail((256, 256))
    bg = Image.new("RGBA", img.size, (58, 58, 62, 255))
    bg.alpha_composite(img)
    out = ROOT / "assets/previews" / f"{a['id']}.webp"
    bg.convert("RGB").save(out, quality=72)
    a["preview"] = str(out.relative_to(ROOT))


def mb(files):
    s = sum(f["size"] for f in files) / 1e6
    return f"{s:.1f}" if s < 100 else f"{s:,.0f}"


def markdown(assets, date):
    L = ["# Asset catalogue", "", f"Generated by `scripts/build_catalog.py` on {date}; edit `selection.json`, not this file.", "",
         "Every asset below is CC0 1.0 according to its source (no attribution required). Sizes are what `download_assets.py` fetches",
         "at that resolution. *Triangles* are counted in the published mesh (glTF for Poly Haven, OBJ for ambientCG).",
         "*Reported* is Poly Haven's own figure, which can differ from the exported mesh.", ""]
    cats = list(dict.fromkeys(a["category"] for a in assets))
    L += ["| Category | Assets | 2K total | 4K total |", "|---|--:|--:|--:|"]

    def at(a, r):
        have = a["downloads"]
        return have.get(r) or (list(have.values())[-1] if have else [])
    for c in cats:
        xs = [a for a in assets if a["category"] == c]
        tot = [sum(f["size"] for a in xs for f in at(a, r)) / 1e9 for r in ("2k", "4k")]
        L.append(f"| [{c}](#{c}) | {len(xs)} | {tot[0]:.2f} GB | {tot[1]:.2f} GB |")
    for c in cats:
        L += ["", f"## {c}", "", "| Preview | Asset | Source / license | Formats | Max texture | Triangles (reported) | Size MB 2K / 4K / 8K | Notes |",
              "|---|---|---|---|---|--:|--:|---|"]
        for a in assets:
            if a["category"] != c:
                continue
            t = f"{a['triangles']:,}" if a["triangles"] else "n/a"
            if a["triangles"] and a["polycount_reported"] not in (None, a["triangles"]):
                t += f" ({a['polycount_reported']:,})"
            d = a["downloads"]
            size = "unknown (manual)" if a.get("manual") else " / ".join(mb(d[r]) if r in d else "-" for r in ("2k", "4k", "8k"))
            img = f"<img src=\"previews/{a['id']}.webp\" width=\"110\">" if a["preview"] else f"[view]({a['page']})"
            L.append(f"| {img} | [{a['name']}]({a['page']})<br>`{a['id']}` | {a['source']}<br>{a['license']} | "
                     f"{', '.join(a['formats'])} | {a['max_texture']} | {t} | {size} | {a['notes']} |")
    return "\n".join(L) + "\n"


def main():
    sel = json.loads((ROOT / "assets/selection.json").read_text())
    ph = {k: js(f"https://api.polyhaven.com/assets?t={t}") for k, t in
          (("model", "models"), ("texture", "textures"), ("hdri", "hdris"))}
    (ROOT / "assets/previews").mkdir(exist_ok=True)

    def build(job):
        cat, src, aid = job
        site, _, kind = src.partition("-")
        try:
            a = {"polyhaven": lambda: polyhaven(kind, aid, ph[kind][aid]), "ambientcg": lambda: ambientcg(kind, aid),
                 "polypizza": lambda: polypizza(aid)}[site]()
            if a.get("manual"):
                a["preview"] = None
            else:
                assert a["downloads"], "no downloads"
                preview(a)
            return {"category": cat, **a}
        except Exception as e:
            raise RuntimeError(f"{src}/{aid}: {e!r}") from e

    jobs = [(c, s, i) for c, d in sel.items() for s, ids in d.items() for i in ids]
    with cf.ThreadPoolExecutor(6) as ex:
        futs = [ex.submit(build, j) for j in jobs]
    errs = [str(f.exception()) for f in futs if f.exception()]
    if errs:
        raise SystemExit("\n".join(errs))
    assets = [f.result() for f in futs]
    assert len({a["id"] for a in assets}) == len(assets), "duplicate ids"
    date = datetime.date.today().isoformat()
    (ROOT / "assets/catalog.json").write_text(json.dumps({"generated": date, "assets": assets}, indent=1, ensure_ascii=False) + "\n")
    (ROOT / "assets/CATALOG.md").write_text(markdown(assets, date))
    print(len(assets), "assets")


if __name__ == "__main__":
    main()
