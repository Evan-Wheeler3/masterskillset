# masterskillset

A catalogue of 3D assets for Unreal Engine 5, a script that downloads them, and a shortlist of matching Claude skills.
The asset files themselves are not in Git.

| File | What it is |
|---|---|
| [assets/CATALOG.md](assets/CATALOG.md) | 177 CC0 assets with preview, source, license, formats, texture size, triangles and file size |
| [assets/catalog.json](assets/catalog.json) | The same data plus every download URL, for scripts |
| [assets/FAB.md](assets/FAB.md) | Fab listings that would fill the gaps. Needs your login; some cost money |
| [SKILLS.md](SKILLS.md) | Claude skills for Unreal and Blender. None installed |

## Download

    python3 scripts/download_assets.py --list
    python3 scripts/download_assets.py --category rocks --category hdri --res 2k
    python3 scripts/download_assets.py --id boulder_01 --res 4k
    python3 scripts/download_assets.py --all --dry-run

Needs Python 3.9+ and nothing else. Files go to `assets/downloads/`, which Git ignores. The whole set is 7.6 GB at 2K,
22.6 GB at 4K and 65.6 GB at 8K. Re-running skips files that are already complete.

## Importing into Unreal

- Models come as FBX with DirectX normal maps, which Unreal expects. The FBX still names the OpenGL map, so assign the
  `_nor_dx` texture yourself. The few assets with only OpenGL normals are noted in the catalogue: tick *Flip Green Channel*.
- `_arm` textures pack ambient occlusion (R), roughness (G) and metallic (B). Turn sRGB off for these and for roughness maps.
- Enable Nanite on the dense rocks and trees. `pine_tree_01` alone is 17 million triangles.
- This has not been tested in an Unreal project yet.

## Gaps

| Category | What is missing | Best option |
|---|---|---|
| Characters | No realistic, rigged CC0 humans. The six listed are low-poly placeholders | MetaHuman, City Sample Crowds or Paragon on Fab (free) |
| Animations | No realistic CC0 clips found. The four listed are low-poly animated models | Game Animation Sample on Fab (free) |
| Terrain | No heightmaps: ambientCG's Terrain001-005 fit, but every file returned HTTP 400 on 2026-12-22. Ground materials are covered | Heightmap pack on Fab (free, CC BY), or retry ambientCG |
| Buildings | Only modular facades, a fort and parts. No complete or scanned buildings | City Sample Buildings or Modular Rural Cabins on Fab (free) |
| Vegetation | Few tree species, and no wind animation | Megaplants on Fab (free) |

Poly Pizza blocks scripted downloads, so its ten placeholder models must be saved from their pages by hand, and their
texture size, file size and preview image are not recorded, only linked.

## Changing the selection

Edit `assets/selection.json`, then run `python3 scripts/build_catalog.py` (needs Pillow).
