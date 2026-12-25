#!/bin/bash
# Rebuilds web/library/build from nothing: downloads the scans, models the room, path-traces the light, packs it all.
#   pip install bpy pyoidn pillow scipy numpy        # plus ffmpeg and Node.js
#   FREESOUND_KEY=... web/library/tools/build.sh [full|draft]
# Working files go to downloads/library, which Git ignores. Light bakes that already exist there are kept; delete bake/ to redo them.
set -euo pipefail
tools=$(cd "$(dirname "$0")" && pwd); work=$tools/../../../downloads/library; mkdir -p "$work/node"; cd "$work"
models="jacaranda_tree Chandelier_03 gothic_statue marble_bust_01 horse_statue_01 vintage_grandfather_clock_01 GothicCabinet_01 GothicCommode_01 gothic_coffee_table ArmChair_01 Sofa_01 fancy_picture_frame_01 fancy_picture_frame_02 brass_candleholders rock_moss_set_01 rock_moss_set_02 fern_02 periwinkle_plant dutch_ship_medium large_castle_door vintage_oil_lamp WoodenTable_01 round_wooden_table_01 chess_set seadogs_compass treasure_chest dining_chair_02 antique_ceramic_vase_01 ceramic_vase_03 wooden_ladder brass_goblets root_cluster_01"
surfaces="floor_tiles_06 marble_01 white_plaster_02 dark_wood wood_table_001 herringbone_parquet church_bricks_02 forest_ground_04 mossy_rock brown_leather velour_velvet beige_wall_001"
python3 "$tools/fetch.py" dl 1k $models $surfaces; python3 "$tools/fetch.py" dl 2k belfast_sunset_puresky
python3 "$tools/prep.py" before
python3 "$tools/textures.py"; python3 "$tools/flora.py"; python3 "$tools/fronds.py"; python3 "$tools/prep.py" after; python3 "$tools/sound.py"
python3 "$tools/tree.py"; python3 "$tools/geo.py"
python3 "$tools/bake.py" "${1:-full}"
python3 "$tools/export.py"
cp "$tools/pack.mjs" node/; (cd node; npm install --silent --no-save meshoptimizer; node pack.mjs)
rm -rf "$tools/../build"; mkdir "$tools/../build"; cp -r out/scene.json out/mesh.bin out/tex.bin out/snd "$tools/../build/"
