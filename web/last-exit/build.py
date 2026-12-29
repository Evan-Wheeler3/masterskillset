#!/usr/bin/env python3
"""Packs the game into one HTML file: python3 build.py out.html
With --fonts DIR it first rebuilds fonts.css from unpacked @fontsource/saira and @fontsource/dela-gothic-one (needs fonttools, brotli)."""
import base64, glob, io, pathlib, re, sys
here = pathlib.Path(__file__).parent


def fonts(src):
    from fontTools import subset
    from fontTools.ttLib import TTFont
    text = ''.join((here / f).read_text() for f in ['world.js', 'stage.js', 'main.js', 'cast.js', 'nights.js'])
    want = {ord(c) for c in text if ord(c) > 0x2E7F}
    css = []

    def face(family, weight, path, chars, rng=''):
        f = TTFont(path); o = subset.Options(); o.flavor = 'woff2'; s = subset.Subsetter(o); s.populate(unicodes=chars); s.subset(f)
        b = io.BytesIO(); f.flavor = 'woff2'; f.save(b)
        css.append(f'@font-face{{font-family:"{family}";font-weight:{weight};src:url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()}) format("woff2");{rng}}}')
    for w in (800, 900):
        face('Saira', w, f'{src}/saira/package/files/saira-latin-{w}-normal.woff2', set(range(32, 256)) | {0x2019, 0x201C, 0x201D, 0x2026})
    left = set(want)
    for p in sorted(glob.glob(f'{src}/dela-gothic-one/package/files/*-normal*.woff2')):
        got = left & set(TTFont(p).getBestCmap())
        if got:
            left -= got
            face('Dela Gothic One', 400, p, got, 'unicode-range:' + ','.join(f'U+{c:X}' for c in sorted(got)))
    print('missing glyphs:', ''.join(map(chr, left)) or 'none')
    (here / 'fonts.css').write_text('/* Saira and Dela Gothic One, SIL Open Font License 1.1. Cut down to the characters used. */\n' + '\n'.join(css) + '\n')


args = sys.argv[1:]
if args[:1] == ['--fonts']:
    fonts(args[1]); args = args[2:]
if args:
    h = (here / 'index.html').read_text()
    h = h.replace('<link rel="stylesheet" href="fonts.css">', '<style>' + (here / 'fonts.css').read_text() + '</style>')
    h = re.sub(r'<script src="(.+?)"></script>', lambda m: '<script>\n' + (here / m[1]).read_text().replace('</script', '<\\/script') + '</script>', h)
    pathlib.Path(args[0]).write_text(h); print(args[0], len(h) // 1024, 'KB')
