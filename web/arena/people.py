#!/usr/bin/env python3
"""Paint the people in the stands: small pictures of Romans in tunics and togas, seated and cheering.

  python3 web/arena/people.py      # after download_fighters.py; add numbers to draw only those, then `sheet` to join them; writes people_c.webp and people_n.webp

Each column is one person. Rows: sitting, sitting (moved), cheering, cheering (moved). The first sheet holds the colours;
the second the direction each point faces (red, green) and which parts are cloth to dye (blue).
"""
import math, os, random, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from PIL import Image  # noqa: E402
from poses import pose  # noqa: E402

OUT, SRC = HERE / "build", HERE.parent.parent / "downloads" / "fighters"
W, H, SPAN = 128, 192, 2.5  # pixels of one picture, and the metres it is tall
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene; S.render.engine = "CYCLES"; S.cycles.samples = 24; S.cycles.use_denoising = False; S.render.film_transparent = True; S.view_settings.view_transform = "Raw"; S.render.resolution_x, S.render.resolution_y = W * 2, H * 2; S.world = bpy.data.worlds.new("w"); S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"; S.render.image_settings.color_depth = "16"
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(cam); S.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = SPAN
VIEW = math.radians(-14)  # they are seen from the sand, so from a little below
D = Vector((0, -math.cos(VIEW), math.sin(VIEW))); cam.location = Vector((0, 0, SPAN / 2 - .1)) + D * 8; cam.rotation_euler = (-D).to_track_quat("-Z", "Y").to_euler()
BODIES = {"glad": ("gladiator_andywoodhead", ("Gladiator_213",)), "roman": ("roman_andywoodhead", ("Tunic_1", "New_eye", "New_eye_2", "New_arms", "New_legs", "New_head", "Boots")), "celt": ("celt_andywoodhead", ("Body", "Head", "Hands", "Belt", "Legs"))}
B = lambda n: rf"{n}_\d+"


def limbs(kind, rng, stand):
    """Directions of the limbs. The figure faces -y; its right side is -x."""
    w = {}; j = lambda v, a=.12: tuple(c + rng.uniform(-a, a) for c in v)
    if not stand:
        k = rng.uniform(.08, .3)
        for s, x in (("l", 1), ("r", -1)): w[B("thigh_" + s)] = (x * k, -1, rng.uniform(-.12, .04)); w[B("calf_" + s)] = (x * .04, rng.uniform(-.2, .25), -1)
        arms = {"lap": ((.25, -.35, -.9), (-.35, -.85, -.35)), "knee": ((.3, -.5, -.8), (.1, -.8, -.5)), "chin": ((.15, -.7, -.65), (-.3, -.35, .85)), "point": ((.35, -.85, .1), (.1, -1, .15)), "clap": ((.25, -.75, -.4), (-.75, -.6, .3)), "side": ((.45, .05, -.9), (.2, -.3, -.9))}
    else:
        for s, x in (("l", 1), ("r", -1)): w[B("thigh_" + s)] = (x * .1, -.03, -1); w[B("calf_" + s)] = (x * .04, .05, -1)
        arms = {"up": ((.45, -.2, .85), (.1, -.15, 1)), "wide": ((.85, -.15, .5), (.5, -.2, .85)), "fist": ((.5, -.35, .6), (-.15, -.35, .9)), "clap": ((.35, -.75, .1), (-.75, -.45, .5)), "down": ((.35, 0, -.95), (.2, -.35, -.9)), "cup": ((.55, -.5, .1), (-.75, -.2, .5))}
    for s, x in (("l", 1), ("r", -1)):
        a, b = arms[kind if isinstance(kind, str) else kind[x < 0]]; a, b = j(a), j(b); w[B("upperarm_" + s)] = (x * a[0], *a[1:]); w[B("lowerarm_" + s)] = (x * b[0], *b[1:])
    return w


def load(kind):
    f, parts = BODIES[kind]; old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=str(SRC / f"{f}.glb")); now = [o for o in bpy.data.objects if o not in old]
    arm = next(o for o in now if o.type == "ARMATURE"); skins = [o for o in now if o.type == "MESH" and o.data.materials and o.data.materials[0].name.split(".")[0] in parts]
    for o in now:
        if o.type == "MESH" and o not in skins: bpy.data.objects.remove(o)
    return arm, skins


