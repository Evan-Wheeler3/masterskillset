#!/usr/bin/env python3
"""Shrubs and dry grass: a picture atlas for the distance (build/plants_c/_n.webp) and light meshes for close up (build/plants.bin)."""
import random
from pack import *
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

CELL, GRID = 512, 4
clear(); S = bpy.context.scene; S.render.engine = "CYCLES"; S.cycles.samples = 24; S.cycles.use_denoising = False; S.render.film_transparent = True
S.render.resolution_x = S.render.resolution_y = CELL; S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"; S.render.image_settings.color_depth = "16"
S.world = bpy.data.worlds.new("w"); cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(cam); S.camera = cam; cam.data.type = "ORTHO"
rng = random.Random(4)

def shade(mats, kind):
    """Swap every material for a flat one that shows its colour (darkened deep inside the plant) or its direction."""
    for m in mats:
        t = m.node_tree; N, L = t.nodes, t.links
        if "keep" not in m:
            b = next(n for n in N if n.type == "BSDF_PRINCIPLED"); c = b.inputs["Base Color"].links[0].from_socket; a = b.inputs["Alpha"].links
            m["keep"] = 1; r1 = N.new("NodeReroute"); r1.name = "C"; L.new(c, r1.inputs[0])
            if a: r2 = N.new("NodeReroute"); r2.name = "A"; L.new(a[0].from_socket, r2.inputs[0])
        out = next(n for n in N if n.type == "OUTPUT_MATERIAL"); e = N.new("ShaderNodeEmission"); mix = N.new("ShaderNodeMixShader"); tr = N.new("ShaderNodeBsdfTransparent")
        if kind == "c":
            ao = N.new("ShaderNodeAmbientOcclusion"); ao.inputs["Distance"].default_value = .35; ao.samples = 8; mr = N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = .42; L.new(ao.outputs["AO"], mr.inputs["Value"])
            mx = N.new("ShaderNodeVectorMath"); mx.operation = "MULTIPLY"; L.new(N["C"].outputs[0], mx.inputs[0]); L.new(mr.outputs[0], mx.inputs[1]); L.new(mx.outputs[0], e.inputs["Color"])
        else:
            g = N.new("ShaderNodeNewGeometry"); v = N.new("ShaderNodeVectorMath"); v.operation = "MULTIPLY_ADD"; v.inputs[1].default_value = v.inputs[2].default_value = (.5, .5, .5); L.new(g.outputs["Normal"], v.inputs[0]); L.new(v.outputs[0], e.inputs["Color"])
        if "A" in N: L.new(N["A"].outputs[0], mix.inputs[0])
        else: mix.inputs[0].default_value = 1
        L.new(tr.outputs[0], mix.inputs[1]); L.new(e.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], out.inputs["Surface"])

atlas = np.zeros((GRID * CELL, GRID * CELL, 4)); natl = np.zeros_like(atlas); cards = {}; cell = 0
def shoot(o, name, tint):
    global cell
    v = np.array([p.co for p in o.data.vertices]); h = v[:, 2].max(); w = 2 * np.abs(v[:, :2]).max(); size = max(h, w) * 1.04
    cam.data.ortho_scale = size; cells = []
    o.rotation_mode = "XYZ"
    for k in range(2):
        o.rotation_euler = (0, 0, k * math.pi / 2); cam.location = (0, -20, size / 2 - .01 * size); cam.rotation_euler = (math.pi / 2, 0, 0); x, y = cell % GRID * CELL, cell // GRID * CELL
        for kind, A in (("c", atlas), ("n", natl)):
            shade({m for m in o.data.materials}, kind); S.view_settings.view_transform = "Standard" if kind == "c" else "Raw"; f = f"/tmp/plant_{name}{k}{kind}.png"; S.render.filepath = f; bpy.ops.render.render(write_still=True)
            i = bpy.data.images.load(f); i.colorspace_settings.name = "Non-Color"; p = np.empty(CELL * CELL * 4, "f"); i.pixels.foreach_get(p); p = p.reshape(CELL, CELL, 4)[::-1].copy()
            if kind == "c": p[..., :3] = tint(p[..., :3])
            else: d = np.abs(p[..., 1] - .5) + .5; p = np.stack([p[..., 0], p[..., 2], d, p[..., 3]], -1)
            A[y:y + CELL, x:x + CELL] = p
        cells.append(cell); cell += 1
    cards[name] = {"cells": cells, "size": round(float(size), 3)}; print("card", name, size)

