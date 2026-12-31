#!/usr/bin/env python3
"""The rifle and everything that can be fitted to it. Writes build/arms.bin/.json and the rifle's pictures.

The rifle is Poly Haven's scanned-quality bolt action; the attachments are built here, on the same measurements.
Work space: x forward, y left, z up, metres. The saved space is the game's: z forward, y up, origin where the right hand grips.
"""
import sys
from pack import *
import bmesh
ORIGIN = Vector((-.315, 0, -.012)); BORE = .0518
TO = Matrix(((0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))) @ Matrix.Translation(-ORIGIN)
clear(); P = Pack("arms"); MAT = {}
COL = {"black": (.032, .033, .036), "steel": (.10, .10, .105), "tan": (.36, .28, .18), "rubber": (.018, .018, .018), "brass": (.55, .38, .14), "olive": (.13, .14, .085), "cloth": (.30, .25, .17), "white": (.75, .75, .72), "glass": (.05, .02, .08), "lens": (.02, .05, .05), "red": (.5, .05, .03)}
def mat(n):
    if n not in MAT: MAT[n] = bpy.data.materials.new(n); MAT[n].diffuse_color = (*COL[n], 1)
    return MAT[n]
def obj(b, m, sharp=.55):
    bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); me = bpy.data.meshes.new("a"); b.to_mesh(me); b.free(); me.materials.append(mat(m)); me.shade_smooth(); me.set_sharp_from_angle(angle=sharp); o = bpy.data.objects.new("a", me); bpy.context.collection.objects.link(o); return o
def lathe(pts, m, x=0, z=BORE, y=0, seg=32, knurl=None, turn=None):
    """Spin (x, radius) pairs round the bore. knurl = (from, to, depth) cuts grooves into that stretch."""
    b = bmesh.new(); rings = []
    if knurl: seg = 48
    for px, r in pts:
        ring = []
        for i in range(seg):
            a = i / seg * 2 * math.pi; q = r - (knurl[2] if knurl and knurl[0] <= px <= knurl[1] and i % 4 < 2 else 0); ring.append(b.verts.new((px, math.cos(a) * q, math.sin(a) * q)))
        rings.append(ring)
    for p, q in zip(rings, rings[1:]):
        for i in range(seg): b.faces.new([p[i], p[(i + 1) % seg], q[(i + 1) % seg], q[i]])
    for ring in (rings[0], rings[-1]):
        if (ring[0].co.yz.length) > 1e-4: b.faces.new(ring)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-6)
    if turn: b.transform(Matrix.Rotation(turn[0], 4, turn[1]))
    b.transform(Matrix.Translation((x, y, z))); return obj(b, m)
def box(c, s, m, bev=.002, turn=None, taper=None):
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1)
    for v in b.verts:
        k = taper if taper and v.co.x > 0 else 1; v.co = Vector((v.co.x * s[0], v.co.y * s[1] * k, v.co.z * s[2] * k))
    bmesh.ops.bevel(b, geom=b.edges[:], offset=bev, segments=3, affect="EDGES", profile=.6)
    if turn: b.transform(Matrix.Rotation(turn[0], 4, turn[1]))
    b.transform(Matrix.Translation(c)); return obj(b, m)
def save(n, objs, view=True):
    o = join(objs, n); o.data.transform(TO); P.mesh(n, [o]); o.data.transform(TO.inverted()); KEEP[n] = o; return o
KEEP = {}
# ---- the rifle itself
r = load("bolt_action_rifle_7_62")
nm = {"bolt_action_rifle_7_62": "rifle", "bolt_action_rifle_7_62_accesories": "gear", "bolt_action_rifle_7_62_accesories_glass": "glass"}
for k, n in (("", "rifle"), ("_trigger", "trigger"), ("_bolt_a", "bolt_std"), ("_bolt_b", "bolt_fast"), ("_scope", "scope_pu"), ("_wrap", "wrap_cloth"), ("_bullet_54mm", "round")):
    o = r["bolt_action_rifle_7_62" + k]; o.data.transform(TO); P.mesh(n, [o], nm); o.data.transform(TO.inverted()); KEEP[n] = o
