#!/usr/bin/env python3
"""Dress and pose the six customers and turn them into pictures: build/customers.webp (columns: people; rows: waiting, pleased, fed up).

  python3 assets/download_fighters.py
  for i in 0 1 2 3 4 5; do python3 web/forge/customers.py $i; done; python3 web/forge/customers.py sheet

The bodies are "Roman", "Celt" and "Gladiator" by Andy Woodhead (CC BY 4.0, adapted). Clothes and hats are made here.
"""
import math, random, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent; WHAT = sys.argv[1]; LOOK = "--look" in sys.argv; sys.argv = sys.argv[:1]
sys.path.insert(0, str(HERE.parent / "arena"))
import numpy as np  # noqa: E402
OUT = HERE / "build"; W, H = 432, 480
if WHAT == "sheet":
    from PIL import Image
    im = Image.new("RGBA", (W * 6, H * 3))
    for i in range(6):
        for j in range(3): im.paste(Image.open(OUT / f"_customer_{i}{j}.png"), (i * W, j * H))
    im.save(OUT / "customers.webp", quality=88, method=6, alpha_quality=90)
    import json
    info = json.loads((OUT / "scene.json").read_text()); info["bytes"]["customers.webp"] = (OUT / "customers.webp").stat().st_size; (OUT / "scene.json").write_text(json.dumps(info)); sys.exit()
import people as P  # noqa: E402
import bpy, bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
S, B = P.S, P.B
CAST = [  # body, skin tint, tunic, roughness of the cloth, hair, beard, hat, extras
    dict(body="celt", skin=(.95, .97, .97), tunic=(.10, .17, .07), over=(.16, .085, .04), hat=None),                                                  # woodcutter
    dict(body="roman", skin=(1.05, .98, .95), tunic=(.62, .55, .42), apron=(.15, .085, .045), hat="coif", hatc=(.55, .5, .42)),                    # innkeeper
    dict(body="glad", skin=(.80, .80, .80), tunic=(.05, .075, .12), hood=(.045, .07, .13), beard=(.06, .035, .02), hat=None),                    # traveller
    dict(body="roman", skin=(.72, .56, .46), tunic=(.33, .035, .03), mail=True, hat="kettle"),                                                  # guard captain
    dict(body="glad", skin=(.86, .85, .85), tunic=(.36, .22, .09), over=(.19, .16, .12), beard=(.42, .40, .37), hair=(.42, .40, .37), hat="straw"),  # farmer
    dict(body="glad", skin=(.34, .27, .23), tunic=(.17, .035, .13), fur=(.12, .07, .04), chain=True, beard=(.012, .01, .009), hat="beret", hatc=(.16, .03, .12)),  # merchant
]
POSES = [  # upper arm and lower arm of the left and right side (x is outward), and how far the head turns
    (((.26, -.02, -.95), (-.10, -.55, -.75)), ((.24, .0, -.95), (.02, -.35, -.9)), .06), (((.42, -.45, -.62), (-.1, -.62, .75)), ((.66, -.22, -.42), (-.12, -.28, .95)), -.10), (((.62, .22, -.72), (-.72, -.42, -.42)), ((.62, .22, -.72), (-.72, -.42, -.42)), .30)]
me = CAST[int(WHAT)]