def dry(amount, target):
    """Drain the green out: move the colour toward a straw or dusty olive tone of the same brightness."""
    t = np.array(target)
    def f(c): l = (c @ np.array([.3, .59, .11]))[..., None]; return np.clip(c * (1 - amount) + t * l / (t @ np.array([.3, .59, .11])) * amount * 1.12, 0, 1)
    return f

def plant(aid, dead=False):
    """Load a plant and wire in its cut-out picture (and the dried colours, where the scan has them)."""
    o = load(aid); d = SRC / "models" / aid / "textures"; A = bpy.data.images.load(str(next(d.glob("*_alpha_2k*")))); A.colorspace_settings.name = "Non-Color"
    for m in {m for v in o.values() for m in v.data.materials}:
        N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
        if "leaves" in m.name or "twigs" in m.name or "grass" in m.name: i = N.new("ShaderNodeTexImage"); i.image = A; L.new(i.outputs["Color"], b.inputs["Alpha"])
        if dead: i = N.new("ShaderNodeTexImage"); i.image = bpy.data.images.load(str(next(d.glob("*_dry_diff_2k*")))); L.new(i.outputs["Color"], b.inputs["Base Color"])
    return o

def gather(parts, n, spread, scale, name, lean=.25):
    out = []
    for _ in range(n):
        p = rng.choice(parts); c = p.copy(); c.data = p.data.copy(); S.collection.objects.link(c); r, a = spread * math.sqrt(rng.random()), rng.random() * 7
        c.data.transform(Matrix.Translation((r * math.cos(a), r * math.sin(a), 0)) @ Matrix.Rotation(lean * r / max(spread, 1e-6), 4, Vector((-math.sin(a), math.cos(a), 0))) @ Matrix.Rotation(rng.random() * 7, 4, "Z") @ Matrix.Scale(scale * rng.uniform(.75, 1.2), 4)); out.append(c)
    return join(out, name)

def centre(o): b = np.array([v.co for v in o.data.vertices]); o.data.transform(Matrix.Translation((-(b[:, 0].min() + b[:, 0].max()) / 2, -(b[:, 1].min() + b[:, 1].max()) / 2, 0))); return o
P = Pack("plants")

def thin(o, target):
    """Keep the branches (simplified) and a random share of the leaves, each a little larger."""
    me = o.data; n = len(me.vertices); e = np.empty(len(me.edges) * 2, "i"); me.edges.foreach_get("vertices", e); e = e.reshape(-1, 2)
    _, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), directed=False); size = np.bincount(lab); leaf = size < 60
    leaves = np.flatnonzero(leaf); ntri = tris(o); keep = min(1, target * .8 / ntri); rs = np.random.RandomState(1); stay = np.ones(len(size), bool); stay[leaves] = rs.rand(len(leaves)) < keep
    co = np.empty(n * 3, "f"); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3); cen = np.stack([np.bincount(lab, co[:, k]) for k in range(3)], 1) / size[:, None]
    big = min(2.4, .85 / math.sqrt(keep)) if keep < 1 else 1; f = np.where(leaf[lab], big, 1)[:, None]; co = cen[lab] + (co - cen[lab]) * f; me.vertices.foreach_set("co", co.ravel())
    import bmesh; b = bmesh.new(); b.from_mesh(me); b.verts.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.verts[i] for i in np.flatnonzero(~stay[lab])], context="VERTS"); b.to_mesh(me); b.free(); me.update(); return reduce(o, target)

