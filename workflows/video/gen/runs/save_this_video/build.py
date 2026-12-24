"""No Upfront Payment s09, everything kept, ONE change (user, 24 Dec): instead of sliding off to the left, the phone twists into landscape for the last text.
python3 build.py <untouched shot_09.json> <out.json>     The original is only read. Comp "scam for s tier", 26.36 to 28.60 s, 25 fps."""
import copy, json, math, sys
import numpy as np
d = json.load(open(sys.argv[1])); C = {c['id']: c for c in d['comps']}; R, P = C[2], C[903]; T0 = 25.68; FPS = 60      # T0 = start of the phone comp in the main comp
def find(p, m):
    for q in p:
        if q['m'] == m: return q
        r = find(q['c'], m) if 'c' in q else None
        if r: return r
def setp(L, m, v):
    q = find(L['props'], m)
    for k in ('v', 'k', 'x', 'xs', 'syn'): q.pop(k, None)
    q['v'] = v
def every(L, m, fn, a, b):                            # one key per 1/60 s, each carrying the real speed (motion skill: baked keys)
    setp(L, m, None); q = find(L['props'], m); q.pop('v'); ts = [a + i / FPS for i in range(round((b - a) * FPS) + 1)]; q['k'] = []
    for t in ts:
        v = fn(t); k = dict(t=round(t, 5), v=v); k.update({'in': 6612, 'out': 6612, 'ie': [[0.0, 33.3]], 'oe': [[0.0, 33.3]]}); isinstance(v, list) and k.update(in_st=[0.0] * 3, out_st=[0.0] * 3); q['k'].append(k)
    for x, y in zip(q['k'], q['k'][1:]): sp = (math.dist(x['v'], y['v']) if isinstance(x['v'], list) else y['v'] - x['v']) * FPS; x['oe'], y['ie'] = [[sp, 33.3]], [[sp, 33.3]]
def shift(p, dt):
    for q in p:
        for k in q.get('k') or []: k['t'] += dt
        if 'c' in q: shift(q['c'], dt)
layer = lambda c, i: next(L for L in c['layers'] if L['i'] == i)
cl = lambda u: max(0.0, min(1.0, u)); KER = np.exp(-.5 * (np.arange(-8, 9) / 3) ** 2); KER /= KER.sum()
def glide(t, n, w=.07, tau=.45): return 0.0 if t <= 0 else (1 - w) * (1 - (1 - cl(t / n)) ** 3) + w * (1 - math.exp(-t / tau))
START, TURN = 27.02 - T0, .62                         # the twist starts where the original slide starts to show
def turn(t): return float(sum(k * glide(t + j / 60 - START, TURN) for j, k in zip(range(-8, 9), KER)))
# 1. the slide to the left is gone
setp(layer(R, 8), 'ADBE Position', [540.0, 960.0, 0.0])
# 2. a pivot in front of the phone turns it a quarter, the way it already leans, and makes it fit the width
PIV = [540.0, 965.0, 0.0]; I = max(L['i'] for L in P['layers']) + 1
def null(i, name, parent, piv):
    n = copy.deepcopy(layer(R, 28)); n.update(i=i, name=name, parent=parent, start_time=0.0, in_point=-1.0, out_point=30.0, three_d_layer=True, null_layer=True, enabled=True)
    for m, v in (('ADBE Anchor Point', piv), ('ADBE Position', piv), ('ADBE Scale', [100.0] * 3), ('ADBE Rotate X', 0.0), ('ADBE Rotate Y', 0.0), ('ADBE Rotate Z', 0.0)): setp(n, m, list(v) if isinstance(v, list) else v)
    P['layers'].append(n); return n
