"""Point the limbs of a rigged figure along given directions. Used for the statues and the people in the stands."""
import re
import bpy
from mathutils import Matrix, Vector


def aim(arm, bone, way):
    """Point a bone, from its own joint to the next one, along a direction in the scene."""
    p = arm.pose.bones[bone]; m = arm.matrix_world @ p.matrix; tip = max(p.children, key=lambda c: (c.head - p.head).length) if p.children else None; now = ((arm.matrix_world.to_3x3() @ (tip.head - p.head)) if tip else m.to_3x3() @ Vector((0, 1, 0))).normalized(); q = now.rotation_difference(Vector(way).normalized()).to_matrix().to_4x4(); t = Matrix.Translation(m.translation)
    p.matrix = arm.matrix_world.inverted() @ t @ q @ t.inverted() @ m; bpy.context.view_layer.update()


def pose(arm, ways):
    names = {b.name.lower().replace("def-", ""): b.name for b in arm.pose.bones}
    for k, w in (ways or {}).items():
        n = next((v for c, v in names.items() if re.fullmatch(k, c)), None)
        if n: aim(arm, n, w)
        else: print("no bone", k, list(names)[:60])