# bolt handle of the fast bolt: a long bent arm with a big round knob
# ---- scopes
def mounts(xs, cz, r, m="black"):
    out = [box((sum(xs) / len(xs), 0, .0715), (max(xs) - min(xs) + .07, .022, .009), m, .0012)]
    for i in range(int((max(xs) - min(xs) + .06) / .0095)): out.append(box((min(xs) - .028 + i * .0095, 0, .0775), (.0052, .0215, .0036), m, .0006))
    for x in xs:
        out += [lathe([(-.010, r + .0005), (-.010, r + .0045), (.010, r + .0045), (.010, r + .0005)], m, x, cz), box((x, 0, (cz + .072) / 2 - .003), (.019, .02, cz - .072 - r + .008), m, .0015), box((x, 0, cz + r + .004), (.019, .012, .004), m, .001)]
        for q in (-1, 1):
            for w in (-1, 1): out.append(lathe([(-.0028, .0022), (.0028, .0022)], "steel", x + w * .006, cz + .001, q * (r + .0055), 10, turn=(math.pi / 2, "Y")))
        out.append(lathe([(-.013, .005), (-.011, .0062), (.011, .0062), (.013, .005)], "steel", x, .073, 0, 6, turn=(math.pi / 2, "Z")))
    return out
def turret(x, cz, r, h, rad, m="black"): return [lathe([(r - .004, rad * .8), (r + .003, rad * .8), (r + .004, rad), (r + h * .35, rad), (r + h * .36, rad * .93), (r + h * .4, rad * .93), (r + h * .42, rad), (r + h, rad), (r + h + .001, rad * .9), (r + h + .001, .0001)], m, x, cz, 0, knurl=(r + h * .42, r + h, .0009), turn=(t, ax)) for t, ax in ((-math.pi / 2, "Y"),)] + [side(x, cz, r, h * .8, rad * .92, m, q) for q in (-1, 1)]
def side(x, cz, r, h, rad, m, q): return lathe([(r - .004, rad * .8), (r + .003, rad * .8), (r + .004, rad), (r + h * .4, rad), (r + h * .42, rad * .93), (r + h * .48, rad), (r + h, rad), (r + h + .001, rad * .9), (r + h + .001, .0001)], m, x, cz, 0, knurl=(r + h * .48, r + h, .0009), turn=(q * math.pi / 2, "Z"))
def scope(n, m, cz, tube, obj_r, eye_r, x0, x1, bell, eyel, tx, th, trad, xs, shade=0):
    prof = [(x0, eye_r * .86), (x0, eye_r), (x0 + .004, eye_r + .0006), (x0 + eyel * .45, eye_r), (x0 + eyel * .47, eye_r * .95), (x0 + eyel * .55, eye_r * .95), (x0 + eyel * .57, eye_r * 1.03), (x0 + eyel * .93, eye_r * 1.03), (x0 + eyel * .95, eye_r * .94), (x0 + eyel, eye_r * .9), (x0 + eyel + .022, tube)]
    o = [lathe(prof, m, 0, cz, knurl=(x0 + eyel * .57, x0 + eyel * .93, .0011)), lathe([(x0 + eyel + .02, tube), (tx - .019, tube), (tx - .017, tube + .0035), (tx + .017, tube + .0035), (tx + .019, tube), (x1 - bell - .035, tube), (x1 - bell - .004, obj_r * .97), (x1 - bell, obj_r), (x1 - .012, obj_r), (x1 - .011, obj_r * 1.04), (x1, obj_r * 1.04), (x1, obj_r * .93), (x1 - .006, obj_r * .92)], m, 0, cz)] + turret(tx, cz, tube + .003, th, trad, m) + mounts(xs, cz, tube, m)
    o += [lathe([(x1 - .007, obj_r * .925), (x1 - .004, obj_r * .5), (x1 - .003, .0001)], "glass", 0, cz), lathe([(x0 + .003, .0001), (x0 + .002, eye_r * .5), (x0 + .004, eye_r * .87)], "lens", 0, cz)]
    if shade: o.append(lathe([(x1 - .004, obj_r * 1.0), (x1 - .002, obj_r * 1.06), (x1 + shade, obj_r * 1.06), (x1 + shade, obj_r * .98), (x1, obj_r * .97)], m, 0, cz))
    return o
