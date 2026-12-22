#!/usr/bin/env python3
"""Download the assets listed in assets/catalog.json (Python 3.9+, no dependencies).

  python3 scripts/download_assets.py --list
  python3 scripts/download_assets.py --category rocks --category hdri --res 2k
  python3 scripts/download_assets.py --id boulder_01
  python3 scripts/download_assets.py --all --res 4k        # large: see --dry-run

Files already present with the right size are skipped, so it is safe to re-run.
Poly Haven files are checked against the published MD5; others by size.
"""
import argparse
import hashlib
import json
import os
import sys
import time
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HOSTS = ("dl.polyhaven.org", "ambientcg.com")
UA = {"User-Agent": "asset-downloader/1.0"}


def pick(asset, res):
    """The requested resolution, else the nearest lower one, else the lowest."""
    key = lambda r: int(r.rstrip("k"))
    have = sorted(asset["downloads"], key=key)
    lower = [r for r in have if key(r) <= key(res)]
    return (lower or have[:1])[-1]


def safe(base, rel):
    path = (base / rel).resolve()
    if base.resolve() not in path.parents:
        raise ValueError(f"unsafe path {rel!r}")
    return path


def fetch(f, dest):
    if f["url"].split("/")[2] not in HOSTS:
        raise ValueError(f"unexpected host in {f['url']}")
    if dest.exists() and dest.stat().st_size == f["size"]:
        return False
    dest.parent.mkdir(parents=True, exist_ok=True)
    part = dest.with_name(dest.name + ".part")
    for attempt in range(4):
        try:
            md5, size = hashlib.md5(), 0
            req = urllib.request.Request(f["url"], headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r, open(part, "wb") as out:
                while chunk := r.read(1 << 20):
                    out.write(chunk)
                    md5.update(chunk)
                    size += len(chunk)
            if size != f["size"]:
                raise OSError(f"got {size} bytes, expected {f['size']}")
            if f.get("md5") and md5.hexdigest() != f["md5"]:
                raise OSError("MD5 mismatch")
            os.replace(part, dest)
            return True
        except OSError as e:
            part.unlink(missing_ok=True)
            if attempt == 3 or 400 <= getattr(e, "code", 0) < 500 and e.code != 429:
                raise
            print(f"    retry after: {e}", file=sys.stderr)
            time.sleep(2 ** (attempt + 1))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--category", action="append", default=[])
    p.add_argument("--id", action="append", default=[])
    p.add_argument("--all", action="store_true")
    p.add_argument("--res", default="4k", choices=["1k", "2k", "4k", "8k"])
    p.add_argument("--out", type=Path, default=ROOT / "assets/downloads")
    p.add_argument("--list", action="store_true", help="show the catalogue and exit")
    p.add_argument("--dry-run", action="store_true", help="show sizes, download nothing")
    p.add_argument("--no-extract", action="store_true", help="leave zip files packed")
    a = p.parse_args()
    assets = json.loads((ROOT / "assets/catalog.json").read_text())["assets"]

    bad = set(a.category) - {x["category"] for x in assets} | set(a.id) - {x["id"] for x in assets}
    if bad:
        p.error("unknown category or id: " + ", ".join(sorted(bad)))
    if not (a.list or a.all or a.category or a.id):
        p.error("choose --category, --id, --all or --list")
    if a.category or a.id:
        assets = [x for x in assets if x["category"] in a.category or x["id"] in a.id]

    total, failed = 0, []
    for x in assets:
        if x.get("manual"):
            print(f"{x['category']:<11} {x['id']:<40} MANUAL  get it in a browser: {x['page']}")
            continue
        res = pick(x, a.res)
        files = x["downloads"][res]
        size = sum(f["size"] for f in files)
        total += size
        print(f"{x['category']:<11} {x['id']:<40} {res:<7} {size / 1e6:9.1f} MB  {x['license']}")
        if a.list or a.dry_run:
            continue
        base = a.out / x["category"] / x["id"] / res
        for f in files:
            try:
                dest = safe(base, f["path"])
                fresh = fetch(f, dest)
                if dest.suffix == ".zip" and not a.no_extract:
                    target = dest.with_suffix("")
                    if fresh or not target.exists():
                        with zipfile.ZipFile(dest) as z:
                            for n in z.namelist():
                                safe(target, n)
                            z.extractall(target)
            except (OSError, ValueError, zipfile.BadZipFile) as e:
                failed.append(f"{x['id']}/{f['path']}: {e}")
    print(f"{len(assets)} assets, {total / 1e9:.2f} GB")
    if failed:
        print("FAILED:\n  " + "\n  ".join(failed), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
