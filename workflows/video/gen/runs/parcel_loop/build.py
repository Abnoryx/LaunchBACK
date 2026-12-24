"""Brands Are Beliefs s17, everything kept, ONE twist: the page spins like a revolving door back into the first frame, so it loops.
python3 build.py <untouched shot_17.json> <out.json>     The original is only read. Comp "scene 11", 130 frames, 30 fps.
Plus one original movement: the thread from "Link" ties a card up as a parcel and sends it past the camera (thread.py, motion_plan.md)."""
import copy, json, math, sys
d = json.load(open(sys.argv[1])); R = next(c for c in d['comps'] if c['name'] == 'scene 11'); FPS = 30
OUT0, SWAP, END = 100, 112, 130                        # spin starts, page is edge-on, loop point (frames)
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
def away(f): return TO_EDGE * cl((f - OUT0) / (SWAP - OUT0)) ** 2.6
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
# ---- the parcel: the card is the page's own picture, cut out with a mask; the thread lies on it
CARD, CEN, LIFT = (1372, 78, 1756, 688), (1564.0, 383.0), 54.0
c32, s32 = math.cos(math.radians(32)), math.sin(math.radians(32)); HOME = [740 + .78 * c32 * (CEN[0] - 960), 960 + .78 * (CEN[1] - 540), -21 + .78 * s32 * (CEN[0] - 960)]
UP = [.78 * s32, 0.0, -.78 * c32]                     # one page px off the wall
ease = lambda u: 1 - (1 - cl(u)) ** 3
def lift(f): return LIFT * (.92 * ease((f - 62) / 8) + .08 * (1 - math.exp(-max(0, f - 62) / 10))) - 46 * (lambda u: u * u * (3 - 2 * u))(cl((f - 94) / 5))      # off the wall, a slow drift on, then pressed back in: the wind-up
GO, HIT = 99, 110; FAR = [700.0, 1000.0, -640.0]       # past the camera, a bit up and to the left
def fly(f): return max(0.0, (f - GO) / (HIT - GO))
def pos(f):
    p = [h + u * lift(f) for h, u in zip(HOME, UP)]; u = fly(f); e, x = u ** 1.9, ease(u * .9)
    return [p[0] + (FAR[0] - p[0]) * x, p[1] + (FAR[1] - p[1]) * (x * .75 + e * .25), p[2] + (FAR[2] - p[2]) * e]
def ry(f): return -32 + 50 * ease(fly(f) * .8)         # turns its face to us, then past us
def rz(f): return -17 * fly(f) ** 1.5
def move(L, a, b):
    for m, fn in (('ADBE Position', pos), ('ADBE Rotate Y', ry), ('ADBE Rotate Z', rz)): q = setp(L, m, None); q.pop('v'); q['k'] = speeds([key(f, fn(f)) for f in range(a, b + 1)])
MASK = {'n': 'Mask 1', 'm': 'ADBE Mask Atom', 'mode': 6813, 'inv': False}
FOOT = lay[19]['src_id']
def mask(L):
    x0, y0, x1, y1 = CARD; r = 27; t = r * .5523
    v = [[x0 + r, y0], [x1 - r, y0], [x1, y0 + r], [x1, y1 - r], [x1 - r, y1], [x0 + r, y1], [x0, y1 - r], [x0, y0 + r]]
    o = [[0, 0], [t, 0], [0, 0], [0, t], [0, 0], [-t, 0], [0, 0], [0, -t]]; i = [[-t, 0], [0, 0], [0, -t], [0, 0], [t, 0], [0, 0], [0, t], [0, 0]]
    L['props'].append(dict(m='ADBE Mask Parade', n='Masks', c=[dict(MASK, c=[dict(m='ADBE Mask Shape', n='Mask Path', v=dict(_shape=True, vtx=v, **{'in': i, 'out': o}, closed=True)), dict(m='ADBE Mask Opacity', n='o', v=100.0)])]))