a = scope("s", "black", .112, .015, .0235, .0205, -.345, -.03, .05, .075, -.182, .02, .0135, (-.222, -.142)); save("scope_mid", a)
a = scope("s", "tan", .122, .017, .032, .0225, -.375, .035, .075, .085, -.175, .028, .0165, (-.228, -.125)); a += [lathe([(-.30, .0235), (-.30, .037), (-.293, .037), (-.293, .0235)], "black", 0, .122, seg=12)] if 0 else []; save("scope_long", a)
hc = [lathe([(-.004, .0255), (.028, .0255), (.028, .0238), (-.004, .0238)], "black", -.03, .112)]; hc += [box((-.006, i * .0062, .112), (.018, .0009, 2 * math.sqrt(max(0, .0235 ** 2 - (i * .0062) ** 2))), "black", .0002) for i in range(-3, 4)] + [box((-.006, 0, .112 + i * .0062), (.018, 2 * math.sqrt(max(0, .0235 ** 2 - (i * .0062) ** 2)), .0009), "black", .0002) for i in range(-3, 4)]; save("hood_mid", hc)
hc = [lathe([(-.004, .0345), (.06, .0345), (.06, .032), (-.004, .032)], "tan", .035, .122)]; hc += [box((.07, i * .0066, .122), (.02, .0009, 2 * math.sqrt(max(0, .032 ** 2 - (i * .0066) ** 2))), "black", .0002) for i in range(-4, 5)] + [box((.07, 0, .122 + i * .0066), (.02, 2 * math.sqrt(max(0, .032 ** 2 - (i * .0066) ** 2)), .0009), "black", .0002) for i in range(-4, 5)]; save("hood_long", hc)
save("hood_pu", [lathe([(-.158, .0145), (-.122, .0145), (-.122, .0132), (-.158, .0132)], "black", 0, .0835), ] + [box((-.128, i * .0045, .0835), (.01, .0008, 2 * math.sqrt(.0132 ** 2 - (i * .0045) ** 2)), "black", .0002) for i in (-2, -1, 0, 1, 2)])
# ---- barrels (sleeves over the factory one, in front of the wood)
B0 = .4975
save("barrel_heavy", [lathe([(B0 - .001, .0128), (B0 + .02, .0128), (.60, .0122), (.602, .0105), (.602, .004)], "steel", seg=36)] + [box((.552, .0118 * math.cos(t), BORE + .0118 * math.sin(t)), (.085, .0032, .0032), "black", .001, (t, "X")) for t in np.arange(6) / 6 * 2 * math.pi])
save("barrel_long", [lathe([(B0 - .001, .0112), (.585, .0106), (.69, .0095), (.7, .0095), (.7015, .0085), (.7015, .004)], "steel")] + [box((.62, .0098 * math.cos(t), BORE + .0098 * math.sin(t)), (.12, .003, .003), "black", .001, (t, "X")) for t in np.arange(6) / 6 * 2 * math.pi])
# ---- muzzle devices (x = 0 at the crown)
def br(): 
    o = [lathe([(-.022, .0105), (-.022, .0125), (-.004, .0125), (0, .0145), (.058, .0145), (.061, .0125), (.061, .0042)], "black")]
    for i in range(3): o += [box((.010 + i * .017, 0, BORE), (.009, .031, .0125), "rubber", .001)]
    return o
save("muzzle_brake", br())
def can(m): return [lathe([(-.03, .0115), (-.03, .0175), (-.024, .0205), (.13, .0205), (.133, .0195), (.137, .0195), (.14, .0205), (.158, .0205), (.163, .0185), (.163, .0045)], m, knurl=(-.024, -.0239, .001))] + [lathe([(-.012 + 0, .0209), (-.004, .0209)], "steel")]
save("muzzle_can", can("black"))
rs = np.random.RandomState(2)
def wrapc():
    o = can("black")
    for i in range(7): x = -.018 + i * .023; o.append(lathe([(-.013, .0212), (-.011, .0232 + .001 * (i % 2)), (0, .0238), (.011, .0232), (.013, .0212)], "cloth" if i % 3 else "olive", x, turn=(.0, "Z"))); o[-1].data.transform(Matrix.Translation((x, 0, BORE)) @ Matrix.Rotation(.2 * (1 if i % 2 else -.6), 4, "Z") @ Matrix.Translation((-x, 0, -BORE)))
    return o
save("muzzle_wrapped", wrapc())
# ---- under the stock
save("bipod_base", [box((.43, 0, .021), (.05, .024, .014), "black", .003), lathe([(-.018, .006), (.018, .006)], "steel", .43, .012, turn=(math.pi / 2, "Z"))])
def leg(q):
    o = [lathe([(0, .0062), (.11, .0062), (.112, .0075), (.124, .0075), (.126, .0046), (.205, .0046), (.206, .0085), (.216, .0095), (.222, .008), (.222, .0001)], "black", 0, 0, turn=(math.pi / 2, "Y"))]; o[0].data.materials[0] = mat("black")
    j = o[0]; j.data.transform(Matrix.Translation((.43, q * .012, .012)) @ Matrix.Rotation(q * .36, 4, "X")); return j
