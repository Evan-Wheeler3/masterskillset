import sys; sys.path.insert(0,sys.argv[1]+'/bpylib')
import bpy
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]+'/chopper.blend',use_scripts=False)
for o in bpy.data.objects: print(o.name,o.type,[round(x,2) for x in o.dimensions],len(o.data.polygons) if o.type=='MESH' else '')
bpy.ops.export_scene.gltf(filepath='heli.glb',export_apply=True)
