import bpy,numpy as np,time
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='dl/jacaranda_tree/jacaranda_tree.gltf')
o=[x for x in bpy.data.objects if x.type=='MESH'][0];m=o.data
n=len(m.polygons);mi=np.empty(n,'i');m.polygons.foreach_get('material_index',mi)
print('counts',[(m.materials[k].name,int((mi==k).sum())) for k in range(3)])
v=np.empty(len(m.vertices)*3,'f');m.vertices.foreach_get('co',v);v=v.reshape(-1,3)
t=np.empty(n*3,'i');m.polygons.foreach_get('vertices',t);t=t.reshape(-1,3)
uv=np.empty(n*6,'f');m.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,3,2)
print('mw',o.matrix_world, len(v))
np.savez('tree.npz',v=v,t=t,uv=uv,mi=mi)
from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components as cc
for k in range(3):
    f=t[mi==k]; 
    # weld by position
    u,inv=np.unique(np.round(v[f].reshape(-1,3),4),axis=0,return_inverse=True);inv=inv.reshape(-1,3)
    g=coo_matrix((np.ones(len(inv)*2),(np.r_[inv[:,0],inv[:,1]],np.r_[inv[:,1],inv[:,2]])),shape=(len(u),)*2)
    c,l=cc(g,False);print(k,'comps',c,'verts',len(u)); s=np.bincount(l[inv[:,0]],minlength=c);print('  tri/comp quantiles',np.quantile(s,[0,.25,.5,.75,.95,1]))
