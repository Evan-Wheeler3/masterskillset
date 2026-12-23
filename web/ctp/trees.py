# Lights and photographs real 3D trees in Blender's path tracer, once from each of 12 sides and once from the sun.
# The game shows the picture taken from nearest the player's side, so a tree costs the phone two triangles.
#   python3 trees.py <models folder> <grown folder> <ez-tree folder> <sky.hdr> <output folder> [--try] [names ...]
import bpy, json, math, os, sys, time
import numpy as np
from mathutils import Matrix, Vector
MODELS, GROWN, EZ, SKY, OUT = [os.path.abspath(a) for a in sys.argv[1:6]]; TRY = '--try' in sys.argv; NAMES = [a for a in sys.argv[6:] if a[0] != '-']; os.makedirs(OUT, exist_ok=True)
SUN_LEFT = math.radians(100)   # how far left of the throw the sun stands. Blender x, y, z are the game's x, -z, y
S = bpy.data; C = bpy.context

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = C.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = 24 if TRY else 28; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.transparent_max_bounces = 48; c.transmission_bounces = 5; c.sample_clamp_indirect = 6; c.use_adaptive_sampling = True; c.adaptive_threshold = .05
    s.render.film_transparent = True; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'; s.render.use_persistent_data = True
    w = S.worlds.new('w'); s.world = w; w.use_nodes = True; n = w.node_tree.nodes; l = w.node_tree.links; e = n.new('ShaderNodeTexEnvironment'); e.image = S.images.load(SKY); m = n.new('ShaderNodeMapping'); t = n.new('ShaderNodeTexCoord'); l.new(t.outputs['Generated'], m.inputs[0]); l.new(m.outputs[0], e.inputs[0]); l.new(e.outputs[0], n['Background'].inputs[0])
    a = np.empty(e.image.size[0] * e.image.size[1] * 4, 'f'); e.image.pixels.foreach_get(a); a = a.reshape(e.image.size[1], e.image.size[0], 4)[..., :3].sum(-1); y, x = np.unravel_index(a.argmax(), a.shape); el = (y / a.shape[0] - .5) * math.pi; az = (x / a.shape[1] - .5) * 2 * math.pi
    return m, az, el, math.pi / 2 + SUN_LEFT

def sun_vec(el): a = math.pi / 2 + SUN_LEFT; return Vector((math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)))

def leafy(mat, col, alpha, tint=(1, 1, 1), through=.42):
    mat.use_nodes = True; t = mat.node_tree; n, l = t.nodes, t.links; out = next(x for x in n if x.type == 'OUTPUT_MATERIAL')
    mul = n.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1; l.new(col, mul.inputs[6]); mul.inputs[7].default_value = (*tint, 1); hs = n.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .7; l.new(mul.outputs[2], hs.inputs['Color']); c = hs.outputs[0]
    d = n.new('ShaderNodeBsdfPrincipled'); d.inputs['Roughness'].default_value = .5; d.inputs['Specular IOR Level'].default_value = .35; l.new(c, d.inputs['Base Color'])
    g = n.new('ShaderNodeMix'); g.data_type = 'RGBA'; g.blend_type = 'MULTIPLY'; g.inputs[0].default_value = 1; l.new(c, g.inputs[6]); g.inputs[7].default_value = (1.4, 1.45, .55, 1); r = n.new('ShaderNodeBsdfTranslucent'); l.new(g.outputs[2], r.inputs[0])
    a = n.new('ShaderNodeMixShader'); a.inputs[0].default_value = through; l.new(d.outputs[0], a.inputs[1]); l.new(r.outputs[0], a.inputs[2]); q = n.new('ShaderNodeMixShader'); e = n.new('ShaderNodeBsdfTransparent'); cut = n.new('ShaderNodeMath'); cut.operation = 'GREATER_THAN'; cut.inputs[1].default_value = .45; l.new(alpha, cut.inputs[0]); l.new(cut.outputs[0], q.inputs[0]); l.new(e.outputs[0], q.inputs[1]); l.new(a.outputs[0], q.inputs[2]); l.new(q.outputs[0], out.inputs[0])

