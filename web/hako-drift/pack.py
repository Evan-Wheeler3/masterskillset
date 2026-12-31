"""Make the fonts, or pack the whole game into one file that runs offline by double-clicking it.

  pip install fonttools brotli
  npm i --prefix /tmp/hako three@0.180.0 esbuild @fontsource/dela-gothic-one @fontsource/chakra-petch
  python3 pack.py /tmp/hako/node_modules fonts                 # after adding new letters to a sign or menu
  python3 pack.py /tmp/hako/node_modules hako-drift.html
"""
import base64, io, re, subprocess, sys
from pathlib import Path
here, mods, out = Path(__file__).parent, Path(sys.argv[1]).resolve(), sys.argv[2]
if out == 'fonts':
    from fontTools import subset
    from fontTools.ttLib import TTFont
    text = {ord(c) for f in here.glob('*.js') for c in f.read_text() if ord(c) > 126} | set(range(32, 127))
    css, left = '/* Dela Gothic One and Chakra Petch, SIL Open Font License 1.1, cut down to the letters used here. Made by pack.py. */\n', set(text)
    def face(path, name, weight, want):
        global css
        font = TTFont(path); have = want & set(font.getBestCmap())
        if not have: return set()
        o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['kern']; s = subset.Subsetter(o); s.populate(unicodes=have); s.subset(font)
        b = io.BytesIO(); font.flavor = 'woff2'; font.save(b)
        css += f"@font-face{{font-family:'{name}';font-weight:{weight};src:url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()});unicode-range:{','.join(f'U+{c:X}' for c in sorted(have))}}}\n"
        return have
    fs = mods / '@fontsource/dela-gothic-one/files'
    for p in [fs / 'dela-gothic-one-latin-400-normal.woff2', *sorted(fs.glob('*.woff2'))]:
        if left: left -= face(p, 'Dela Gothic One', 400, left)
    face(mods / '@fontsource/chakra-petch/files/chakra-petch-latin-700-normal.woff2', 'Chakra Petch', 700, text)
    (here / 'fonts.css').write_text(css); print('not in the font:', ''.join(map(chr, sorted(left))), len(css) // 1024, 'KB')
else:
    js = subprocess.run([mods / '.bin/esbuild', here / 'main.js', '--bundle', '--minify', '--format=iife', '--target=es2022', '--charset=utf8', f'--alias:three={mods}/three/build/three.module.js'], capture_output=True, text=True, check=True).stdout
    h = (here / 'index.html').read_text()
    h = h.replace('<link rel="stylesheet" href="fonts.css">', '<style>' + (here / 'fonts.css').read_text() + '</style>')
    h = re.sub(r'<script type="importmap">.*?</script>\n', '', h).replace('<script type="module" src="main.js"></script>', '<script>' + js.replace('</script', '<\\/script') + '</script>')
    Path(out).write_text(h); print(out, len(h) // 1024, 'KB')
