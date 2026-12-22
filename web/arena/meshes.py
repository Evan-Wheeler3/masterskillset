"""Write meshes for the page: compact files, with materials reduced to their names."""
import subprocess
from pathlib import Path
import bpy

HERE = Path(__file__).resolve().parent
OUT = HERE / "build"


def pack(name):
    """Shrink a mesh file with 16-bit coordinates."""
    try: subprocess.run(["node", "--input-type=module", "-e", """
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { quantize, weld, prune } from '@gltf-transform/functions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(process.argv[1]); await d.transform(weld(), prune({ keepAttributes: true }), quantize({ quantizePosition: 16, quantizeTexcoord: 16, quantizeNormal: 10 })); await io.write(process.argv[1], d);""", str(OUT / name)], check=True, cwd=HERE)
    except (OSError, subprocess.CalledProcessError) as e: print("not compacted:", e)


def bare(objects):
    """The page builds its own materials and needs only the names."""
    for m in {s.material for o in objects for s in o.material_slots}:
        t = m.node_tree; t.nodes.clear(); a, b = t.nodes.new("ShaderNodeOutputMaterial"), t.nodes.new("ShaderNodeBsdfPrincipled"); t.links.new(b.outputs[0], a.inputs[0])


def export(objects, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects: o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT / name), use_selection=True, export_animations=False, export_yup=True); pack(name)
