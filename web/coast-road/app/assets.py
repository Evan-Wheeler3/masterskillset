# Puts store/icon.png into every size the two app projects need, and plain dark launch pictures that match the loading screen.
import glob
from PIL import Image, ImageDraw
ic = Image.open('store/icon.png').convert('RGB').resize((1024, 1024), Image.LANCZOS)
ic.save('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
for f in glob.glob('ios/App/App/Assets.xcassets/Splash.imageset/*.png') + glob.glob('android/app/src/main/res/drawable*/splash.png'):
    Image.new('RGB', Image.open(f).size, (21, 25, 27)).save(f, optimize=True)
for f in glob.glob('android/app/src/main/res/mipmap-*/*.png'):
    n = Image.open(f).size[0]; a = ic.resize((n, n), Image.LANCZOS)
    if 'round' in f:
        m = Image.new('L', (n * 4, n * 4)); ImageDraw.Draw(m).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255); a.putalpha(m.resize((n, n), Image.LANCZOS))
    a.save(f)