straw = (.80, .64, .40); olive = (.52, .50, .33)
o = plant("wild_rooibos_bush"); o = {k[-1]: centre(v) for k, v in o.items()}
for v in o.values(): v.hide_render = True
def solo(x, name, tint): x.hide_render = False; shoot(x, name, tint); x.hide_render = True
bush1 = gather([o["a"], o["b"], o["c"]], 7, .42, 1.25, "bush1", .5); solo(bush1, "bush1", dry(.75, (.62, .50, .33)))
bush2 = gather([o["b"], o["c"], o["d"]], 9, .3, 1.0, "bush2", .6); solo(bush2, "bush2", dry(.8, (.66, .55, .38)))
nm = {m.name: m.name.replace("wild_rooibos_bush", "rooibos") for m in bush1.data.materials}
P.mesh("bush1", [thin(bush1, 15000)], nm); P.mesh("bush2", [thin(bush2, 9000)], nm)
s = {k.split("_")[2]: centre(v) for k, v in plant("searsia_lucida").items()}
for v in s.values(): v.hide_render = True
nm = {m.name: m.name.replace("searsia_lucida", "searsia") for v in s.values() for m in v.data.materials}
for k, n in (("a", "shrub1"), ("c", "shrub2"), ("e", "shrub3")): solo(s[k], n, dry(.72, olive)); P.mesh(n, [thin(s[k], 15000 if k != "e" else 8000)], nm)
g = {k.replace("grass_medium_01_", "").replace("_LOD0", ""): centre(v) for k, v in plant("grass_medium_01", True).items()}
for v in g.values(): v.hide_render = True
tall, mid = [g["tall_a"], g["tall_b"], g["tall_c"]], [g["mid_a"], g["mid_b"], g["mid_c"], g["tall_c"]]
solo(gather(tall, 26, .22, 1.5, "g1", .55), "grass1", dry(.6, straw)); solo(gather(tall + mid, 18, .3, 1.25, "g2", .5), "grass2", dry(.6, (.74, .60, .40))); solo(gather(mid, 14, .28, 1.0, "g3", .4), "grass3", dry(.6, (.70, .60, .42)))
P.j["cards"] = cards; P.j["grid"] = GRID; P.save()

def bleed(A):
    """Spread the colours past the outline so shrunken versions have no dark rim."""
    from scipy.ndimage import distance_transform_edt
    for y in range(GRID):
        for x in range(GRID):
            c = A[y * CELL:(y + 1) * CELL, x * CELL:(x + 1) * CELL]; m = c[..., 3] < .3
            if not m.all(): i = distance_transform_edt(m, return_distances=False, return_indices=True); c[..., :3] = c[..., :3][tuple(i)]
    return Image.fromarray((np.clip(A, 0, 1) * 255).astype("u1"), "RGBA")
c = bleed(atlas); c.save("/tmp/plants_c.png"); c.save(OUT / "plants_c.webp", quality=86, method=6, exact=True); natl[..., 3] = natl[..., 3]; bleed(natl).convert("RGB").save(OUT / "plants_n.webp", quality=84, method=6)

def leafy(aid, out, tint, size=1024):
    d = SRC / "models" / aid / "textures"; p = np.asarray(Image.open(next(d.glob(f"{aid}_diff*"))).convert("RGB").resize((size, size), Image.LANCZOS), float) / 255
    im = Image.fromarray((tint(p) * 255).astype("u1")); im.putalpha(Image.open(next(d.glob("*_alpha_2k*"))).convert("L").resize((size, size), Image.LANCZOS)); im.save(OUT / f"{out}.webp", quality=82, method=6, exact=True)
leafy("wild_rooibos_bush", "rooibos", dry(.75, (.62, .50, .33))); leafy("searsia_lucida", "searsia", dry(.72, olive))
