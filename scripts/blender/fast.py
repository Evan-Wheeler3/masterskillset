"""Blender render settings that suit a machine without a graphics card. Taken from film/render.py, which drew The Long Low Tide.

    import sys; sys.path.append('scripts/blender'); import fast
    fast.setup(width=1920, height=1080)                 # final
    fast.setup(width=1920, height=1080, draft=True)     # half size, few samples: for timing and framing
    fast.frames(update, range(0, 240), 'out/frames')    # update(frame) poses the scene; finished frames are skipped, so a stopped render resumes
    python3 scripts/blender/fast.py                     # test: draws a small scene with Blender's own settings and with these
"""
import os, time
import bpy


def setup(width=1920, height=1080, samples=24, draft=False, threads=0, glass=False, seed=0):
    s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; c = s.cycles; k = 2 if draft else 1
    c.device = 'CPU'; c.samples = max(6, samples // 3) if draft else samples; c.seed = seed
    c.use_adaptive_sampling = True; c.adaptive_threshold = .06 if draft else .03; c.adaptive_min_samples = min(8, c.samples)
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.max_bounces = 8 if glass else 5; c.diffuse_bounces = 2; c.glossy_bounces = 3 if glass else 2; c.transmission_bounces = 6 if glass else 2
    c.transparent_max_bounces = 12; c.volume_bounces = 0; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4
    r.use_persistent_data = True    # keeps the scene in memory between frames
    r.resolution_x, r.resolution_y, r.resolution_percentage = width // k, height // k, 100
    r.image_settings.file_format = 'PNG'
    if threads: r.threads_mode, r.threads = 'FIXED', threads
    return s


def frames(update, which, out):
    os.makedirs(out, exist_ok=True); s = bpy.context.scene; took = []
    for f in which:
        path = os.path.join(out, f'{f:05d}.png')
        if os.path.exists(path): continue
        t = time.time(); update(f); s.render.use_file_extension = False; s.render.filepath = path + '.part'
        bpy.ops.render.render(write_still=True); os.replace(path + '.part', path); took.append(time.time() - t)
        print(f'frame {f}: {took[-1]:.1f} s', flush=True)
    return took


def _test():
    import math, tempfile
    import numpy as np

    def scene():
        bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .45, .7, 1)
        def mat(c, rough=.6):
            m = bpy.data.materials.new('m'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; return m
        bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.data.materials.append(mat((.5, .5, .52)))
        for i in range(12): bpy.ops.mesh.primitive_monkey_add(size=1.3, location=(i % 4 * 2 - 3, i // 4 * 2 - 1, .8)); o = bpy.context.object; o.rotation_euler = (-.4, 0, i); m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 2; o.data.materials.append(mat((.8, .2 + i * .05, .1), .15 + i * .05))
        bpy.ops.object.light_add(type='AREA', location=(4, -4, 6)); l = bpy.context.object; l.data.energy = 700; l.data.size = 2; l.rotation_euler = (.75, 0, .78)
        bpy.ops.object.camera_add(location=(0, -9, 5), rotation=(math.radians(62), 0, 0)); s.camera = bpy.context.object; return s

    def draw(s, name):
        s.render.image_settings.file_format = 'PNG'; s.render.use_file_extension = True; s.render.filepath = os.path.join(d, name); t = time.time(); bpy.ops.render.render(write_still=True); t = time.time() - t
        i = bpy.data.images.load(s.render.filepath + '.png'); a = np.empty(len(i.pixels), 'f'); i.pixels.foreach_get(a); return t, a.reshape(i.size[1], i.size[0], 4)[..., :3]
    d = tempfile.mkdtemp(); size = (480, 270)
    s = scene(); s.render.engine = 'CYCLES'; s.cycles.samples = 256; s.cycles.use_denoising = True; s.render.resolution_x, s.render.resolution_y = size; slow, a = draw(s, 'plain')
    setup(*size); quick, b = draw(s, 'fast'); err = float(np.sqrt(np.mean((a - b) ** 2)))
    print(f'256 samples: {slow:.1f} s. These settings: {quick:.1f} s, {slow / quick:.1f} times faster. Average difference {err * 100:.1f} % of full brightness. Pictures in {d}')
    assert quick < slow / 2 and err < .03


if __name__ == '__main__': _test()