def cloth(points, name, inflate, smooth, colour, folds, seed, voxel=.018):
    """Drape: solids made from groups of points, swollen, melted together, and creased."""
    bm = bmesh.new()
    for g in points:
        if len(g) < 5: continue
        b = bmesh.new(); vs = [b.verts.new(p) for p in g]; bmesh.ops.convex_hull(b, input=vs); [b.verts.remove(v) for v in list(b.verts) if not v.link_faces]; me = bpy.data.meshes.new("t"); b.to_mesh(me); b.free(); bm.from_mesh(me)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    m = o.modifiers.new("r", "REMESH"); m.mode = "VOXEL"; m.voxel_size = voxel; d = o.modifiers.new("i", "DISPLACE"); d.strength = inflate; d.mid_level = 0; q = o.modifiers.new("s", "SMOOTH"); q.iterations = smooth; q.factor = .5
    t = bpy.data.textures.new("folds", "WOOD"); t.wood_type = "BANDNOISE"; t.noise_scale = .3; t.turbulence = 5; e = bpy.data.objects.new("e", None); S.collection.objects.link(e); e.rotation_euler = folds; e.scale = (.22, .22, 1.3); e.location = (seed % 7 * .3, seed % 5 * .2, 0)
    f = o.modifiers.new("f", "DISPLACE"); f.texture = t; f.texture_coords = "OBJECT"; f.texture_coords_object = e; f.strength = .05; f.mid_level = .5; o.modifiers.new("s2", "SMOOTH").iterations = 3
    mat = bpy.data.materials.new("cloth"); mat["dye"] = 1; mat["colour"] = colour; me.materials.append(mat); return o


def flat(mat, what):
    """Replace a material by one that glows with the wanted value."""
    if not mat.use_nodes: mat.use_nodes = True
    nt = mat.node_tree; src = mat.get("source")
    if "tex" not in mat:
        im = None; p = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if p and p.inputs["Base Color"].links:
            q = [p.inputs["Base Color"]]
            while q and not im:
                for l in q.pop().links:
                    if l.from_node.type == "TEX_IMAGE": im = l.from_node.image
                    q += list(l.from_node.inputs)
        mat["tex"] = im.name if im else ""
    nt.nodes.clear(); out, em = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeEmission"); nt.links.new(em.outputs[0], out.inputs[0])
    if what == "colour":
        ao = nt.nodes.new("ShaderNodeAmbientOcclusion"); ao.inputs["Distance"].default_value = .35; ao.samples = 8; mul = nt.nodes.new("ShaderNodeMixRGB"); mul.blend_type = "MULTIPLY"; mul.inputs[0].default_value = .85; nt.links.new(ao.outputs["AO"], mul.inputs[2]); nt.links.new(mul.outputs[0], em.inputs[0])
        if mat["tex"]: t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images[mat["tex"]]; nt.links.new(t.outputs[0], mul.inputs[1])
        else: mul.inputs[1].default_value = (*mat.get("colour", (.8, .8, .8)), 1)
    else:
        g, v, ma, sep, com = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeVectorTransform"), nt.nodes.new("ShaderNodeVectorMath"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeCombineXYZ"); v.vector_type = "NORMAL"; v.convert_from, v.convert_to = "WORLD", "CAMERA"; ma.operation = "MULTIPLY_ADD"; ma.inputs[1].default_value = ma.inputs[2].default_value = (.5, .5, .5)
        nt.links.new(g.outputs["Normal"], v.inputs[0]); nt.links.new(v.outputs[0], ma.inputs[0]); nt.links.new(ma.outputs[0], sep.inputs[0]); nt.links.new(sep.outputs[0], com.inputs[0]); nt.links.new(sep.outputs[1], com.inputs[1]); com.inputs[2].default_value = mat.get("dye", 0); nt.links.new(com.outputs[0], em.inputs[0])


def shoot():
    out = []
    mats = {s.material for o in S.objects if o.type == "MESH" for s in o.material_slots if s.material}
    for what in ("colour", "normal"):
        for m in mats: flat(m, what)
        S.render.filepath = str(OUT / f"_p{os.getpid()}.png"); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(S.render.filepath, check_existing=False); im.colorspace_settings.name = "Non-Color"; px = np.empty(W * H * 16, np.float32); im.pixels.foreach_get(px); bpy.data.images.remove(im); px = px.reshape(H * 2, W * 2, 4)[::-1]; px = px.reshape(H, 2, W, 2, 4).mean((1, 3)); out.append(px)
    Path(S.render.filepath).unlink(); return out