E0, E1 = .6, 3.2; phone, screen, mark = layer(P, 3), layer(P, 4), layer(P, 2)
piv = null(I, 'twist', None, PIV); phone['parent'] = I
FIT, DY, DX = 92.0, 95.0, -26.0                      # % size sideways, px lower
every(piv, 'ADBE Rotate Z', lambda t: -83 * turn(t), E0, E1); every(piv, 'ADBE Scale', lambda t: [100 + (FIT - 100) * turn(t)] * 3, E0, E1); every(piv, 'ADBE Position', lambda t: [540.0 + DX * turn(t), 965.0 + DY * turn(t), 0.0], E0, E1)
# 3. the same two last words, same animation and same times, now on the screen
def on_screen(i, right, down, size):                  # right / down = px on the sideways screen (1920 x 1080), measured from its top left
    L = layer(R, i); R['layers'].remove(L); shift(L['props'], -T0)
    for k in ('start_time', 'in_point', 'out_point'): L[k] -= T0
    L.update(i=100 + i, parent=4, three_d_layer=True); setp(L, 'ADBE Position', [540.0, 960.0, -14.0]); setp(L, 'ADBE Anchor Point', [(960.0 - right) / size * 100, (540.0 - down) / size * 100, 0.0]);      # held at the middle of the screen, or depth sorting puts it behind the phone
    setp(L, 'ADBE Scale', [size] * 3); setp(L, 'ADBE Rotate Z', 90.0); P['layers'].insert(0, L); return L
on_screen(10, 178, 741, 150.0); on_screen(11, 170, 521, 150.0)
# 4. the bookmark turns upright again and moves over to make room; the old screen picture dims behind the words
q = find(mark['props'], 'ADBE Position')['v']; b = null(I + 1, 'bookmark pivot', 3, list(map(float, q))); mark['parent'] = I + 1
every(b, 'ADBE Rotate Y', lambda t: -90 * turn(t), E0, E1)
every(b, 'ADBE Position', lambda t: [q[0], q[1], q[2] + 262 * turn(t)], E0, E1)
every(screen, 'ADBE Opacity', lambda t: 100 - 82 * turn(t), E0, E1)
d['footage'].append({**next(f for f in d['footage'] if f['id'] == 17), 'id': 9001, 'name': 'black', 'color': [.012, .016, .012]})
k = copy.deepcopy(screen); k.update(i=I + 2, name='black', src_id=9001); setp(k, 'ADBE Opacity', 100.0); find(k['props'], 'ADBE Position')['v'][2] += .4; P['layers'].insert(P['layers'].index(screen) + 1, k)
# 5. draw order: the phone first, then its screen, words and bookmark (a flat invisible layer splits the depth sort, which put the phone on top near the end)
flat = copy.deepcopy(layer(R, 15)); flat.update(i=I + 3, name='split', parent=None, in_point=-1.0, out_point=30.0, start_time=0.0, three_d_layer=False, enabled=True); setp(flat, 'ADBE Opacity', 0.0)
P['layers'].remove(phone); P['layers'] += [flat, phone]
order = {L['i']: n for n, L in enumerate(P['layers'])}
for L in P['layers']: L['i'] = order[L['i']]; L['parent'] = order[L['parent']] if L.get('parent') is not None else None
# speed only, same picture: leave out what this scene never shows (other scenes, layers hidden behind the full-frame wall, unused files)
R['layers'] = [L for L in R['layers'] if L['i'] <= 15 and L['in_point'] < 28.7 and L['out_point'] > 26.3 and L['enabled']]
if len(sys.argv) > 3:                                 # a third argument: use the pre-rendered phone video (inner.sh) in place of its slow comp; 0 s of the clip = 6.60 s of the comp
    d['footage'].append(dict(id=9002, name='inner.mov', file='inner.mov', width=1080, height=1920, duration=2.76, frame_rate=30.0, has_audio=False, has_video=True, pixel_aspect=1.0, source_type='FileSource', is_still=False, loop=1))
    screen.update(src_id=9002, start_time=screen['start_time'] + 6.6, in_point=-.1)
use, todo = {2}, [2]
while todo:
    for L in C[todo.pop()]['layers']:
        if L.get('enabled') is False: continue
        s = L.get('src_id'); s is not None and s not in use and (use.add(s), s in C and todo.append(s))
d['comps'] = [c for c in d['comps'] if c['id'] in use]; d['footage'] = [f for f in d['footage'] if f['id'] in use]
print(len(d['comps']), 'comps;', [f['name'] for f in d['footage']])
json.dump(d, open(sys.argv[2], 'w'))