save("bipod_legs", [leg(1), leg(-1)])
save("monopod", [box((-.545, 0, -.082), (.05, .02, .012), "black", .003), lathe([(0, .008), (.055, .008), (.056, .011), (.068, .011), (.069, .006), (.1, .006), (.101, .014), (.108, .014), (.108, .0001)], "black", -.545, -.082, turn=(math.pi / 2, "Y"))])
# ---- stock fittings
save("cheek", [box((-.485, 0, .034), (.155, .036, .034), "black", .012, (-.09, "Y")), box((-.445, 0, .002), (.018, .046, .075), "cloth", .004, (-.1, "Y")), box((-.525, 0, -.01), (.018, .046, .095), "cloth", .004, (-.1, "Y"))])
save("pad", [box((-.642, 0, -.043), (.024, .044, .137), "rubber", .009, (.085, "Y"))] + [box((-.642, 0, -.085 + i * .02), (.027, .0445, .003), "black", .001, (.085, "Y")) for i in range(5)])
# ---- magazine
save("mag_ten", [box((-.2, 0, -.066), (.074, .0225, .07), "black", .004, (.03, "Y"))] + [box((-.225 + i * .025, 0, -.066), (.006, .0245, .055), "steel", .002, (.03, "Y")) for i in range(3)] + [box((-.2, 0, -.103), (.08, .027, .007), "black", .002, (.03, "Y"))])
P.j["bore"] = [0, round(BORE - ORIGIN.z, 4), 0]; P.j["muzzle"] = round(.596 - ORIGIN.x, 4); P.j["colours"] = COL
P.save()
d = SRC / "models/bolt_action_rifle_7_62/textures"
for k, n, s in (("bolt_action_rifle_7_62", "rifle", 2048), ("bolt_action_rifle_7_62_accesories", "gear", 1024)):
    picture(d / f"{k}_diff_2k.jpg", n + "_c", s, 82); picture(d / f"{k}_nor_gl_2k.jpg", n + "_n", s, 84); picture(d / f"{k}_arm_2k.jpg", n + "_r", s // 2, 80)
if "preview" in sys.argv:
    S = bpy.context.scene; S.render.engine = "CYCLES"; S.cycles.samples = 32; S.render.resolution_x, S.render.resolution_y = 1800, 1100; S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True; e = S.world.node_tree.nodes.new("ShaderNodeTexEnvironment"); e.image = bpy.data.images.load(str(SRC / "sky/rustig_koppie_puresky.hdr")); S.world.node_tree.links.new(e.outputs[0], S.world.node_tree.nodes["Background"].inputs[0]); S.view_settings.exposure = 1
    for n, m in MAT.items(): m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = (*COL[n], 1); b.inputs["Metallic"].default_value = .7 if n in ("steel", "brass", "black") else 0; b.inputs["Roughness"].default_value = .05 if n in ("glass", "lens") else .4
    for o in bpy.data.objects: o.hide_render = True
    def rig(items, dz, end=.596):
        for n in items: o = KEEP[n].copy(); o.hide_render = False; S.collection.objects.link(o); o.matrix_world = Matrix.Translation(((end if n.startswith("muzzle") else 0), 0, dz))
    base = ["rifle", "trigger"]; rig(base + ["bolt_std", "scope_pu", "wrap_cloth"], .3); rig(base + ["bolt_std", "scope_mid", "hood_mid", "barrel_heavy", "muzzle_brake", "bipod_base", "bipod_legs", "pad", "mag_ten"], 0, .602); rig(base + ["bolt_std", "scope_long", "hood_long", "barrel_long", "muzzle_wrapped", "cheek", "pad", "bipod_base", "bipod_legs", "monopod", "mag_ten"], -.36, .70)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(cam); S.camera = cam; cam.location = (.45, -2.3, .35); cam.rotation_euler = ((Vector((.08, 0, -.03)) - cam.location).to_track_quat("-Z", "Y").to_euler()); cam.data.lens = 52; S.render.filepath = "/tmp/arms.png"; bpy.ops.render.render(write_still=True)
