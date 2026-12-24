"""Brands Are Beliefs s17, everything kept, ONE twist: the page spins like a revolving door back into the first frame, so it loops.
python3 build.py <untouched shot_17.json> <out.json>     The original is only read. Comp "scene 11", 114 frames, 30 fps."""
import copy, json, math, sys
d = json.load(open(sys.argv[1])); R = next(c for c in d['comps'] if c['name'] == 'scene 11'); FPS = 30
OUT0, SWAP, END = 84, 96, 114                        # spin starts, page is edge-on, loop point (frames)
def find(p, m):
    for q in p:
        if q['m'] == m: return q
        r = find(q['c'], m) if 'c' in q else None
        if r: return r
def setp(L, m, v):
    q = find(L['props'], m)
    for k in ('v', 'k', 'x', 'xs', 'syn'): q.pop(k, None)
    q['v'] = v; return q
def key(f, v, hold=False):
    k = dict(t=round(f / FPS, 5), v=v, ie=[[0.0, 33.3]], oe=[[0.0, 33.3]], **{'in': 6612, 'out': 6614 if hold else 6612})
    if isinstance(v, list): k.update(in_st=[0.0] * 3, out_st=[0.0] * 3)
    return k
def speeds(ks):                                       # baked keys carry the real speed (motion skill)
    for x, y in zip(ks, ks[1:]):
        if x['out'] == 6614: continue
        sp = (math.dist(x['v'], y['v']) if isinstance(x['v'], list) else y['v'] - x['v']) / (y['t'] - x['t']); x['oe'], y['ie'] = [[sp, 33.3]], [[sp, 33.3]]
    return ks
lay = {L['i']: L for L in R['layers']}; E = SWAP - .01   # the hold ends a hair before the swap frame
cl = lambda u: max(0.0, min(1.0, u))
# ---- the spin: speeds up into the edge-on moment, runs out through the loop point
TO_EDGE, FROM_EDGE, W, TAU = -58.0, 122.0, .05, 9.0   # the page stands at -32 degrees: 58 more is edge-on, the other side comes from +90
def away(f): return TO_EDGE * cl((f - OUT0) / (SWAP - OUT0)) ** 3.2
def back(f): n = f - SWAP + .6; return FROM_EDGE * ((1 - W) * (1 - cl(n / 21)) ** 3 + W * math.exp(-n / TAU))
def null(i, name, pivot, ks):
    n = copy.deepcopy(lay[0]); n.update(i=i, name=name, parent=None, start_time=0.0, in_point=-1.0, out_point=10.0)
    for m in ('ADBE Anchor Point', 'ADBE Position'): setp(n, m, list(pivot))
    q = setp(n, 'ADBE Rotate Y', 0.0); q.pop('v'); q['k'] = speeds(ks); R['layers'].append(n)
PIV_A, PIV_B = [900.0, 1160.0, 79.0], [540.0, 960.0, -146.0]      # on the page, straight ahead of the camera at the end / at the start
null(100, 'spin out', PIV_A, [key(f, away(f)) for f in range(OUT0 - 1, SWAP + 1)])
null(101, 'spin in', PIV_B, [key(f, back(f)) for f in range(SWAP, END + 1)])
null(102, 'spin tail', PIV_B, [key(f, back(f + END)) for f in range(0, 41)])      # the last degrees run out over the first frames of the loop
tail = next(L for L in R['layers'] if L['i'] == 102); tail['parent'] = 100
for i in (9, 19): lay[i]['parent'] = 102               # page and words hang on the spin
page = copy.deepcopy(lay[19]); page.update(i=104, name='page, other side', parent=101, start_time=lay[19]['start_time'] + END / FPS, in_point=SWAP / FPS, out_point=END / FPS + 1)
R['layers'].insert(R['layers'].index(lay[19]) + 1, page)
for i in (9, 10, 11, 12, 13, 14, 15, 19): lay[i]['out_point'] = SWAP / FPS
# ---- behind the edge-on page the camera rig goes back to its first pose; the rise speeds up into the original's own first frame
def reset(i, m, first, extra=None):
    ks = find(lay[i]['props'], m)['k']; last = copy.deepcopy(ks[-1]); ks[-1]['out'] = 6612
    ks += [key(E, last['v'], hold=True)] + speeds(extra or [key(SWAP, first), key(END, first)])
for i in (0, 1): reset(i, 'ADBE Position', find(lay[i]['props'], 'ADBE Position')['k'][0]['v'])
RISE, N = 75.0, END - SWAP                              # px per frame at the loop point, about the original's first step
y0 = find(lay[2]['props'], 'ADBE Position')['k'][0]['v']
reset(2, 'ADBE Position', y0, [key(f, [y0[0], y0[1] - RISE * N / 6 * (1 - ((f - SWAP) / N) ** 6), y0[2]]) for f in range(SWAP, END + 1)])
z = find(lay[3]['props'], 'ADBE Position')['k']; z1, z0 = z[-1]['v'], z[0]['v']; reset(3, 'ADBE Position', z0)
ks = find(lay[4]['props'], 'CC Jaws-0001')['k']; ks += [key(E, ks[-1]['v'], hold=True), key(SWAP, ks[0]['v'])]
for L in R['layers']:
    if L['out_point'] >= 2.99 and L['i'] != 104: L['out_point'] = END / FPS + 1
    if L['i'] in (9, 10, 11, 12, 13, 14, 15, 19): L['out_point'] = SWAP / FPS
for L in R['layers']:
    if L['in_point'] == 0: L['in_point'] = -1.0         # the blur of frame 0 looks a little before 0: without this it is half dark and flashes on every loop
    if L['i'] in (9, 10, 11, 12, 13, 14, 15, 19, 104): L['near_clip'] = 1       # the page swings past the camera: clip it there, don't drop it
    if L.get('three_d_layer') or L['i'] == 3: L['motion_blur'] = True
R['motion_blur'] = True; order = {L['i']: n for n, L in enumerate(R['layers'])}
for L in R['layers']: L['i'] = order[L['i']]; L['parent'] = order[L['parent']] if L.get('parent') is not None else None
R['dur'] = END / FPS; json.dump(d, open(sys.argv[2], 'w'))
