# EXR sky -> tone-mapped 2048x1024 JPEG for the backdrop and the ambient light. Called by build.mjs. Needs: pip install OpenEXR numpy pillow
import glob, sys
import numpy as np, OpenEXR
from PIL import Image
src, dest, *a = sys.argv[1:]
for name, sid in zip(a[::2], a[1::2]):
    f = sorted(glob.glob(f'{src}/hdri/{sid}/*/*.exr'), key=lambda p: '2k' in p)[-1]
    ch = OpenEXR.File(f).channels()
    px = ch['RGB'].pixels[..., :3] if 'RGB' in ch else ch['RGBA'].pixels[..., :3] if 'RGBA' in ch else np.stack([ch[c].pixels for c in 'RGB'], -1)
    px = np.nan_to_num(px.astype(np.float32)).clip(0, None)
    lum = px.mean(-1); up = lum[: len(lum) // 2]
    px = px * (.42 / np.median(up)) if name != 'night' else px * (.05 / np.median(up))
    if name == 'night': px = px.mean(-1, keepdims=True) * np.array([.62, .82, 1.45]) * .75 + px * np.array([.2, .22, .3])  # moonlight blue instead of town glow
    y = np.unravel_index(np.argmax(up), up.shape)
    px = px * (1 + px / 9) / (1 + px)                          # soft shoulder so the sun does not clip hard
    s = np.where(px <= .0031308, px * 12.92, 1.055 * px ** (1 / 2.4) - .055).clip(0, 1)
    Image.fromarray((s * 255).astype(np.uint8)).resize((2048, 1024), Image.LANCZOS).save(f'{dest}/{name}.jpg', quality=82)
    print(name, px.shape, 'sun at u=%.3f elevation=%.0f' % (y[1] / lum.shape[1], 90 - 180 * y[0] / lum.shape[0]))
