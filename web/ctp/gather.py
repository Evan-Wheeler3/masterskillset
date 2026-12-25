# Lists the holes built from courses around the country (folders named w<OpenStreetMap way id>) in courses.js. Run after course.py, fit.mjs and the posters.
# A hole is left out if it has a problem in meta.json, fewer than 3 fair discs, no name or number, or no home picture
import collections, glob, json, os, re
os.chdir(os.path.dirname(os.path.abspath(__file__))); known = {f"w{h['id']}": h for h in json.load(open('courses/holes.json'))}; rows, out, seen = [], collections.Counter(), {}
def short(n): n = re.sub(r'\s*-\s*\d+ holes$|\s+(Full )?\d+( Holes?)?$', '', n, flags=re.I) if not re.search(r'Area|Hampton|Driftless|Camp', n) else n; m = re.sub(r"\s*[-,(]*\s*(Disc Golf Course|Disc Golf Park|Disc Golf|Disc Course|DGC|Golf Course|Course)\)?\s*$", '', n, flags=re.I).strip(' -,('); return m if len(m) > 3 else n
fit = lambda n: n if len(n) <= 40 else re.sub(r'[\s,&(-]+(and|of|the|at)?$', '', n[:41].rsplit(' ', 1)[0])
for f in sorted(glob.glob('courses/w*/meta.json')):
    i = f.split('/')[1]; m = json.load(open(f)); h = known.get(i, {}); name = m['course'] or h.get('course') or m['park'] or m['school']
    why = 'problem' if m['bad'] else 'not measured' if 'discs' not in m else 'too few discs' if len(m['discs']) < 3 else 'no name' if not name else 'no number' if not h.get('hole') else 'no picture' if not os.path.exists(f'courses/{i}/poster.jpg') and '--early' not in os.sys.argv else None
    if why: out[why] += 1; continue
    k = (short(name).lower(), h['state']); r = {'id': i, 'hole': h['hole'], 'park': fit(short(name)), 'where': f"{h['city']}, {h['state']}", 'discs': m['discs'], **({'not': {k: v for k, v in m['not'].items() if v}} if any(m.get('not', {}).values()) else {})}
    if k in seen: out['same course'] += 1; continue
    seen[k] = 1; rows.append(r)
rows.sort(key=lambda r: (r['where'].split(', ')[-1], r['park'])); print(len(rows), 'holes in', len({r['where'].split(', ')[-1] for r in rows}), 'states. Left out:', dict(out))
open('courses.js', 'w').write("// Made by gather.py. Real holes from around the country, for owners to try. Only the ones marked good go into the daily game: see SEASONS in day.js\nexport const AWAY = [\n" + ''.join('  ' + json.dumps(r, ensure_ascii=False) + ',\n' for r in rows) + '];\n')
