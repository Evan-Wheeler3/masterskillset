"""Pose the rigged suit leaning on a wall and save it as a static, restyled mesh (astro.blend)."""
import bpy,math,sys,os
HERE=os.path.dirname(os.path.abspath(__file__)); DL=os.path.join(HERE,'../../assets/downloads/moon_city/')
from mathutils import Vector as V,Matrix,Quaternion as Q
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=DL+'glb/anim.glb')
sc=bpy.context.scene
arm=[o for o in sc.objects if o.type=='ARMATURE'][0]
arm.animation_data_clear()
for p in arm.pose.bones: p.matrix_basis.identity()
upd=bpy.context.view_layer.update; upd()
B={p.name.split('.')[0]:p for p in arm.pose.bones}
W=arm.matrix_world.copy(); WR=W.to_quaternion()
def pos(n): return W@B[n].head
def spin(n,q):                       # rotate a bone (and its children) about its head, in world axes
    p=B[n]; m=W@p.matrix; h=m.translation.copy()
    p.matrix=W.inverted()@(Matrix.Translation(h)@q.to_matrix().to_4x4()@Matrix.Translation(-h)@m); upd()
def aim(n,tip,d): spin(n,(pos(tip)-pos(n)).rotation_difference(V(d)))
def ax(a,deg): return Q(V(a),math.radians(deg))
F=V((0,-1,0)); Z=V((0,0,1)); X=V((1,0,0))
def fz(f,z,x=0): return (F*f+Z*z+X*x).normalized()
# body: leaning back, torso settled on the wall
spin('Center',ax(X,-13))
spin('Spine_2',ax(X,3)); spin('Spine_3',ax(X,5))
# standing leg = left, bent leg with sole on the wall = right (camera side)
aim('L_Thigh','L_Knee',fz(.36,-1,.07)); aim('L_Knee','L_Ankle',fz(.20,-1,.03))
aim('L_Ankle','L_Toe',fz(1,-.88,.12))
aim('R_Thigh','R_Knee',fz(.80,-1,-.10)); aim('R_Knee','R_Ankle',fz(-1.15,-1,.0))
aim('R_Ankle','R_Toe',fz(.42,-1.1,-.05))
# arms: hanging loosely, hands near the thighs
aim('L_Clevicle','L_Arm',(1,.15,-.12)); aim('R_Clevicle','R_Arm',(-1,.15,-.12))
aim('L_Arm','L_Elbow',fz(-.05,-1,.42)); aim('L_Elbow','L_Wrist',fz(.75,-1,-.10))
aim('R_Arm','R_Elbow',fz(-.12,-1,-.40)); aim('R_Elbow','R_Wrist',fz(.62,-1,.12))
for s,sg in(('L',1),('R',-1)):       # turn the palms towards the body, curl the fingers
    d=(pos(s+'_middle_1')-pos(s+'_Wrist')).normalized()
    spin(s+'_Wrist',Q(d,math.radians(-12*sg)))
    for f in('index','middle','ring','pinky'):
        for k,a in((1,18),(2,28),(3,22)):
            b=f'{s}_{f}_{k}'; d=(pos(b)-pos(s+'_Wrist')).normalized()
            across=(pos(s+'_index_1')-pos(s+'_pinky_1')).normalized()
            spin(b,Q(across,math.radians(-a*sg)))
# head towards the sun: to the figure's left, chin a little up
spin('neck',ax(Z,18)); spin('head',ax(Z,24)); 
side=(Q(Z,math.radians(42))@X); spin('head',Q(side,math.radians(6)))
# slim the life-support pack
p=B['bagPack']; m=W@p.matrix; h=m.translation.copy(); y=(ax(X,-10)@V((0,1,0)))
S=Matrix.Scale(.62,4,y)@Matrix.Scale(.84,4,X)@Matrix.Scale(.86,4,Z)
p.matrix=W.inverted()@(Matrix.Translation(h-y*.12)@S@Matrix.Translation(-h)@m); upd()
J={n:pos(n) for n in B}
# bake
DARK=('Wrist','thumb','index','middle','ring','pinky','Ankle','Toe','bagPack','Clevicle','Elbow_4','Elbow_5','accessories')
for o in [o for o in sc.objects if o.type=='MESH' and o.name.startswith('Object_')]:
    dk={g.index for g in o.vertex_groups if any(k in g.name for k in DARK)}
    at=o.data.attributes.new('dark','FLOAT','POINT')
    at.data.foreach_set('value',[min(1,max(0,(sum(e.weight for e in v.groups if e.group in dk)-.35)/.3)) for v in o.data.vertices])