def grown(name, tint):
    h = json.load(open(f'{GROWN}/{name}.json')); raw = open(f'{GROWN}/{name}.bin', 'rb').read(); get = lambda k, t: np.frombuffer(raw, t, h[k][1], h[k][0]); L = f'{EZ}/src/lib/assets'
    for part in ('wood', 'leaf'):
        p = get(part + 'p', 'f4').reshape(-1, 3)[:, [0, 2, 1]] * [1, -1, 1]; i = get(part + 'i', 'u4'); uv = get(part + 'uv', 'f4').reshape(-1, 2); me = S.meshes.new(part); me.vertices.add(len(p)); me.vertices.foreach_set('co', p.astype('f4').ravel()); me.loops.add(len(i)); me.loops.foreach_set('vertex_index', i.astype('i4')); me.polygons.add(len(i) // 3); me.polygons.foreach_set('loop_start', np.arange(0, len(i), 3, 'i4')); u = me.uv_layers.new(); u.data.foreach_set('uv', uv[i].ravel()); me.update(); me.validate(); me.polygons.foreach_set('use_smooth', np.full(len(i) // 3, part == 'wood')); o = S.objects.new(part, me); C.collection.objects.link(o)
        m = S.materials.new(part); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; tex = n.new('ShaderNodeTexImage')
        if part == 'wood':
            tex.image = S.images.load(f"{L}/bark/{'oak'}_color_1k.jpg"); b = n['Principled BSDF']; l.new(tex.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9; nt = n.new('ShaderNodeTexImage'); nt.image = S.images.load(f"{L}/bark/oak_normal_1k.jpg"); nt.image.colorspace_settings.name = 'Non-Color'; nm = n.new('ShaderNodeNormalMap'); l.new(nt.outputs[0], nm.inputs[1]); l.new(nm.outputs[0], b.inputs['Normal'])
        else: tex.image = S.images.load(f"{L}/leaves/{h['leaf']}_color.png"); leafy(m, tex.outputs[0], tex.outputs[1], tint)
        me.materials.append(m)

def scanned(name, pick, tint):
    bpy.ops.import_scene.gltf(filepath=f'{MODELS}/{name}/{name}.gltf'); obs = [o for o in S.objects if o.type == 'MESH']; print(name, [(o.name, len(o.data.polygons), [round(x, 1) for x in o.dimensions]) for o in obs][:12])
    if pick: [S.objects.remove(o) for o in obs if pick not in o.name]
    for m in S.materials:
        if not m.use_nodes: continue
        b = next((x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'), None)
        if b and b.inputs['Alpha'].is_linked and b.inputs['Base Color'].is_linked: leafy(m, b.inputs['Base Color'].links[0].from_socket, b.inputs['Alpha'].links[0].from_socket, tint)

KINDS = { # name: (maker, arguments, height in metres)
  'oak1': (grown, ('oak1', (.82, .68, .6)), 14), 'oak2': (grown, ('oak2', (.88, .72, .62)), 11), 'oak3': (grown, ('oak3', (1.02, .74, .58)), 10), 'ash1': (grown, ('ash1', (1.15, .86, .8)), 15), 'ash2': (grown, ('ash2', (1.2, .9, .8)), 10),
  'pine': (grown, ('pine', (.55, .5, .56)), 12), 'small': (scanned, ('tree_small_02', '', (1, .95, .8)), 8)}

def aim(cam, at, d, size): cam.location = at + d * 200; cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); cam.data.ortho_scale = size
def shoot(path, res): C.scene.render.resolution_x = C.scene.render.resolution_y = res; C.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

for name in NAMES or KINDS:
    make, args, tall = KINDS[name]; t0 = time.time(); mapping, az, el, want = fresh(); make(*args); root = S.objects.new('root', None); C.collection.objects.link(root); C.view_layer.update(); lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    meshes = [o for o in S.objects if o.type == 'MESH' and not o.hide_render]
    for o in meshes:
        for c in o.bound_box: w = o.matrix_world @ Vector(c); lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
    k = tall / (hi.z - max(lo.z, 0)); M = Matrix.Scale(k, 4)
    for o in [o for o in S.objects if o.parent is None and o is not root and o.type in ('MESH', 'EMPTY')]: o.matrix_world = M @ o.matrix_world
    lo, hi = lo * k, hi * k; size = max(tall, 2 * max(abs(lo.x), abs(hi.x), abs(lo.y), abs(hi.y))) * 1.02; sun = sun_vec(el)
    # Turn the sky so its sun stands where sun_vec says
    # Blender's equirect: direction (x,y) -> u = atan2(y,-x)/2pi + .5, so the bright column az = atan2(y,-x)
    have = math.atan2(math.sin(az), -math.cos(az)); mapping.inputs['Rotation'].default_value[2] = have - want
    # Grass-coloured ground that lights the tree from below but is not photographed
    me = S.meshes.new('g'); me.from_pydata([(-90, -90, 0), (90, -90, 0), (90, 90, 0), (-90, 90, 0)], [], [(0, 1, 2, 3)]); g = S.objects.new('g', me); C.collection.objects.link(g); gm = S.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.09, .13, .035, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; me.materials.append(gm); g.visible_camera = False
    cam = S.objects.new('cam', S.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.data.clip_end = 600; C.collection.objects.link(cam); C.scene.camera = cam; mid = Vector((0, 0, size / 2)); up = math.radians(6)
    for v in ([0, 6] if TRY else range(12)):
        a = v / 12 * 2 * math.pi; aim(cam, mid, Vector((math.sin(a) * math.cos(up), -math.cos(a) * math.cos(up), math.sin(up))), size); shoot(f'{OUT}/{name}_{v:02d}.exr', 420 if TRY else 512)
    if not TRY: C.scene.cycles.samples = 16; aim(cam, mid, sun, size); shoot(f'{OUT}/{name}_sun.exr', 512)
    json.dump({'size': size, 'tall': tall, 'wide': max(hi.x - lo.x, hi.y - lo.y), 'sun': list(sun), 'el': el}, open(f'{OUT}/{name}.json', 'w')); print('DONE', name, round(time.time() - t0), 's', len(meshes), 'meshes; size', round(size, 1), 'sun elevation', round(math.degrees(el)))
