"""geo.pkl -> Blender scene. import scene; scene.make()"""
import bpy,numpy as np,pickle,math,os
def mesh(name,v,t,uv0=None,uv1=None,nor=None,mats=None,mi=None):
    m=bpy.data.meshes.new(name);m.vertices.add(len(v));m.vertices.foreach_set('co',np.asarray(v,'f').ravel());n=len(t);m.loops.add(n*3);m.loops.foreach_set('vertex_index',np.asarray(t,'i').ravel());m.polygons.add(n);m.polygons.foreach_set('loop_start',np.arange(0,n*3,3,dtype='i'))
    for nm,u in(('uv0',uv0),('uv1',uv1)):
        if u is not None: l=m.uv_layers.new(name=nm)
    for nm,u in(('uv0',uv0),('uv1',uv1)):
        if u is not None: m.uv_layers[nm].data.foreach_set('uv',np.asarray(u,'f')[np.asarray(t).ravel()].ravel())
    if uv1 is not None: m.uv_layers['uv1'].active=True;m.uv_layers['uv1'].active_render=True
    for q in mats or []: m.materials.append(q)
    if mi is not None: m.polygons.foreach_set('material_index',np.asarray(mi,'i'))
    m.update()
    if nor is not None: m.shade_smooth();m.normals_split_custom_set_from_vertices(np.asarray(nor,'f'))
    o=bpy.data.objects.new(name,m);bpy.context.scene.collection.objects.link(o);return o