def principled(mat, colour, rough=.85, metal=0., weave=0., noise=.10, scale=60):
    mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear(); N = nt.nodes.new; out, b, tc = N("ShaderNodeOutputMaterial"), N("ShaderNodeBsdfPrincipled"), N("ShaderNodeTexCoord"); nt.links.new(b.outputs[0], out.inputs[0]); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    n = N("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 9; n.inputs["Detail"].default_value = 9; nt.links.new(tc.outputs["Object"], n.inputs["Vector"]); r = N("ShaderNodeMapRange"); r.inputs[1].default_value, r.inputs[2].default_value = .3, .7; r.inputs[3].default_value, r.inputs[4].default_value = 1 - noise * 1.6, 1 + noise; nt.links.new(n.outputs[0], r.inputs[0])
    m = N("ShaderNodeVectorMath"); m.operation = "SCALE"; m.inputs[0].default_value = colour; nt.links.new(r.outputs[0], m.inputs["Scale"]); nt.links.new(m.outputs[0], b.inputs["Base Color"])
    if weave: w = N("ShaderNodeTexVoronoi" if metal else "ShaderNodeTexNoise"); w.inputs["Scale"].default_value = scale; nt.links.new(tc.outputs["Object"], w.inputs["Vector"]); k = N("ShaderNodeBump"); k.inputs["Strength"].default_value = weave; k.inputs["Distance"].default_value = .004; nt.links.new(w.outputs[0], k.inputs["Height"]); nt.links.new(k.outputs[0], b.inputs["Normal"])
    if not metal: b.inputs["Sheen Weight"].default_value = .25
    return mat


def plain(name, *a, **k): return principled(bpy.data.materials.new(name), *a, **k)


def lathe(name, prof, at, mat, tilt=0, sx=1., sy=1., wobble=0.):
    bm = bmesh.new(); n = 56; rows = [[bm.verts.new(((r * (1 + wobble * math.sin(k * .9 + r * 30))) * math.cos(k / n * math.tau) * sx, r * math.sin(k / n * math.tau) * sy, z + wobble * r * math.sin(k * .55))) for k in range(n)] for r, z in prof]
    for a, b in zip(rows, rows[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new(name, m); S.collection.objects.link(o); o.location = at; o.rotation_euler = (tilt, 0, 0); m.materials.append(mat); [setattr(p, "use_smooth", True) for p in m.polygons]; return o


def clean(img):
    """Take the blue war paint off: fill it from the skin around it."""
    w, h = img.size; a = np.empty(w * h * 4, np.float32); img.pixels.foreach_get(a); a = a.reshape(h, w, 4); c = a[..., :3]; paint = np.clip((c[..., 2] - c[..., 0] * .80) * 14, 0, 1)
    from scipy.ndimage import gaussian_filter as g, maximum_filter
    paint = np.clip(g(maximum_filter(paint, 7), 2) * 1.6, 0, 1); k = 1 - np.clip(paint * 3, 0, 1); lum = c.mean(-1); fill = np.zeros_like(c); wsum = np.zeros((h, w))
    for s in (6, 20, 60): q = g(k, s) + 1e-5; f = np.stack([g(c[..., i] * k, s) / q for i in range(3)], -1); take = np.clip(q * 6, 0, 1) * (1 - wsum); fill += f * take[..., None]; wsum += take
    detail = np.clip(1 + (lum - g(lum, 5)) * 1.2, .8, 1.2)[..., None]; a[..., :3] = c * (1 - paint[..., None]) + fill / np.maximum(wsum, .05)[..., None] * detail * paint[..., None]; img.pixels.foreach_set(a.ravel()); img.update()


def skin(mat, tint, paint):
    nt = mat.node_tree; b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"); s = b.inputs["Base Color"]
    if not s.links: return
    q, im = [s], None
    while q and not im:
        for l in q.pop().links:
            if l.from_node.type == "TEX_IMAGE": im = l.from_node.image
            q += list(l.from_node.inputs)
    if paint and im and not im.get("clean"): clean(im); im["clean"] = 1
    src = s.links[0].from_socket; m = nt.nodes.new("ShaderNodeVectorMath"); m.operation = "MULTIPLY"; m.inputs[1].default_value = tint; nt.links.new(src, m.inputs[0]); nt.links.new(m.outputs[0], s); b.inputs["Subsurface Weight"].default_value = .12; b.inputs["Subsurface Radius"].default_value = (.02, .007, .004); b.inputs["Metallic"].default_value = 0
    for l in list(b.inputs["Metallic"].links): nt.links.remove(l)


def cloth(points, name, inflate, smooth, colour, folds=(0, 0, 0), voxel=.011, fold=.022, **mat):
    points = [g[::max(1, len(g) // 1500)] for g in points]
    o = P.cloth(points, name, inflate, smooth, colour, folds, int(WHAT) + 1, voxel); o.modifiers["f"].strength = fold; principled(o.data.materials[0], colour, **{"weave": .35, **mat}); o.modifiers.new("ss", "SUBSURF").render_levels = 1
    dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); [setattr(p, "use_smooth", True) for p in m.polygons]; o.modifiers.clear(); o.data = m; return o


def person(j):
    for o in list(bpy.data.objects):
        if o is not P.cam: bpy.data.objects.remove(o)
    arm, sk = P.load(me["body"]); (la, ra, turn) = POSES[j]; w = {}
    for s, x, a in (("l", 1, la), ("r", -1, ra)): w[B("upperarm_" + s)] = (x * a[0][0], *a[0][1:]); w[B("lowerarm_" + s)] = (x * a[1][0], *a[1][1:]); w[B("thigh_" + s)] = (x * .1, 0, -1); w[B("calf_" + s)] = (x * .03, .03, -1)
    P.pose(arm, w); hb = next(b for b in arm.pose.bones if b.name.startswith("head")); M = arm.matrix_world; at = M @ hb.head; T = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation([.02, -.10, .06][j], 4, "X") @ Matrix.Translation(-at); hb.matrix = M.inverted() @ T @ M @ hb.matrix; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); G = lambda *n: P.group(sk, dg, n)
    for o in sk:
        for s in o.material_slots:
            n = s.material.name.split(".")[0]
            if n in ("Tunic_1", "Belt"): o.hide_render = True
            elif n != "Legs" and "eye" not in n: skin(s.material, me["skin"], me["body"] == "celt")
    head, torso, hips = G("head"), G("spine_01", "spine_02", "spine_03", "clavicle"), G("pelvis"); arms = [(G("upperarm_" + s, "upperarm_twist_01_" + s), G("lowerarm_" + s, "lowerarm_twist_01_" + s)) for s in "lr"]; thighs = G("thigh_l") + G("thigh_r"); neck = G("neck")
    c = Vector([(min(p[k] for p in head) + max(p[k] for p in head)) / 2 for k in range(3)]); top = max(p.z for p in head); k = (top - min(p.z for p in head)) / .25; ring = [p for p in head if abs(p.z - (c.z + .06 * k)) < .02 * k]; rx, ry = [(max(p[a] for p in ring) - min(p[a] for p in ring)) / 2 for a in (0, 1)]
    mid = sum(hips, Vector()) / len(hips); z = sorted(torso, key=lambda p: p.z); n = len(z) // 6; bands = [z[i * n:(i + 2) * n] for i in range(5)]; throat = min(p.z for p in head) - .015 * k; bands = [[p for p in b if p.z < throat] for b in bands]; waist = hips + z[:n]
    sleeves = []
    for (u, l), s in zip(arms, "lr"):
        P_ = lambda b: arm.matrix_world @ next(x for x in arm.pose.bones if x.name.startswith(b + "_" + s)).head
        sh, el, wr = P_("upperarm"), P_("lowerarm"), P_("hand"); by_ = lambda g, f: sorted(g, key=lambda p: (p - sh).length)[:max(12, int(len(g) * f))]; near = by_(torso, .10); low = by_(u, .25); along = (wr - el).normalized()
        sleeves += [near + low, u, [p for p in u if (p - el).length < .07 * k] + [p for p in l if (p - el).length < .08 * k], [p for p in l if (p - el).dot(along) < (wr - el).length * .86]]
    cloth([*bands, waist, hips + thighs, *sleeves], "tunic", .012 * k, 6, me["tunic"], fold=.024)
    by = mid.z + .10 * k; belt = [p for p in torso + hips if abs(p.z - by) < .05 * k]; bx, bd = [(max(p[a] for p in belt) - min(p[a] for p in belt)) / 2 + .036 * k for a in (0, 1)]; bc = [(max(p[a] for p in belt) + min(p[a] for p in belt)) / 2 for a in (0, 1)]
    if "apron" in me: bx = bx * .94; bd = bd * .9
    lathe("belt", [(1, -.028 * k), (1.03, -.024 * k), (1.03, .024 * k), (1, .028 * k)], (*bc, by), plain("leather", (.09, .045, .022), .55, weave=.5), 0, bx, bd); bpy.ops.mesh.primitive_torus_add(major_radius=.032 * k, minor_radius=.006 * k, location=(bc[0], bc[1] - bd * (1.05 if "apron" not in me else .6), by), rotation=(math.pi / 2, 0, 0)); bpy.context.object.data.materials.append(plain("brass", (.8, .5, .16), .3, 1))
    if "over" in me: cloth([*bands[1:], waist, hips + thighs, bands[4]], "jerkin", .038 * k, 5, me["over"], fold=.012, rough=.6, weave=.6, scale=25); [bpy.data.objects.remove(o) for o in []]
    if "apron" in me: f = [p for p in torso + hips + thighs if p.y < mid.y + .0 * k and abs(p.x - mid.x) < .125 * k and p.z < mid.z + .42 * k]; a = cloth([f], "apron", .040 * k, 5, me["apron"], fold=.016)
    if "mail" in me: steel_ = cloth([*sleeves, *[[p for p in b if p.z > throat - .10 * k] for b in bands[3:]]], "mail", .024 * k, 4, (.34, .34, .36), fold=.006, rough=.38, metal=.9, weave=1., scale=190, noise=.2)
    if "fur" in me: up = [p for p in torso if p.z > throat - .13 * k]; o = cloth([[p for p in up if s * (p.x - mid.x) > -.03 * k and (p.y > mid.y - .02 or p.z > throat - .07 * k)] for s in (1, -1)], "fur", .045 * k, 4, me["fur"], fold=.03, rough=1., weave=1., scale=120, noise=.5)
    if "chain" in me:
        gold = plain("gold", (.9, .58, .16), .25, 1)
        for i in range(27): t = (i / 26 - .5) * 2; x = mid.x + t * .125 * k; zz = throat - .06 * k - .19 * k * (1 - t * t); near = min((p for p in torso if abs(p.x - x) < .03 * k and abs(p.z - zz) < .04 * k), key=lambda p: p.y, default=None); bpy.ops.mesh.primitive_torus_add(major_radius=.011 * k, minor_radius=.0035 * k, location=(x, (near.y if near else mid.y - .12) - .062 * k, zz), rotation=(math.pi / 2 + (i % 2) * .9, 0, t)); bpy.context.object.data.materials.append(gold)
    grow = lambda p, a: p + (p - c).normalized() * a * k; turned = Matrix.Rotation(-turn, 3, "Z"); L = lambda p: turned @ (p - c)
    if "hair" in me: cloth([[grow(p, .006) for p in head if L(p).z > .055 * k and L(p).y > -.08 * k], [grow(p, .012) for p in head if L(p).y > .005 * k and L(p).z > -.08 * k]], "hair", .006 * k, 2, me["hair"], voxel=.008, fold=.014, rough=.6, weave=1., scale=90)
    if "beard" in me: cloth([[grow(p, .010) for p in head if L(p).z < -.052 * k and L(p).y < -.015 * k and L(p).z > -.115 * k], [grow(p, .004) for p in head if -.09 * k < L(p).z < .0 and abs(L(p).x) > .052 * k and L(p).y < .02 * k and L(p).x > 0], [grow(p, .004) for p in head if -.09 * k < L(p).z < .0 and abs(L(p).x) > .052 * k and L(p).y < .02 * k and L(p).x < 0]], "beard", .004 * k, 2, me["beard"], voxel=.007, fold=.012, rough=.65, weave=1., scale=90)
    if "hood" in me:
        cloth([[grow(p, .02) for p in head if L(p).z > .06 * k and L(p).y > -.07 * k], [grow(p, .024) for p in head if L(p).y > .0]], "hood", .012 * k, 5, me["hood"], fold=.02)
        cloth([[p for p in torso if p.z > throat - .16 * k and s * (p.x - mid.x) > -.05 * k] for s in (1, -1)] + [[p for p in arms[i][0] if p.z > throat - .20 * k] for i in (0, 1)] + [[grow(p, .02) for p in head if L(p).z < -.02 * k and L(p).y > .02 * k] + [p for p in torso if p.z > throat - .06 * k and p.y > mid.y]], "cape", .040 * k, 6, me["hood"], fold=.03)
    hat, hz = me["hat"], c.z + .062 * k; spot = Vector((sum(p.x for p in ring) / len(ring), (max(p.y for p in ring) + min(p.y for p in ring)) / 2, hz)); rise = top - hz + .012 * k; sx, sy = rx / rx, ry / rx; R = rx + .014 * k; o = None
    if hat == "straw": o = lathe("hat", [(R * 2.15, -.028 * k), (R * 2.16, -.022 * k), (R * 1.5, .004 * k), (R * 1.06, .012 * k), (R * 1.02, .05 * k), (R * .86, rise + .012 * k), (R * .5, rise + .032 * k), (.001, rise + .035 * k)], spot, plain("straw", (.52, .36, .14), .9, weave=1., scale=75), -.10, sx, sy, .012); lathe("band", [(R * 1.07, .014 * k), (R * 1.055, .04 * k)], spot, plain("band", (.16, .05, .03)), -.10, sx, sy)
    if hat == "kettle": o = lathe("hat", [(R * 1.62, -.026 * k), (R * 1.63, -.020 * k), (R * 1.12, .004 * k), (R * 1.08, .03 * k), (R * .97, rise * .62), (R * .66, rise + .008 * k), (R * .3, rise + .034 * k), (.001, rise + .040 * k)], spot, plain("iron", (.42, .42, .44), .32, 1, weave=.25, scale=14, noise=.3), -.04, sx, sy)
    if hat == "beret": o = lathe("hat", [(R * 1.02, -.012 * k), (R * 1.05, .02 * k), (R * 1.5, .038 * k), (R * 1.56, .062 * k), (R * 1.2, .098 * k), (.001, .112 * k)], spot, plain("velvet", me["hatc"], .95, weave=.4), .05, sx, sy, .02); o.rotation_euler = (.04, .16, 0); bpy.ops.mesh.primitive_uv_sphere_add(radius=.016 * k, location=spot + Vector((-R * .55, -ry - .022 * k, .012 * k))); bpy.context.object.data.materials.append(plain("jewel", (.9, .6, .2), .2, 1))
    if hat == "coif": cloth([[grow(p, .006) for p in head if L(p).z > .050 * k and L(p).y > -.085 * k], [grow(p, .008) for p in head if L(p).y > .012 * k and L(p).z > -.06 * k]], "coif", .007 * k, 3, me["hatc"], voxel=.008, fold=.008)
    return k, top, mid, throat


S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"; S.view_settings.exposure = .35; S.cycles.samples = 20 if LOOK else 44; S.cycles.use_denoising = True; S.render.film_transparent = True; S.render.resolution_x, S.render.resolution_y = W, H; S.render.image_settings.color_depth = "8"; S.cycles.max_bounces = 5
S.world.use_nodes = True; S.world.node_tree.nodes["Background"].inputs[0].default_value = (.16, .13, .11, 1)
for j in range(3):
    k, top, mid, throat = person(j); u = k * 1.0; ref = throat + .27 * k  # people are framed by the size of their heads, so all six match
    for e, col, loc, size in ((50, (1, .72, .48), (1.5, -2.1, .15), .7), (120, (.70, .84, 1), (-.9, 1.7, .5), 1.2), (90, (.70, .84, 1), (1.3, 1.6, .2), 1.0), (40, (1, .93, .85), (-1.1, -2.4, .7), 1.0)):
        l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA")); l.data.energy = e * u * u; l.data.color = col; l.data.size = size * u; l.location = Vector((mid.x, mid.y, throat)) + Vector(loc) * u; l.rotation_euler = (Vector((mid.x, mid.y, throat - .05)) - l.location).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(l)
    cam = P.cam; cam.data.type = "PERSP"; tall = 1.12 * u; d = 2.6 * u; cam.data.sensor_fit = "VERTICAL"; cam.data.sensor_height = 24; cam.data.lens = 24 * d / tall; cam.location = (mid.x, mid.y - d, ref - .02); cam.rotation_euler = (math.pi / 2, 0, 0); cam.data.shift_y = -(tall / 2 - .12 * u) / tall
    S.render.filepath = str(OUT / f"_customer_{WHAT}{j}.png"); bpy.ops.render.render(write_still=True); print("customer", WHAT, j, flush=True)
    if LOOK and "--one" in sys.argv: break
