"""bake.py <draft|full>: path-traced irradiance -> bake/*.npy"""
import sys,os,time,math,numpy as np,bpy;import scene
full=sys.argv[1]=='full';os.makedirs('bake',exist_ok=True);RES=2048;T0=time.time()
c=scene.make(RES);S=bpy.context.scene;S.cycles.max_bounces=8;S.cycles.diffuse_bounces=6;S.cycles.transparent_max_bounces=16;S.cycles.sample_clamp_indirect=6;S.cycles.use_denoising=False;S.render.bake.margin=6;S.render.bake.use_clear=True;S.cycles.use_adaptive_sampling=False
b=c['basis'].nodes['b'];r2,r3,r6=math.sqrt(2),math.sqrt(3),math.sqrt(6)
def basis(v):
    for i in range(3): b.inputs[i].default_value=v[i]
B3=[(r2/r3,0,1/r3),(-1/r6,1/r2,1/r3),(-1/r6,-1/r2,1/r3)]
def select(o):
    for q in S.objects: q.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
def size(n):
    im=c['img']
    if im.size[0]!=n:
        im.scale(n,n)
def tex(name,mode,pas,n,spp,bv=(0,0,1)):
    if os.path.exists(f'bake/{name}.npy'): return
    scene.light(c,mode);basis(bv);select(c['oa']);size(n);S.cycles.samples=spp;bpy.ops.object.bake(type='DIFFUSE',pass_filter=pas,target='IMAGE_TEXTURES')
    a=np.empty(n*n*4,'f');c['img'].pixels.foreach_get(a);np.save(f'bake/{name}.npy',a.reshape(n,n,4)[...,:3].astype('f'));print(name,round(time.time()-T0),'s mean',a.mean(),flush=True)
def vert(name,o,mode,pas,spp):
    if os.path.exists(f'bake/{name}.npy'): return
    scene.light(c,mode);select(o);m=o.data
    if 'bk' not in m.color_attributes: m.color_attributes.new('bk','FLOAT_COLOR','POINT')
    m.color_attributes.active_color=m.color_attributes['bk'];S.cycles.samples=spp;bpy.ops.object.bake(type='DIFFUSE',pass_filter=pas,target='VERTEX_COLORS')
    a=np.empty(len(m.vertices)*4,'f');m.color_attributes['bk'].data.foreach_get('color',a);np.save(f'bake/{name}.npy',a.reshape(-1,3,4)[...,:3].mean(1));print(name,round(time.time()-T0),'s mean',a.mean(),flush=True)
k=1 if full else .12
for o,n in((c['op'],'books'),(c['pr'],'props')):
    vert(n+'_ind',o,'day',{'INDIRECT'},int(40*k));vert(n+'_sky',o,'sky',{'DIRECT'},int(24*k));vert(n+'_night',o,'night',{'DIRECT','INDIRECT'},int(40*k))
if 'verts' not in sys.argv:
    tex('ind','day',{'INDIRECT'},RES,int(64*k));tex('sky','sky',{'DIRECT'},RES,int(32*k));tex('night','night',{'DIRECT','INDIRECT'},RES,int(28*k))
    for i in range(3): tex(f'ind{i}','day',{'INDIRECT'},RES//2,int(24*k),B3[i]);tex(f'sky{i}','sky',{'DIRECT'},RES//2,int(24*k),B3[i]);tex(f'night{i}','night',{'DIRECT','INDIRECT'},RES//2,int(20*k),B3[i])
print('all done',round(time.time()-T0))
