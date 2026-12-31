"""usage: render.py SHOT [--frames a:b] [--w 1600] [--spp 20] [--out dir] [--step n]"""
import sys,os,time,argparse
import bpy
from lib import *; import shots
p=argparse.ArgumentParser(); p.add_argument('shot'); p.add_argument('--frames',default=''); p.add_argument('--w',type=int,default=1600); p.add_argument('--spp',type=int,default=20); p.add_argument('--out',required=True); p.add_argument('--list',default=''); p.add_argument('--png',action='store_true'); p.add_argument('--threads',type=int,default=1)
a=p.parse_args()
def setup(w,spp,threads,png,aspect=2.39):
    s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.samples=spp; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    try: c.denoising_quality='BALANCED'; c.denoising_prefilter='FAST'
    except Exception as e: print(e)
    c.max_bounces=5; c.diffuse_bounces=1; c.glossy_bounces=2; c.transmission_bounces=2; c.transparent_max_bounces=12; c.volume_bounces=0; c.caustics_reflective=False; c.caustics_refractive=False
    c.sample_clamp_indirect=4; c.sample_clamp_direct=30; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.adaptive_min_samples=8; c.use_light_tree=False; c.use_auto_tile=False
    s.render.use_persistent_data=True; s.render.threads_mode='FIXED'; s.render.threads=threads; s.render.resolution_x=w; s.render.resolution_y=int(round(w/aspect/2)*2); s.render.film_transparent=False
    im=s.render.image_settings
    if png: im.file_format='PNG'
    else: im.file_format='OPEN_EXR'; im.color_mode='RGB'; im.color_depth='16'; im.exr_codec='DWAA'
if __name__=='__main__':
    S=shots.SHOTS[a.shot]; reset(); t0=time.time(); up=S['setup'](); setup(a.w,a.spp,a.threads,a.png,S.get('aspect',2.39)); print('setup',time.time()-t0,flush=True)
    n=int(round(S['dur']*S['fps'])); fr=range(n)
    if a.frames: x,y=a.frames.split(':'); fr=range(int(x),min(int(y),n))
    if a.list: fr=[min(int(float(q)*n),n-1) for q in a.list.split(',')]
    d=os.path.join(a.out,a.shot); os.makedirs(d,exist_ok=True)
    for i in fr:
        f=os.path.join(d,f'{i:04d}.'+('png' if a.png else 'exr'))
        if os.path.exists(f) and os.path.getsize(f)>1000 and not a.list: continue
        bpy.context.scene.cycles.seed=i; t0=time.time(); up(i/S['fps']); bpy.context.scene.render.filepath=f+'.tmp'; bpy.context.scene.render.use_file_extension=False
        bpy.ops.render.render(write_still=True); os.replace(f+'.tmp',f); print(a.shot,i,round(time.time()-t0,2),flush=True)
