"""skins.py <work> <out>: the packed pictures as small files"""
import sys
from PIL import Image
for i in range(12):
    for k, q in (('a', 80), ('n', 84)): Image.open(f'{sys.argv[1]}/{k}{i}.png').save(f'{sys.argv[2]}/{k}{i}.webp', quality=q, method=6)
