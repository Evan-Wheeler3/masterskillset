#!/usr/bin/env python3
"""Packs the mission into one HTML file: python3 build.py [out.html]"""
import base64, os, re, sys
D = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'last-exit-lobby.html')
rd = lambda n: open(os.path.join(D, n), encoding='utf-8').read()
h = rd('index.html')
h = h.replace('<link rel="stylesheet" href="fonts.css">', '<meta name="claude:search" content="Anime action game: a playable story mission with slow-motion gunfights, for a PS5 controller and an old TV.">\n<style>' + rd('fonts.css') + '</style>')
A = os.path.join(D, 'assets')
pack = ','.join('"%s":"%s"' % (n, base64.b64encode(open(os.path.join(A, n), 'rb').read()).decode()) for n in sorted(os.listdir(A)))
h = h.replace("<script>if(/manual/", '<script>window.PACK={' + pack + '};</script>\n<script>if(/manual/')
h = re.sub(r'<script src="([\w.]+)"></script>', lambda m: '<script>' + rd(m[1]).replace('</script', '<\\/script') + '</script>', h)
open(out, 'w', encoding='utf-8').write(h); print(out, round(os.path.getsize(out) / 1e6, 1), 'MB')
