import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf
im=np.asarray(Image.open('dl/jacaranda_tree/textures/jacaranda_tree_leaves_diff_1k.jpg')).astype('f')/255;l=im.max(2);al=np.clip((l-.07)/.09,0,1);acc=im*al[...,None];w=al.copy()
for s in(2,6,25): acc=acc+np.dstack([gf(im[...,i]*al,s) for i in range(3)])*.05;w=w+gf(al,s)*.05
rgb=np.where(al[...,None]>.98,im,acc/np.maximum(w,1e-5)[...,None]);Image.fromarray(np.uint8(np.clip(np.dstack([rgb,al]),0,1)*255)).save('tex/fronds.png')