def patches(L,res=None,pad=2):
    """merge patches: split vertices with angle-based normals; pack charts when res is given"""
    dims=None
    if res:
        D=np.array([q[4] for q in L]);
        def pack(d):
            w=np.ceil(D[:,0]*d).astype(int)+1+2*pad;h=np.ceil(D[:,1]*d).astype(int)+1+2*pad;sw=w<h;W=np.where(sw,h,w);H=np.where(sw,w,h);o=np.lexsort((-W,-H));x=y=sh=0;pos=np.zeros((len(L),2),int)
            if W.max()>res: return None
            for i in o:
                if x+W[i]>res: x=0;y+=sh;sh=0
                pos[i]=x,y;x+=W[i];sh=max(sh,H[i])
            return None if y+sh>res else (pos,W,H,sw)
        lo,hi=2.,120.
        for _ in range(24):
            m=(lo+hi)/2
            if pack(m): lo=m
            else: hi=m
        dims=pack(lo);print('light map texels per metre',round(lo,1))
    V=[];U=[];U1=[];T=[];M=[];X=[];k=0;names=[];tn=[]
    for i,q in enumerate(L):
        mat=str(q[0]);P,uv=q[1],q[2];m,n=P.shape[:2]
        if mat not in names: names.append(mat)
        ex=np.zeros((m,n,3))       # outward direction at the rim: export widens every patch by a hair so no light shows between neighbours
        for e_,i_ in((np.s_[0],np.s_[1]),(np.s_[-1],np.s_[-2]),(np.s_[:,0],np.s_[:,1]),(np.s_[:,-1],np.s_[:,-2])): d_=P[e_]-P[i_];ex[e_]+=d_/np.maximum(np.linalg.norm(d_,axis=-1,keepdims=True),1e-9)
        X.append(ex.reshape(-1,3));idx=np.arange(m*n).reshape(m,n)+k;a,b,c,d=idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]
        # split along the shorter diagonal so mitres and arcs stay clean
        F=P.reshape(-1,3);dl=np.linalg.norm(F[a-k]-F[c-k],axis=-1)<=np.linalg.norm(F[b-k]-F[d-k],axis=-1)+1e-6
        if m==15 and n==15:       # coffer: diagonals run to the corners
            ii,jj=np.indices(a.shape);dl=((ii<7)==(jj<7))
        t1=np.where(dl[...,None],np.stack([a,b,c],-1),np.stack([a,b,d],-1));t2=np.where(dl[...,None],np.stack([a,c,d],-1),np.stack([b,c,d],-1));tt=np.stack([t1,t2],2)
        if len(q)>5:
            tt=tt[q[5]];h=q[6]-F.mean(0)*np.array([0,1,1]);nn=np.cross(F[tt[0,0,1]-k]-F[tt[0,0,0]-k],F[tt[0,0,2]-k]-F[tt[0,0,0]-k])
            if nn@h<0: tt=tt[...,::-1]
        tt=tt.reshape(-1,3);V.append(F);U.append(uv.reshape(-1,2));T.append(tt);M+= [names.index(mat)]*len(tt)
        if res:
            pos,W,H,sw=dims;c=q[3].reshape(-1,2);c=c[:,::-1] if sw[i] else c;U1.append((pos[i]+pad+.5+c*[W[i]-1-2*pad,H[i]-1-2*pad])/res)
        k+=m*n
    X=np.concatenate(X);V=np.concatenate(V);U=np.concatenate(U);T=np.concatenate(T);M=np.array(M);U1=np.concatenate(U1) if res else None
    _,w=np.unique(np.round(V,3),axis=0,return_inverse=True);w=w.ravel()
    tw=w[T];ok=(tw[:,0]!=tw[:,1])&(tw[:,1]!=tw[:,2])&(tw[:,0]!=tw[:,2]);T,M,tw=T[ok],M[ok],tw[ok]
    # corner normals: average of the faces round the welded vertex that lie within 40 degrees
    fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]);ar=np.linalg.norm(fn,axis=1,keepdims=True);fu=fn/np.maximum(ar,1e-12)
    co=tw.ravel();fi=np.repeat(np.arange(len(T)),3);o=np.argsort(co,kind='stable');co_,fi_=co[o],fi[o];st=np.searchsorted(co_,np.arange(co_.max()+2));cn=np.zeros((len(co),3));cnt=np.diff(st)
    for c in np.unique(cnt[cnt>0]):
        vs=np.where(cnt==c)[0]
        for part in np.array_split(vs,max(1,len(vs)*c*c//4000000+1)):
            ix=st[part][:,None]+np.arange(c);f=fi_[ix];N=fu[f];A=ar[f][...,0];w_=(np.einsum('aik,ajk->aij',N,N)>.766)*A[:,None,:];s=np.einsum('aij,ajk->aik',w_,N);cn[o[ix]]=s
    cn/=np.linalg.norm(cn,axis=1,keepdims=True)+1e-12
    key=np.c_[T.ravel(),np.round(cn*50).astype(int)];_,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);vi=T.ravel()[f]
    mask=None
    if res:       # texels that belong to a chart
        mask=np.zeros((res,res),'u1')
        for i,q in enumerate(L): mask[dims[0][i,1]+pad:dims[0][i,1]+dims[2][i]-pad,dims[0][i,0]+pad:dims[0][i,0]+dims[1][i]-pad]=2 if len(q)>5 else 1
    return dict(mask=mask,x=X[vi],v=V[vi],n=cn[f],uv=U[vi],uv1=U1[vi] if res else None,t=inv.reshape(-1,3),mi=M,names=names)
ARM={'floor':'floor_tiles_06','stone':'marble_01','plaster':'white_plaster_02','wood':'wood_table_001','shelf':'dark_wood','parquet':'herringbone_parquet','brick':'church_bricks_02','soil':'forest_ground_04','rock':'mossy_rock'}
SURF={k:{q:f'dl/{d}/{q}.jpg' for q in('diff','nor','arm')} for k,d in ARM.items()}
SURF['marble']={q:f'tex/marble_{q}.png' for q in('diff','nor','arm')};SURF['gold']={'color':(.80,.55,.21),'rough':.33,'metal':1.};SURF['iron']={'color':(.05,.045,.04),'rough':.6,'metal':0.};SURF['wax']={'color':(.86,.78,.62),'rough':.5,'metal':0.}
SURF['shelf']['diff']='tex/shelf_diff.png';SURF['carpet']={'diff':'tex/carpet.png'};SURF['pane']={'diff':'tex/pane.png'}
LEAFY={'tree_leaves','blossom','flora','fern_02','periwinkle_plant','dutch_ship_medium_sails','dutch_ship_medium_rigging'}
def basis_group():
    g=bpy.data.node_groups.new('basis','ShaderNodeTree');g.interface.new_socket('Normal',in_out='OUTPUT',socket_type='NodeSocketVector');n=g.nodes;l=g.links
    c=n.new('ShaderNodeCombineXYZ');c.name='b';c.inputs[2].default_value=1;s=n.new('ShaderNodeSeparateXYZ');l.new(c.outputs[0],s.inputs[0]);ge=n.new('ShaderNodeNewGeometry');t=n.new('ShaderNodeTangent');t.direction_type='UV_MAP';t.uv_map='uv0'
    x=n.new('ShaderNodeVectorMath');x.operation='CROSS_PRODUCT';l.new(ge.outputs['Normal'],x.inputs[0]);l.new(t.outputs[0],x.inputs[1]);acc=None
    for i,v in enumerate((t.outputs[0],x.outputs[0],ge.outputs['Normal'])):
        m=n.new('ShaderNodeVectorMath');m.operation='SCALE';l.new(v,m.inputs[0]);l.new(s.outputs[i],m.inputs['Scale'])
        if acc is None: acc=m.outputs[0]
        else: a=n.new('ShaderNodeVectorMath');a.operation='ADD';l.new(acc,a.inputs[0]);l.new(m.outputs[0],a.inputs[1]);acc=a.outputs[0]
    z=n.new('ShaderNodeVectorMath');z.operation='NORMALIZE';l.new(acc,z.inputs[0]);o=n.new('NodeGroupOutput');l.new(z.outputs[0],o.inputs[0]);return g
def material(nm,d,basis=None,img=None):
    m=bpy.data.materials.new(nm);m.use_nodes=True;t=m.node_tree;t.nodes.clear();L=t.links.new;o=t.nodes.new('ShaderNodeOutputMaterial');b=t.nodes.new('ShaderNodeBsdfDiffuse');sh=b.outputs[0]
    if 'color' in d: b.inputs[0].default_value=(*d['color'],1)
    elif 'attr' in d: a=t.nodes.new('ShaderNodeAttribute');a.attribute_name='c';L(a.outputs[0],b.inputs[0])
    elif 'diff' in d:
        i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(os.path.abspath(d['diff']),check_existing=True);u=t.nodes.new('ShaderNodeUVMap');u.uv_map='uv0';L(u.outputs[0],i.inputs[0])
        if nm in('window','pane'): b=t.nodes.new('ShaderNodeBsdfTransparent');sh=b.outputs[0]
        L(i.outputs[0],b.inputs[0])
        if nm in LEAFY and i.image.depth==32:
            x=t.nodes.new('ShaderNodeMixShader');tr=t.nodes.new('ShaderNodeBsdfTransparent');L(i.outputs[1],x.inputs[0]);L(tr.outputs[0],x.inputs[1]);L(sh,x.inputs[2]);sh=x.outputs[0]
    else: b.inputs[0].default_value=(.8,.8,.8,1)
    if nm in LEAFY and 'ship' not in nm:      # light comes through leaves
        tl=t.nodes.new('ShaderNodeBsdfTranslucent');mx=t.nodes.new('ShaderNodeAddShader') if 0 else t.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.4;L(b.inputs[0].links[0].from_socket,tl.inputs[0]);k=[l.to_socket for l in t.links if l.from_node==b];L(b.outputs[0],mx.inputs[1]);L(tl.outputs[0],mx.inputs[2]);sh=sh if k else mx.outputs[0];[L(mx.outputs[0],q) for q in k]
    if basis: g=t.nodes.new('ShaderNodeGroup');g.node_tree=basis;L(g.outputs[0],b.inputs['Normal'])
    if img: i=t.nodes.new('ShaderNodeTexImage');i.image=img;u=t.nodes.new('ShaderNodeUVMap');u.uv_map='uv1';L(u.outputs[0],i.inputs[0]);t.nodes.active=i;i.name='bake'
    L(sh,o.inputs[0]);return m
BUV=None
def bookmesh(BOOKS):
    from mathutils import Quaternion
    q=np.array([b[1] for b in BOOKS]);p=np.array([b[0] for b in BOOKS]);s=np.array([b[2] for b in BOOKS]);w,x,y,z=q.T
    R=np.stack([1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)],1).reshape(-1,3,3);return p,R,s