def foot(id, name, dur=0): d['footage'].append(dict(id=id, name=name, file=name, width=1920, height=1080, duration=dur, frame_rate=30.0 if dur else 0.0, has_audio=False, has_video=True, pixel_aspect=1.0, source_type='FileSource', is_still=not dur, loop=1))
foot(9001, 'thread.mov', 50 / 30); foot(9002, 'hole.png')
def plate(i, name, src, a, b):
    L = copy.deepcopy(lay[19]); L.update(i=i, name=name, src=name, src_id=src, start_time=0.0, in_point=a / FPS, out_point=b / FPS, parent=None); L['props'] = [p for p in L['props'] if p['m'] != 'ADBE Effect Parade'] if src != FOOT else L['props']; return L
def card(i, a, b):
    L = plate(i, 'parcel', FOOT, a, b); L['start_time'] = lay[19]['start_time']; mask(L); setp(L, 'ADBE Anchor Point', [*CEN, 0.0]); move(L, 60, HIT + 2)
    t0 = -L['start_time']; hold = 82 / FPS; L['time_remap_enabled'] = True; L['props'].insert(0, dict(m='ADBE Time Remapping', n='Time Remap', k=speeds([key(0, t0), key(82, t0 + hold), key(200, t0 + hold)])))      # its video plays on, then stays on the white picture
    fx = next(q for q in L['props'] if q['m'] == 'ADBE Effect Parade'); fx['c'].append(dict(m='ADBE Exposure2', n='Exposure', c=[dict(m='ADBE Exposure2-0003', n='Exposure', k=speeds([key(GO, 0.0), key(GO + 7, 1.1)]))])); return L
def thread(i, par, a, b): L = plate(i, 'thread', 9001, a, b); L.update(parent=par, start_time=(66 - .4) / FPS); setp(L, 'ADBE Anchor Point', [0.0] * 3); setp(L, 'ADBE Position', [0.0, 0.0, -9.0]); setp(L, 'ADBE Scale', [100.0] * 3); setp(L, 'ADBE Rotate Y', 0.0); return L
hole = plate(114, 'hole', 9002, 62, SWAP); hole['parent'] = 19; setp(hole, 'ADBE Anchor Point', [0.0] * 3); setp(hole, 'ADBE Position', [0.0, 0.0, -2.5]); setp(hole, 'ADBE Scale', [100.0] * 3); setp(hole, 'ADBE Rotate Y', 0.0)
at = R['layers'].index(lay[19]); R['layers'][at:at] = [thread(111, 110, 66, GO), card(110, 62, GO), hole]
bars = copy.deepcopy(lay[4]); bars.update(i=115, name='bars, behind the parcel', in_point=GO / FPS, out_point=SWAP / FPS)      # the parcel breaks out over the black bars
rest = copy.deepcopy(lay[4]); rest.update(i=116, in_point=SWAP / FPS, out_point=END / FPS + 1); FLY = (112, 113, 115, 110, 111, 114)
at = R['layers'].index(lay[8]) + 1; R['layers'][at:at] = [thread(113, 112, GO, HIT + 2), card(112, GO, HIT + 2), bars]; R['layers'].insert(R['layers'].index(lay[4]), rest)
for L in R['layers']:
    if L['i'] in FLY: continue
    if L['out_point'] >= 2.99 and L['i'] != 104: L['out_point'] = END / FPS + 1
    if L['i'] in (9, 10, 11, 12, 13, 14, 15, 19): L['out_point'] = SWAP / FPS
lay[4]['out_point'] = GO / FPS
for L in R['layers']:
    if L['in_point'] == 0: L['in_point'] = -1.0         # the blur of frame 0 looks a little before 0: without this it is half dark and flashes on every loop
    if L['i'] in (9, 10, 11, 12, 13, 14, 15, 19, 104, 110, 111, 112, 113, 114): L['near_clip'] = 1       # the page swings past the camera: clip it there, don't drop it
    if L.get('three_d_layer') or L['i'] == 3: L['motion_blur'] = True
R['motion_blur'] = True; order = {L['i']: n for n, L in enumerate(R['layers'])}
for L in R['layers']: L['i'] = order[L['i']]; L['parent'] = order[L['parent']] if L.get('parent') is not None else None
R['dur'] = END / FPS; json.dump(d, open(sys.argv[2], 'w'))
