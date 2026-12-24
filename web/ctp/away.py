# Builds real holes from around the country. python3 away.py <how many at once> <hole ids from courses/holes.json>, or "next 20" for the 20 best places not tried yet
# courses/holes.json lists every US hole of 180 to 350 ft that is mapped in OpenStreetMap (planet file of 14 December 2026), with the nearest city from GeoNames. place: holes of one course share a number. score: how completely it is mapped
# CTP_ONLY=photo only fetches the aerial photos, which can take minutes each. Later builds use the ones that are there and paint the ground from the map and survey where there is none
import collections, concurrent.futures, json, math, os, subprocess, sys, time
os.chdir(os.path.dirname(os.path.abspath(__file__))); H = json.load(open('courses/holes.json')); by = {h['id']: h for h in H}; P = collections.defaultdict(list)
for h in H: P[h['place']].append(h)
far = lambda a, b: math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))
way = lambda a, b: round(math.degrees(math.atan2((b[1] - a[1]) * math.cos(math.radians(a[0])), b[0] - a[0])) % 360)
def args(h):   # the hole, then the tees of its neighbours, which are drawn too
    more = [q for q in P[h['place']] if q['id'] != h['id'] and far(q['tee'], h['tee']) > 7 and (far(q['tee'], h['tee']) < 90 or far(q['tee'], h['pin']) < 80)]
    return [f'{v:.6f}' for v in (*h['tee'], *h['pin'])] + ['0'] + [f"{q['tee'][0]:.6f},{q['tee'][1]:.6f},{way(q['tee'], q['pin'])}" for q in more]
def build(h):
    i = f"w{h['id']}"; t = time.time(); os.makedirs('courses/cache/log', exist_ok=True); log = f'courses/cache/log/{i}.txt'
    with open(log, 'w') as f: r = subprocess.run(['timeout', '600', 'python3', 'course.py', i, h.get('course', ''), *args(h)], env={'CTP_PHOTO': 'no', **os.environ, 'CTP': 'away'}, stdout=f, stderr=subprocess.STDOUT).returncode
    return h['id'], 'ok' if not r else 'failed', f'{time.time() - t:.0f} s', open(log).read().strip().split('\n')[-1][:150]
if __name__ == '__main__':
    ids = sys.argv[2:]
    if ids[0] == 'next':
        tried = {f[1:-4] for f in os.listdir('courses/cache/log')} if os.path.isdir('courses/cache/log') else set(); tried |= {f[1:] for f in os.listdir('courses') if f[0] == 'w'}; done = {by[int(i)]['place'] for i in tried if int(i) in by}
        ids = [h['id'] for h in sorted((max(v, key=lambda h: h['score']) for p, v in P.items() if p not in done), key=lambda h: -h['score'])][:int(ids[1])]
    with concurrent.futures.ThreadPoolExecutor(int(sys.argv[1])) as ex:
        for r in ex.map(lambda i: build(by[int(i)]), ids): print(*r, flush=True)