def group(sk, dg, names):
    """Posed points that follow the given bones."""
    out = []
    for o in sk:
        idx = {g.index for g in o.vertex_groups if any(g.name.startswith(n) for n in names)}; e = o.evaluated_get(dg); me = e.to_mesh(); keep = [i for i, v in enumerate(o.data.vertices) if sum(g.weight for g in v.groups if g.group in idx) > .5]
        out += [e.matrix_world @ me.vertices[i].co for i in keep]; e.to_mesh_clear()
    return out


CAST = [  # body, dress, skin tint, hair, seated arms, standing arms
    ("roman", "tunic", (1, 1, 1), None, ("lap", "knee"), ("up", "up")), ("glad", "toga", (.95, .9, .85), (.10, .06, .035), ("knee", "point"), ("fist", "down")),
    ("celt", "own", (1, 1, 1), None, ("knee", "clap"), ("wide", "up")), ("glad", "tunic", (.62, .48, .4), (.02, .015, .012), ("clap", "clap"), ("clap", "clap")),
    ("roman", "toga", (.9, .85, .8), None, ("chin", "lap"), ("wide", "fist")), ("glad", "woman", (1.0, .95, .92), (.16, .08, .035), ("lap", "lap"), ("clap", "up")),
    ("glad", "robe", (.45, .33, .26), (.015, .012, .01), ("point", "knee"), ("fist", "fist")), ("roman", "robe", (1, .95, .9), None, ("side", "lap"), ("cup", "cup")),
    ("glad", "woman", (.8, .68, .58), (.03, .02, .015), ("clap", "lap"), ("wide", "wide")), ("glad", "toga", (1, .96, .94), (.42, .40, .38), ("chin", "knee"), ("down", "fist")),
    ("celt", "tunic", (1, 1, 1), None, ("lap", "point"), ("up", "wide")), ("glad", "tunic", (.98, .92, .88), (.24, .11, .04), ("knee", "side"), ("cup", "up")),
]
if __name__ == "__main__" and sys.argv[1:] != ["sheet"]:
    only = [int(x) for x in sys.argv[1].split(",")] if len(sys.argv) > 1 else range(len(CAST)); C, N = np.zeros((H * 4, W * 12, 4), np.float32), np.zeros((H * 4, W * 12, 4), np.float32)
    for i in only:
        kind, dress, tint, hair, sit, up = CAST[i]
        for j in range(4):
            for o in list(bpy.data.objects):
                if o is not cam: bpy.data.objects.remove(o)
            rng = random.Random(i * 10 + j); arm, sk = load(kind); arms = sit if j < 2 else up; arms = arms if j % 2 == 0 else ((arms[1], arms[0]) if arms[0] != arms[1] else arms)
            pose(arm, {**limbs(arms if j != 1 else arms[::1], rng, j > 1)}); dg = bpy.context.evaluated_depsgraph_get(); G = lambda *n: group(sk, dg, n)
            torso, tl, tr, cl, cr = G("spine_01", "spine_02", "spine_03", "clavicle"), G("thigh_l"), G("thigh_r"), G("calf_l"), G("calf_r"); ual, uar = G("upperarm_l"), G("upperarm_r"); hips = G("pelvis"); lal = G("lowerarm_l"); top = max(p.z for p in G("head")); low = min(p.z for p in G("foot", "ball"))
            mid = Vector([sum(p[k] for p in hips) / len(hips) for k in range(3)]); knee = lambda t: sorted(t, key=lambda p: (p - mid).length)[-len(t) // 4:]
            if dress != "own":
                base = {"tunic": (.78, .74, .68), "toga": (.86, .83, .77), "robe": (.8, .77, .7), "woman": (.8, .76, .72)}[dress]; w = sorted(torso, key=lambda p: p.z); n = len(w) // 5; bands = [w[k * n:(k + 2) * n] for k in range(4)]
                hem = [*(tl + tr)] if dress == "tunic" else [*(tl + tr + cl + cr)]
                if dress == "tunic" and j > 1: hem = [p for p in tl + tr if p.z > mid.z - .5]
                sleeves = [[p for p in g if (p - s).length < (.24 if dress == "tunic" else .4)] for g, s in ((ual, min(ual, key=lambda p: abs(p.x - mid.x))), (uar, min(uar, key=lambda p: abs(p.x - mid.x))))]
                cloth([*bands, hips + w[:n], hips + hem, *sleeves], "dress", .022, 5, base, (0, 0, 0), i + j)
                if dress == "toga":  # a second cloth over the left shoulder and arm, across the chest to the right hip
                    left = [p for p in torso if p.x > mid.x + .06]; belly = [p for p in torso + hips if p.z < mid.z + .3]
                    cloth([left + [p for p in ual if p.z > -9], ual + lal[: len(lal) // 2], belly + left[::3], belly + knee(tl)], "wrap", .05, 7, (.9, .87, .8), (0, .75, 0), i, .02)
            if hair:
                hd = G("head"); c = Vector([sum(p[k] for p in hd) / len(hd) for k in range(3)]); swell = lambda p: p + (p - c).normalized() * .012; h = cloth([[swell(p) for p in hd if p.z > c.z + .075], [swell(p) for p in hd if p.y > c.y + .015 and p.z > c.z - .07]], "hair", .008, 2, hair, (0, 0, 0), i, .012); h.data.materials[0]["dye"] = 0
                if dress == "woman": bpy.ops.mesh.primitive_uv_sphere_add(radius=.075, location=(c.x, c.y + .1, max(p.z for p in hd) - .0)); b = bpy.context.object; b.data.materials.append(h.data.materials[0])
            shift = Vector((-mid.x, 0, 0)) ; seat = min(p.z for p in hips) if j < 2 else low
            cam.location = Vector((mid.x, 0, SPAN / 2 - .12 + (low if j > 1 else seat - .47))) + D * 8 + Vector((0, mid.y, 0))
            c, n = shoot(); a = c[..., 3:]
            for img in (c, n): img[..., :3] = np.where(a > .01, img[..., :3] / np.maximum(a, .01), 0)
            skin = n[..., 2:3] < .5 * 1; c[..., :3] = np.where(skin, c[..., :3] * tint, c[..., :3]) if hair else c[..., :3] * tint if dress == "own" else np.where(skin, c[..., :3] * tint, c[..., :3])
            C[j * H:(j + 1) * H, i * W:(i + 1) * W], N[j * H:(j + 1) * H, i * W:(i + 1) * W] = c, n
        print("person", i, kind, dress, flush=True)
    np.savez_compressed(OUT / f"_people_{'_'.join(map(str, only))}.npz", C=C, N=N)


def sheet():
    """Put the finished columns together. Colour bleeds past the edges so that small sizes keep clean outlines."""
    C = N = None
    for f in sorted(OUT.glob("_people_*.npz")): d = np.load(f); C, N = (d["C"], d["N"]) if C is None else (np.where(d["C"].any((0, 2))[None, :, None], d["C"], C), np.where(d["C"].any((0, 2))[None, :, None], d["N"], N))
    for a, name, gamma in ((C, "people_c", True), (N, "people_n", False)):
        rgb, w = a[..., :3].copy(), (C[..., 3:] > .5).astype(np.float32)
        for _ in range(8):
            s, t = np.zeros_like(rgb), np.zeros_like(w)
            for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): s += np.roll(rgb * w, (dy, dx), (0, 1)); t += np.roll(w, (dy, dx), (0, 1))
            rgb = np.where(w > 0, rgb, s / np.maximum(t, 1)); w = np.where((w > 0) | (t > 0), 1, 0).astype(np.float32)
        rgb = rgb.clip(0, 1); rgb = np.where(rgb < .0031308, rgb * 12.92, 1.055 * np.maximum(rgb, 1e-6) ** (1 / 2.4) - .055) if gamma else rgb
        im = np.dstack([rgb, C[..., 3:]] if gamma else [rgb]); Image.fromarray((im.clip(0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f"{name}.webp", quality=88, method=6, exact=True)


if __name__ == "__main__" and len(sys.argv) < 2 or sys.argv[1:] == ["sheet"]: sheet(); [f.unlink() for f in OUT.glob("_people_*.npz")]