for m in bpy.data.materials:
    if not m.use_nodes: continue
    nt=m.node_tree; b=next((n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'),None)
    if not b or not b.inputs['Base Color'].links: continue
    src=b.inputs['Base Color'].links[0].from_socket
    a=nt.nodes.new('ShaderNodeAttribute'); a.attribute_name='dark'
    mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'
    nt.links.new(a.outputs['Fac'],mx.inputs[0]); nt.links.new(src,mx.inputs[6]); mx.inputs[7].default_value=(.10,.11,.13,1)
    nt.links.new(mx.outputs[2],b.inputs['Base Color'])
dg=bpy.context.evaluated_depsgraph_get(); out=[]
for o in [o for o in sc.objects if o.type=='MESH' and o.name.startswith('Object_')]:
    me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); out.append((o.name,me))
for o in list(sc.objects): bpy.data.objects.remove(o)
obs=[]
for n,me in out:
    if n=='Object_103': continue
    o=bpy.data.objects.new('suit_'+n,me); sc.collection.objects.link(o); obs.append(o)
low=min(v.co.z for o in obs for v in o.data.vertices)
k=1.95/2.85
T=Matrix.Scale(k,4)@Matrix.Translation((0,0,-low))
for o in obs: o.data.transform(T)
J={n:T@v for n,v in J.items()}
# glowing trim
def glow(name,c,s):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(.02,.02,.02,1); b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=s; return m
cy=glow('suit_glow',(.10,.62,1.0),7)
def ring(c,d,r,t=.007):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=64,location=c,rotation=V(d).to_track_quat('Z','Y').to_euler())
    o=bpy.context.object; o.data.materials.append(cy); o.name='suit_ring'
if '--noring' not in sys.argv:
    from mathutils.bvhtree import BVHTree
    dg=bpy.context.evaluated_depsgraph_get(); bv=[BVHTree.FromObject(o,dg) for o in obs]
    def fit(c,d,skin=.004):          # a band that follows the suit's surface around a limb
        d=V(d).normalized(); u=d.orthogonal().normalized(); w=d.cross(u); pts=[]
        for i in range(72):
            a=i*math.tau/72; r=u*math.cos(a)+w*math.sin(a); far=0
            for t in bv:                       # outermost hit within 0.2 m, coming from outside
                h=t.ray_cast(c+r*.17,-r,.17)
                if h[0]: far=max(far,.17-h[3])
            pts.append(far or .08)
        pts=[sum(sorted(pts[(i+j)%72] for j in range(-3,4))[2:5])/3 for i in range(72)]
        cu=bpy.data.curves.new('band','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0045; sp=cu.splines.new('POLY'); sp.points.add(71); sp.use_cyclic_u=True
        for i in range(72):
            a=i*math.tau/72; q=c+(u*math.cos(a)+w*math.sin(a))*(pts[i]+skin); sp.points[i].co=(*q,1)
        o=bpy.data.objects.new('suit_band',cu); cu.materials.append(cy); sc.collection.objects.link(o)
    for s in 'LR':
        a,e=J[s+'_Arm'],J[s+'_Elbow']; fit(a.lerp(e,.52),e-a); fit(a.lerp(e,.60),e-a)
        t,kn=J[s+'_Knee'],J[s+'_Ankle']; fit(t.lerp(kn,.80),kn-t)
pk=[v.co for o in obs for v in o.data.vertices if v.co.z>1.0 and v.co.z<1.75 and abs(v.co.x)<.12]
for sx in(-.10,.10):                  # two light bars down the back of the pack
    cu=bpy.data.curves.new('bar','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.006; sp=cu.splines.new('POLY'); pts=[]
    for i in range(12):
        z=1.38+.26*i/11; h=[t.ray_cast(V((sx,1,z)),V((0,-1,0))) for t in bv]; h=[q[0] for q in h if q[0]]
        if h: pts.append(max(h,key=lambda q:q.y))
    sp.points.add(len(pts)-1)
    for i,q in enumerate(pts): sp.points[i].co=(q.x,q.y+.003,q.z,1)
    o=bpy.data.objects.new('suit_bar',cu); cu.materials.append(cy); sc.collection.objects.link(o)
print('J',{n:[round(x,3) for x in J[n]] for n in('head','neck','Center','L_Ankle','R_Ankle','R_Knee','bagPack')})
mn=[min(v.co[i] for o in obs for v in o.data.vertices) for i in range(3)];mx=[max(v.co[i] for o in obs for v in o.data.vertices) for i in range(3)]
print('BOX',mn,mx); 
bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(DL+'astro.blend'))
# previews: from the figure's right (camera side), three-quarter back, front
sc.render.engine='CYCLES';sc.cycles.samples=12;sc.cycles.use_denoising=True;sc.render.resolution_x=600;sc.render.resolution_y=760
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.3,.3,.35,1)
l=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN'));l.data.energy=3;sc.collection.objects.link(l);l.rotation_euler=(.9,0,-.6)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.lens=60
for i,az in enumerate((-90,-120,-30)):
    a=math.radians(az);d=V((math.sin(a),-math.cos(a),.05));cam.location=V((0,0,.97))+d*4.6;cam.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler()
    sc.render.filepath=os.path.abspath(DL+f'pose{i}.png');bpy.ops.render.render(write_still=True)
