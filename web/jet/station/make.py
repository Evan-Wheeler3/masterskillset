"""Builds the station in Blender (pip install bpy), lights it with ray-traced light, and writes what the game loads.
   make.py <folder with downloads> <work folder> <out folder> hangar|hull [look x y z tx ty tz fov | bake size samples | pano]"""
import sys, os, json, struct, importlib, numpy as np, bpy
from math import *
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
src, work, out, what, job, *arg = sys.argv[1:]
G2B = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # game axes to Blender's
S = bpy.context.scene; [bpy.data.objects.remove(o) for o in list(bpy.data.objects)]
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.threads_mode = 'AUTO'; S.cycles.max_bounces = 6; S.cycles.diffuse_bounces = 5; S.cycles.sample_clamp_indirect = 6; S.view_settings.view_transform = 'AgX'
mod = importlib.import_module(what); K = mod.build(); P, N, T, M, F = K.arrays()
if what == 'hull': P[M[:, 7] == 90] += [0, 108, -18]
# ---- scanned props, thinned out and set down
if what == 'hangar':
    for i, (name, keep, places) in enumerate(mod.PROPS):
        cache = f'{work}/prop_{name}.npz'
        if not os.path.exists(cache):
            before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{src}/mod/{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in before]; ms = [o for o in new if o.type == 'MESH']; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in ms]; bpy.context.view_layer.objects.active = ms[0]
            if len(ms) > 1: bpy.ops.object.join()
            o = bpy.context.view_layer.objects.active; o.data.calc_loop_triangles(); n = len(o.data.loop_triangles); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, keep / n); d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d).to_mesh(); e.calc_loop_triangles(); W = np.array(o.matrix_world); L = len(e.loops); vi = np.zeros(L, int); e.loops.foreach_get('vertex_index', vi); co = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ W[:3, :3].T + W[:3, 3]; nn = np.zeros(L * 3); e.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3) @ np.linalg.inv(W[:3, :3]); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; uv = np.zeros(L * 2); e.uv_layers.active.data.foreach_get('uv', uv); tr = np.array([t.loops[:] for t in e.loop_triangles])
            q = co[vi] @ G2B; q[:, [0, 2]] -= (q[:, [0, 2]].max(0) + q[:, [0, 2]].min(0)) / 2; q[:, 1] -= q[:, 1].min(); q *= json.load(open(f'{src}/mod.json'))[name]['dimensions'][2] / 1000 / q[:, 1].max(); np.savez(cache, p=q, n=nn @ G2B, uv=uv.reshape(-1, 2), f=tr); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o not in before]
        Z = np.load(cache); uv = Z['uv'].copy(); uv = np.clip(uv - np.floor(uv.min(0) + 1e-4), .001, .999); uv[:, 1] = 1 - uv[:, 1]; uv = (uv + [i % 4 % 2, i % 4 // 2]) / 2
        for x, y, z, a in places: R = yaw(a); F = np.concatenate([F, Z['f'] + len(P)]); P = np.concatenate([P, Z['p'] @ R.T + [x, y, z]]); N = np.concatenate([N, Z['n'] @ R.T]); T = np.concatenate([T, uv]); M = np.concatenate([M, np.tile((9 + i // 4, .735, .735, .735, .1, 1, 0, 0, 1e6 + len(P), 0), (len(uv), 1))])
print('corners', len(P), 'triangles', len(F))
F = F[np.argsort(M[F[:, 0], 7], kind='stable')]
hid = f'{work}/hidden_{what}.npy'
if os.path.exists(hid): h = np.load(hid); F = F[~h]; print('hidden', int(h.sum()), 'left', len(F))
me = bpy.data.meshes.new('m'); me.vertices.add(len(P)); me.vertices.foreach_set('co', (P @ G2B.T).ravel()); me.loops.add(len(F) * 3); me.loops.foreach_set('vertex_index', F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, len(F) * 3, 3)); me.update(); FL = F.ravel()
me.normals_split_custom_set((N @ G2B.T)[FL].tolist())
uv = me.uv_layers.new(name='map'); t = T[FL].copy(); t[:, 1] = 1 - t[:, 1]; uv.data.foreach_set('uv', t.ravel())
lin = lambda c: np.where(c < .04, c / 12.92, ((c + .055) / 1.055) ** 2.4)
col = me.color_attributes.new('tint', 'FLOAT_COLOR', 'CORNER'); c = np.ones((len(FL), 4)); c[:, :3] = lin(M[FL, 1:4]); col.data.foreach_set('color', c.ravel())
for n, k in (('metal', 4), ('rough', 5), ('glow', 6)): a = me.attributes.new(n, 'FLOAT', 'FACE'); a.data.foreach_set('value', M[F[:, 0], k])
lay = M[F[:, 0], 0].astype(int); glow = M[F[:, 0], 6] > 0; idx = np.where(glow, 12, lay)
bake = job in ('bake',)
for i in range(13):
    m = bpy.data.materials.new(str(i)); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); O = nt.nodes.new('ShaderNodeOutputMaterial'); at = lambda n: (lambda a: (setattr(a, 'attribute_name', n), a)[1])(nt.nodes.new('ShaderNodeAttribute')); link = nt.links.new
    if i == 12: e = nt.nodes.new('ShaderNodeEmission'); link(at('tint').outputs['Color'], e.inputs[0]); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = .0 if bake else 1.; link(at('glow').outputs['Fac'], mu.inputs[0]); link(mu.outputs[0], e.inputs[1]); link(e.outputs[0], O.inputs[0])
    else:
        b = nt.nodes.new('ShaderNodeBsdfPrincipled'); link(b.outputs[0], O.inputs[0]); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.clamp_result = False; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(f'{work}/a{i}.png'); um = nt.nodes.new('ShaderNodeUVMap'); um.uv_map = 'map'; link(um.outputs[0], tx.inputs[0]); tw = nt.nodes.new('ShaderNodeVectorMath'); tw.operation = 'SCALE'; tw.inputs[3].default_value = 2.; link(at('tint').outputs['Color'], tw.inputs[0]); link(tx.outputs[0], mx.inputs[6]); link(tw.outputs[0], mx.inputs[7]); link(mx.outputs[2], b.inputs['Base Color'])
        if not bake: link(at('metal').outputs['Fac'], b.inputs['Metallic']); nx = nt.nodes.new('ShaderNodeTexImage'); nx.image = bpy.data.images.load(f'{work}/n{i}.png'); nx.image.colorspace_settings.name = 'Non-Color'; link(um.outputs[0], nx.inputs[0]); sp = nt.nodes.new('ShaderNodeSeparateColor'); link(nx.outputs[0], sp.inputs[0]); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; link(sp.outputs[2], mu.inputs[0]); link(at('rough').outputs['Fac'], mu.inputs[1]); link(mu.outputs[0], b.inputs['Roughness']); cb = nt.nodes.new('ShaderNodeCombineColor'); link(sp.outputs[0], cb.inputs[0]); link(sp.outputs[1], cb.inputs[1]); cb.inputs[2].default_value = .95; nm = nt.nodes.new('ShaderNodeNormalMap'); nm.uv_map = 'map'; link(cb.outputs[0], nm.inputs[1]); link(nm.outputs[0], b.inputs['Normal'])
    me.materials.append(m)
me.polygons.foreach_set('material_index', idx); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.update(); ob = bpy.data.objects.new('m', me); S.collection.objects.link(ob)
for p, sz, d, c, w in getattr(mod, 'LIGHTS', []):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = sz; l.color = c; l.energy = w; o = bpy.data.objects.new('l', l); o.location = G2B @ V(*p); z = -unit(G2B @ V(*d)); u = V(0, 0, 1) if abs(z[2]) < .9 else V(0, 1, 0); x = unit(np.cross(u, z)); R = np.stack([x, np.cross(z, x), z], 1)
    from mathutils import Matrix
    W = np.eye(4); W[:3, :3] = R; W[:3, 3] = o.location; o.matrix_world = Matrix(W.tolist()); S.collection.objects.link(o)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 1, 1, 1) if what == 'hull' and bake else (.002, .003, .006, 1); bg.inputs[1].default_value = 1
def camera(p, look=None, fov=60):
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); S.collection.objects.link(o); S.camera = o; p = G2B @ V(*p); o.location = p
    if look is not None: z = unit(p - G2B @ V(*look)); x = unit(np.cross(V(0, 0, 1), z)); from mathutils import Matrix; W = np.eye(4); W[:3, :3] = np.stack([x, np.cross(z, x), z], 1); W[:3, 3] = p; o.matrix_world = Matrix(W.tolist())
    c.angle = radians(fov); c.clip_end = 5000; return o
def render(path, w, h, spp, fmt='PNG'): S.render.resolution_x, S.render.resolution_y = w, h; S.cycles.samples = spp; S.cycles.use_denoising = True; S.render.image_settings.file_format = fmt; S.render.filepath = path; bpy.ops.render.render(write_still=True)
if job == 'look':
    if what == 'hull': s = bpy.data.lights.new('s', 'SUN'); s.energy = 6; s.angle = .009; o = bpy.data.objects.new('s', s); o.rotation_euler = (.9, .3, .6); S.collection.objects.link(o); bg.inputs[0].default_value = (.03, .05, .10, 1)
    a = list(map(float, arg[:7])); camera(a[:3], a[3:6], a[6]); render(arg[7], 960, 540, int(arg[8]) if len(arg) > 8 else 24)
def soft(p, top): return (np.clip(np.sqrt(np.clip(p, 0, None) / top), 0, 1) * 255 + .5).astype('uint8')
if job == 'pano':  # what a mirror in the middle of the bay would see
    from PIL import Image
    c = camera((0, 6.5, 3), (0, 6.5, -40)); c.data.type = 'PANO'; c.data.panorama_type = 'EQUIRECTANGULAR'; render(f'{work}/hall.exr', 1024, 512, int(arg[0]), 'OPEN_EXR'); im = bpy.data.images.load(f'{work}/hall.exr'); p = np.zeros(1024 * 512 * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(512, 1024, 4)[::-1, :, :3]; Image.fromarray(soft(p, 16)).save(f'{out}/hall.webp', quality=88, method=6); print('pano', p.mean(), p.max())
if job == 'bake':
    from PIL import Image; import gzip, time
    size, spp = int(arg[0]), int(arg[1]); t0 = time.time(); uvf = f'{work}/uv_{what}.npy'; l2 = me.uv_layers.new(name='light'); me.uv_layers.active = l2; bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    from unfold import unfold; L2 = unfold(P, F, M[:, 8], size, M[:, 9]); np.save(f'{work}/chart_{what}.npy', np.load('/dev/shm/chart.npy')); print('unwrapped', round(time.time() - t0)); q = L2.copy(); q[:, 1] = 1 - q[:, 1]; me.uv_layers['light'].data.foreach_set('uv', q.astype(np.float32).ravel()); me.update()
    im = bpy.data.images.new('light', size, size, float_buffer=True); me.uv_layers.active = me.uv_layers['light']
    for m in me.materials: x = m.node_tree.nodes.new('ShaderNodeTexImage'); x.image = im; m.node_tree.nodes.active = x
    S.cycles.samples = spp; S.cycles.use_denoising = True; b = S.render.bake; b.use_pass_direct = b.use_pass_indirect = True; b.use_pass_color = False; b.margin = 4; b.margin_type = 'EXTEND'; bpy.ops.object.bake(type='DIFFUSE'); print('baked', round(time.time() - t0)); p = np.zeros(size * size * 4, np.float32); im.pixels.foreach_get(p); p = p.reshape(size, size, 4)[::-1, :, :3]; np.save(f'{work}/light_{what}.npy', p.astype(np.float16)); np.savez(f'{work}/mesh_{what}.npz', P=P, N=N, T=T, M=M, F=F, L=L2)
    if len(arg) > 2:  # first pass: what gets no light at all can never be seen
        from unfold import unfold; t = L2.reshape(-1, 3, 2); lit = M[F[:, 0], 6] > 0; g = p.max(2)
        for w in np.random.default_rng(3).dirichlet((1, 1, 1), 60).tolist() + [[1/3] * 3, [.9, .05, .05], [.05, .9, .05], [.05, .05, .9]]: q = np.clip((t * np.array(w)[None, :, None]).sum(1) * size, 0, size - 1).astype(int); lit |= g[q[:, 1], q[:, 0]] > 2e-4
        c = np.load('/dev/shm/chart.npy'); n = np.bincount(c, lit); n = n[c] == 0; np.save(hid, n); print('dark', int(n.sum()), 'of', len(F))