def probes(name,v,n,off,r):
    """a small triangle facing n over every point"""
    a=np.where(np.abs(n[:,2:])<.9,[[0,0,1.]],[[1.,0,0]]);t=np.cross(a,n);t/=np.linalg.norm(t,axis=1,keepdims=True);b=np.cross(n,t);c=v+n*np.reshape(off,(-1,1));q=np.stack([c+r*(t*math.cos(w)+b*math.sin(w)) for w in(0,2.0944,4.1888)],1)
    return mesh(name,q.reshape(-1,3),np.arange(len(v)*3).reshape(-1,3),nor=np.repeat(n,3,0),mats=[material('probe',{})])
def make(res=2048):
    bpy.ops.wm.read_factory_settings(use_empty=True);g=pickle.load(open('geo.pkl','rb'));S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.render.threads_mode='AUTO';S.cycles.use_auto_tile=False
    A=patches(g['ARCH'],res);bg=basis_group();img=bpy.data.images.new('lm',res,res,float_buffer=True,alpha=False)
    ma=[material(n,SURF[n],bg,img) for n in A['names']];oa=mesh('ARCH',A['v'],A['t'],A['uv'],A['uv1'],A['n'],ma,A['mi'])
    # vertex lit: patches + props
    B=A0=patches(g['VTX']);V,N,U,T,M=[B['v']],[B['n']],[B['uv']],[B['t']],[B['mi']];names=list(B['names']);k=len(B['v'])
    for nm,l in g['PROP'].items():
        if nm=='brass_candleholders_flame': continue
        names.append(nm)
        for v,n,uv,t in l: V.append(v);N.append(n);U.append(uv);T.append(np.asarray(t)+k);M.append(np.full(len(t),len(names)-1));k+=len(v)
    B=dict(v=np.concatenate(V),n=np.concatenate(N),uv=np.concatenate(U),t=np.concatenate(T),mi=np.concatenate(M),names=names);nn=np.linalg.norm(B['n'],axis=1,keepdims=True);B['n']=np.where(nn>1e-6,B['n']/np.maximum(nn,1e-9),[0,0,1.])
    mb=[material(n,SURF.get(n) or g['MATS'][n]) for n in names];ob=mesh('PROPS',B['v'],B['t'],B['uv'],None,B['n'],mb,B['mi'])
    # books: boxes with the mean colour of their spine
    from PIL import Image
    at=np.asarray(Image.open('tex/spine_diff.png')).astype('f')/255;p,R,s=bookmesh(g['BOOKS']);tl=np.array([b[3] for b in g['BOOKS']]);mean=np.array([(at[(i//16)*512:(i//16)*512+512,(i%16)*128:(i%16)*128+128]**2.2).mean((0,1)) for i in range(32)])
    c=np.array([(x,y,z) for z in(0,1) for y in(0,1) for x in(-.5,.5)]);v=np.einsum('nij,nkj->nki',R,c[None]*s[:,None])+p[:,None];f=np.array([(0,1,5),(0,5,4),(2,7,3),(2,6,7),(0,4,6),(0,6,2),(1,3,7),(1,7,5),(4,5,7),(4,7,6),(0,2,3),(0,3,1)])
    om=mesh('BOOKS',v.reshape(-1,3),(f[None]+np.arange(len(p))[:,None,None]*8).reshape(-1,3),mats=[material('books',{'attr':1})]);ca=om.data.color_attributes.new('c','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.c_[np.repeat(mean[tl],8,0),np.ones(len(p)*8)].ravel().astype('f'))
    c=np.array([(-.3,-.0,.12),(.3,-.0,.12),(.3,-.0,.88),(-.3,-.0,.88)]);v=np.einsum('nij,nkj->nki',R,c[None]*s[:,None]+np.array([0,-.012,0]))+p[:,None];nr=-R[:,:,1]
    fb=np.where(np.abs(R[:,2,2])<.6)[0];up=np.where((R[:,2,0]>0)[:,None],R[:,:,0],-R[:,:,0]);cc=np.array([(0,.3,.3),(0,.7,.3),(0,.7,.7),(0,.3,.7)])   # lying books: probe the upper side too, the brighter wins
    tp=np.einsum('nij,nkj->nki',R,cc[None]*s[:,None])+p[:,None]+up[:,None]*(s[:,0]/2+.012)[:,None,None];op=probes('BOOKLIGHT',np.concatenate([v,tp[fb]]).reshape(-1,3),np.repeat(np.concatenate([nr,up[fb]]),4,0),.003,.004)
    # props: one tiny white triangle per vertex, just off the surface. Baking the props themselves would read the clear corners of leaf cards as black
    pv=B['v'].copy();of=np.full(len(pv),.004);q=len(A0['v'])
    for nm,l in g['PROP'].items():
        if nm=='brass_candleholders_flame': continue
        for x in l:
            j=slice(q,q+len(x[0]));q=j.stop
            if nm.endswith('_canvas'): pv[j]+=(pv[j].mean(0)-pv[j])*.35;of[j]=.03
            if nm in LEAFY: of[j]=.012
    pr=probes('PROPLIGHT',pv,B['n'],of,.006)
    for ob_ in(op,pr):
     for a in('visible_camera','visible_diffuse','visible_glossy','visible_transmission','visible_shadow','visible_volume_scatter'): setattr(ob_,a,False)
    # windows
    x=17.42;ow=mesh('WINDOW',[(x,3.6,1.6),(x,-3.6,1.6),(x,-3.6,12),(x,3.6,12)],[(0,1,2),(0,2,3)],uv0=[(1,0),(0,0),(0,1),(1,1)],mats=[material('window',{'diff':'tex/window.png'})])
    # lights
    w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True
    sd=bpy.data.lights.new('sun','SUN');sd.angle=math.radians(.6);so=bpy.data.objects.new('sun',sd);S.collection.objects.link(so);from mathutils import Vector;so.rotation_euler=Vector(g['SUN']).to_track_quat('Z','Y').to_euler()
    lamps=[]
    for (X,Y,Z,pw) in g['NIGHT']:
        l=bpy.data.lights.new('lamp','POINT');l.energy=pw*13;l.color=(1,.52,.20);l.shadow_soft_size=.04;q=bpy.data.objects.new('lamp',l);q.location=(X,Y,Z);S.collection.objects.link(q);lamps.append(q)
    return dict(g=g,A=A,B=B,oa=oa,ob=ob,pr=pr,op=op,om=om,ow=ow,sun=so,lamps=lamps,basis=bg,img=img,world=w)
SKY=(.42,.60,1.0)
def light(c,mode):       # day / sun / sky / night
    w=c['world'].node_tree.nodes['Background'];sun=mode in('day','sun')
    w.inputs[0].default_value=(*SKY,1) if mode!='night' else (.10,.20,.5,1);w.inputs[1].default_value={'day':4.,'sky':4.,'sun':0,'night':.05}[mode]
    c['sun'].hide_render=mode in('sky','night');c['sun'].data.energy=.30 if mode=='night' else 26;c['sun'].data.color=(.55,.72,1.) if mode=='night' else (1.,.76,.48)
    for l in c['lamps']: l.hide_render=mode!='night'
