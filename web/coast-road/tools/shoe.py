import json,struct,io
from PIL import Image
b=open('a/cars/ce0d8d82.glb','rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);o=20+n+8
def im(i):
    v=j['bufferViews'][j['images'][i]['bufferView']];s=o+v.get('byteOffset',0);return Image.open(io.BytesIO(b[s:s+v['byteLength']])).convert('RGB')
for i,nm,sz in((1,'shoe_d',1024),(0,'shoe_n',1024),(2,'shoe_r',256)):
    a=im(i);print(nm,a.size);a.resize((sz,sz),Image.LANCZOS).save(f'game/t/{nm}.jpg',quality=88 if nm!='shoe_n' else 85)
