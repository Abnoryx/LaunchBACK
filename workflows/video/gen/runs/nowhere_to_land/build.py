"""Modified copy of a bought scene (Brands Are Beliefs s02): "Your followers are out there. They've got nowhere to land."
python3 build.py <untouched scene.json> <out.json>     The original file is only read; every change is made here, on the copy."""
import copy, json, math, sys
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
d = json.load(open(SRC)); C = {c['id']: c for c in d['comps']}; S = C[1738]; FPS, T = 30, 7.5
RED, WHITE = [.882, .024, 0], [1, 1, 1]
PLANT = 139 / 30                      # the pole hits the moon, on "LAND"
def find(p, m):
    for q in p:
        if q['m'] == m: return q
        if 'c' in q:
            r = find(q['c'], m)
            if r: return r
def setp(L, m, v):                    # v: a value, or keys [(t, v, out influence, in influence)]
    q = find(L['props'], m)
    for k in ('v', 'k', 'x', 'xs', 'syn'): q.pop(k, None)
    if not (isinstance(v, list) and v and isinstance(v[0], tuple)): q['v'] = v; return
    q['k'] = [key(*k) for k in v]
def key(t, v, o=16.7, i=84.0, lin=False):
    n = 1; k = {'t': round(t, 5), 'v': v, 'in': 6612 if lin else 6613, 'out': 6612 if lin else 6613, 'ie': [[0.0, i]] * n, 'oe': [[0.0, o]] * n}
    if isinstance(v, list): k.update(in_st=[0.0] * 3, out_st=[0.0] * 3)
    return k
def shift(L, m, after, by):           # move an original layer's keys later, eases untouched
    for k in find(L['props'], m)['k']:
        if k['t'] > after: k['t'] += by
def text(L, s, color=None, size=None):
    t = L['text']; t['text'] = s; t.pop('lines', None); t.pop('runs', None); q = find(L['props'], 'ADBE Text Document'); v = q.get('v')
    if isinstance(v, dict): v['text'] = s
    if color: t['fill_color'] = color; isinstance(v, dict) and v.update(fill=color)
    if size: t['font_size'] = size; isinstance(v, dict) and v.update(size=size)
def span(L, a, b): L['in_point'], L['out_point'] = a, b
FID = [9000]
def bez(x1, x2, x):                   # eased progress of a key pair (speeds 0)
    lo, hi = 0.0, 1.0
    for _ in range(30):
        u = (lo + hi) / 2; lo, hi = (u, hi) if 3 * u * (1 - u) ** 2 * x1 + 3 * u * u * (1 - u) * x2 + u ** 3 < x else (lo, u)
    return 3 * u * u * (1 - u) + u ** 3
spring = lambda t, w=.42, d=.2: 0.0 if t <= 0 else 1 - math.exp(-d * t) * math.cos(w * t)      # t in frames
def every(L, m, fn, a=0, b=None): setp(L, m, None); q = find(L['props'], m); q.pop('v'); q['k'] = [key(f / FPS, fn(f), lin=True) for f in range(a, (b or round(T * FPS)) + 1)]
sine = lambda f, n, ph=0.0: math.sin(2 * math.pi * n * f / (T * FPS) + ph)                       # n whole cycles a loop
def footage(name, w, h, dur=0):
    FID[0] += 1; d['footage'].append(dict(id=FID[0], name=name, width=w, height=h, duration=dur, frame_rate=30.0 if dur else 0.0, has_audio=False, has_video=True, pixel_aspect=1.0, source_type='FileSource', is_still=not dur, loop=1, file=name)); return FID[0]
orig = {L['i']: L for L in S['layers']}
IMG = copy.deepcopy(orig[15])
def image(name, src, pos, scale, rot=0, three=True, start=0.0, anchor=None, w=None, h=None):
    L = copy.deepcopy(IMG); L.update(name=name, src=name, src_id=src, three_d_layer=three, start_time=start, in_point=0.0, out_point=T, parent=None)
    f = next(f for f in d['footage'] if f['id'] == src) if src >= 9000 else dict(width=w, height=h)
    setp(L, 'ADBE Anchor Point', list(anchor or [f['width'] / 2, f['height'] / 2, 0.0])); setp(L, 'ADBE Position', pos); setp(L, 'ADBE Scale', [scale] * 3); setp(L, 'ADBE Rotate Z', rot); return L
def comp(src, id, name, **kw):
    c = copy.deepcopy(C[src]) if src else dict(copy.deepcopy({k: v for k, v in S.items() if k != 'layers'}), layers=[]); c.update(id=id, name=name, **kw); d['comps'].append(c); C[id] = c; return c
def use(L, cid): L['src_id'] = cid; L['src'] = C[cid]['name']; return L

GLOBE, Q0, Q1 = footage('globe.mov', 1000, 1000, T), footage('q0.mov', 400, 400, T), footage('q1.mov', 400, 400, T)
PAGE, FLOAT, MATTE = footage('page.mov', 1000, 1400, 100 / 30), footage('floater.mov', 1000, 1000, 10.0), footage('visor_matte.png', 3156, 2608)
RINGF, RINGV, CAPO, CAPL, DUSTF = footage('ring.mov', 1500, 1500, T), footage('ringv.mov', 1500, 1500, T), footage('capout.mov', 1080, 560, 70 / 30), footage('capland.mov', 1080, 700, 100 / 30), footage('dust.mov', 900, 420, 28 / 30)

# ---------------------------------------------------------------- camera: the scene's own moves, the hold on the moon a touch longer
n4, n5, n6, n7, cam = (orig[i] for i in (4, 5, 6, 7, 8)); LATE = .2
for L, m in ((n4, 'ADBE Position'), (n5, 'ADBE Position'), (n6, 'ADBE Position')): shift(L, m, 1.7 if L is not n5 else 2.5, LATE)
q7 = find(n7['props'], 'ADBE Position')['k']; q7[2]['t'] += LATE; q7[3]['t'] += LATE
BACK = (3.87, 4.63)                    # whip back to the flag
def back(L, idx, to): ks = find(L['props'], 'ADBE Position')['k']; last = ks[-1]['v']; ks += [key(BACK[0], list(last), 30, 84), key(BACK[1], to, 16, 84)]
q7[3]['v'] = [50.0, -110.0, 20.24283]
back(n5, 0, [50.0, 50.0, 0.0]); back(n6, 0, [50.0, 50.0, 0.0]); back(n7, 0, [50.0, 50.0, 20.24283])

# opening push: cubic ease-out baked per frame, so its first speed (about 3.5 % a frame) equals the visor zoom's last speed
cub = lambda u: 1 - (1 - u) ** 3
quad = lambda u: 1 - (1 - u) ** 2
def bake(ks, n=20, ease=cub):
    a, b = ks[0]['v'], ks[1]['v']; mix = lambda e: [x + (y - x) * e for x, y in zip(a, b)] if isinstance(a, list) else a + (b - a) * e
    return [key(f / FPS, mix(ease(f / n)), lin=True) for f in range(n)] + [dict(ks[1], **{'in': 6612, 't': n / FPS})] + ks[2:]
q7r = find(n7['props'], 'ADBE Position'); q7r['k'] = bake(q7r['k'])

# ---------------------------------------------------------------- 1 globe of questions + ring of words
earth = image('globe', GLOBE, [540.0, 960.0, 0.0], 100.0)
spin = orig[21]; RING = []
words = image('ring words', RINGF, [4.0, 2.0, 0.0], 100.0); words['parent'] = 21          # both words are one clip: letters pop in and bob (props.js)
def turn(f):                          # the ring never stops: a springy flip to "followers", a steady roll, a full whip on the swing back
    u = max(0.0, min(1.0, (f - BACK[0] * FPS) / 26)); return -150 * spring(f - 13, .16, .13) - 1.0 * max(0, f - 13) - 285 * (3 * u * u - 2 * u ** 3)
every(spin, 'ADBE Rotate Z', turn)
for a, src in ((72, Q0), (286, Q1)):                                                  # they slide in with "your": 511 px of path = 64 degrees
    ks = []
    for f in range(27):
        t = math.radians(a + 64 * (1 - quad(f / 26))); ks.append(key(f / FPS, [4 + 560 * math.sin(t), 2 - 560 * math.cos(t), 0.0], lin=True))
    L = image('ring q', src, [0, 0, 0], 66.0, 0); q = find(L['props'], 'ADBE Position'); q.pop('v'); q['k'] = ks; L['parent'] = 21; RING.append(L)

# ---------------------------------------------------------------- 2 the moon: "are out there"
c1, c1r = comp(1660, 8001, 'cap out'), comp(1699, 8002, 'cap out r'); c2 = comp(1660, 8003, 'cap land'); text(c1r['layers'][1], 'are out\nthere')
def capclip(c, src, h, y0, at):       # the words as a letter-by-letter clip, on the spot the caption had
    L = image('words', src, [540.0, y0 + h / 2, 0.0], 100.0, three=False, start=at + 3.23333); L.update(i=0, in_point=at + 3.23333, out_point=45.0); c['layers'] = [L]
capclip(c1, CAPO, 560, 580, 44 / FPS); capclip(c2, CAPL, 700, 480, PLANT - 1 / FPS)
cap, capr = orig[17], orig[18]
setp(cap, 'ADBE Fill-0002', WHITE + [1.0]) if find(cap['props'], 'ADBE Fill-0002') else None
land = copy.deepcopy(cap); use(cap, 8001); use(capr, 8002); use(land, 8003)
land['i'] = 117
OUT1 = 3.2
capr['start_time'] += .23; setp(capr, 'ADBE Fill-0002', [.07, .07, .09, 1.0]); q = find(cap['props'], 'ADBE Position'); q['v'] = [q['v'][0] + 6, q['v'][1] + 50, q['v'][2]]; setp(cap, 'ADBE Scale', [77.0] * 3); span(cap, 0, OUT1); span(capr, 0, OUT1); span(land, PLANT - 1 / 30, T)
if find(land['props'], 'ADBE Fill-0002'): setp(land, 'ADBE Fill-0002', RED + [1.0])
setp(land, 'ADBE Scale', [44.0] * 3)

# ---------------------------------------------------------------- 3 the labels
ADV = json.load(open(__file__.replace('build.py', 'adv.json')))
sm = lambda u: (lambda c: c * c * (3 - 2 * c))(max(0.0, min(1.0, u)))
def label(i, box, s, fg, bg, a, b, by, dx=0, dy=0, low=0.0):
    L, B = orig[i], orig[box]; text(L, s, fg); w0 = find(B['props'], 'ADBE Vector Rect Size')['v']; p0 = find(B['props'], 'ADBE Position')['v']; w = ADV[s] * 1.64; pad = 34
    setp(B, 'ADBE Vector Rect Size', [w + 2 * pad, w0[1]]); setp(B, 'ADBE Position', [w / 2, p0[1], p0[2]]); setp(B, 'ADBE Vector Fill Color', bg + [1.0])
    ks = find(L['props'], 'ADBE Position')['k']; v0, v1 = ([k['v'][0] + dx, k['v'][1] + dy, k['v'][2]] for k in ks); f0 = round((ks[0]['t'] + by) * FPS); out = round(BACK[0] * FPS); sz = find(L['props'], 'ADBE Scale')['v']
    def pos(f):                       # springs in, keeps bobbing, "to" also stays low until the camera has settled, then all leave with the astronaut
        e, o, x = spring(f - f0, .3, .24 if low else .36), low * (1 - sm((f - f0 - 7) / 8)), max(0, f - out) / 11; x = 856 * x * x * x - (0 if low else 48 * sm((f - 78) / 6) * (1 - sm((f - 97) / 10))); y = 5 * sine(f, 7)
        return [v0[0] + (v1[0] - v0[0]) * e + .309 * (o + y) + x, v0[1] + (v1[1] - v0[1]) * e + .951 * (o + y) - .325 * x, v1[2]]
    every(L, 'ADBE Position', pos, f0, out + 14); every(L, 'ADBE Rotate Z', lambda f: -18 + (16 if low else 9) * (1 - spring(f - f0, .5, .17 if low else .32)) + 1.6 * sine(f, 6, i * 1.3), f0, out + 14)
    every(L, 'ADBE Scale', lambda f: [v * (.55 + .45 * spring(f - f0, .55, .2)) * (1 + .018 * sine(f, 12, i)) for v in sz], f0, out + 14); span(L, a, b); span(B, a, b)
label(13, 14, "THEY’VE GOT", WHITE, RED, 2.07 + LATE, 4.3, LATE, 38, -18); label(11, 12, 'NOWHERE', RED, WHITE, 2.43 + LATE, 4.3, LATE, 186, -20); label(9, 10, 'TO', WHITE, RED, 2.97 + LATE, 4.3, LATE, 26, -12, 105.0)
fl = orig[15]; fl['src_id'] = FLOAT; fl['src'] = 'floater.mov'; span(fl, 1.45, 4.4); fl['start_time'] = 0.0
setp(fl, 'ADBE Anchor Point', [500.0, 500.0, 0.0]); fs, fp, fr = (find(fl['props'], m)['v'] for m in ('ADBE Scale', 'ADBE Position', 'ADBE Rotate Z'))
setp(fl, 'ADBE Scale', [v * 2 for v in fs]); every(fl, 'ADBE Position', lambda f: [fp[0] - 34 + 10 * sine(f, 4), fp[1] + 17 * sine(f, 5, .6), fp[2]]); every(fl, 'ADBE Rotate Z', lambda f: fr + 6 * sine(f, 4, 1.0))

# ---------------------------------------------------------------- 4 flag planted on "land", unfolds into a course page
a2 = comp(1580, 8010, 'astro page', w=1700); body = {L['i']: L for L in a2['layers']}
wave = lambda L: every(L, 'ADBE Rotate Z', lambda f: 84 + 17 * math.sin(2 * math.pi * f / 15), 210, 340); wave(body[6])
for q_ in C[1580]['layers']: q_['name'] == 'hand' and wave(q_)
pk = .62; pg = image('page', PAGE, [189.02, -73.89, 0.0], 46 * pk, three=body[5].get('three_d_layer'), start=PLANT + 3.23333, anchor=[120 + 189.5 / pk, 130 + 254 / pk, 0.0])
pg['parent'] = 3; pg['i'] = 5; setp(pg, 'ADBE Orientation', [0.0, 0.0, 250.0]); setp(pg, 'ADBE Rotate Z', 91.0)
pg['in_point'], pg['out_point'] = 0, 45
a2['layers'] = [body[3], pg, body[6], body[7]]
ast = use(orig[16], 8010); setp(ast, 'ADBE Anchor Point', [540.0, 960.0, 0.0]); P0 = [390.19, 1269.07, -1792.0]
up = lambda h: [P0[0] + h * math.sin(math.radians(-18)), P0[1] - h * math.cos(math.radians(-18)), P0[2]]   # up on screen: the camera is rolled -18 here
def hops(t, h0, t0, hs):              # t frames after touch-down: falls from h0 in t0 frames, then ever smaller low-gravity hops [(height, frames)]
    if t < 0: return h0 * min(1.0, -t / t0) ** 1.5
    for h, n in hs:
        if t < n: return h * 4 * (t / n) * (1 - t / n)
        t -= n
    return 0.0
pf = round(PLANT * FPS)
every(ast, 'ADBE Position', lambda f: up(hops(f - pf, 1500, 20, [(38, 9), (12, 6)])), round(BACK[0] * FPS)); fz = find(ast['props'], 'ADBE Rotate Z').get('v') or 0.0; f_end = pf + 26
every(ast, 'ADBE Rotate Z', lambda f: fz + (-9 * (1 - (max(0, pf - f) / 20)) * math.exp(-.16 * max(0, f - pf)) * math.cos(.38 * (f - pf)) if f < f_end else 0.0), round(BACK[0] * FPS))
span(ast, BACK[0], T)
for L in C[1580]['layers']:
    if L['i'] in (0, 1, 4): L['enabled'] = False          # third-party logo off (only the shadow uses this comp now)
sh = orig[19]; span(sh, PLANT, T); sh['parent'] = None
# the shadow stays where the astronaut lands: same numbers as its parent, without the drop
anchor16 = image('shadow base', 1717, list(P0), 56.0, -17.0, anchor=[540.0, 960.0, 0.0], w=1, h=1); anchor16.update(i=119, null_layer=True); sh['parent'] = 119

ip = lambda x, y: (np.array([x - 512, y - 768]) * .46)               # flag astronaut: image px -> astro comp px -> world
def rot(v, deg): a = math.radians(deg); return np.array([v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a)])
def comp_pt(x, y): v = np.array([98.84, 143.89]) + rot(ip(x, y), 255 + 86); return np.array([540, 748]) + 1.94 * rot(v - 50, 19)
def astro_world(x, y): return np.array(P0[:2]) + .56 * rot(comp_pt(x, y) - np.array([540, 960]), -17)
V = astro_world(430.5, 366.5); k = .46 * 1.94 * .56; sc = 2 * 97.5 * k / 3156; D1 = 1050 * sc; ROLL = -18.0
D0 = 860.0                            # distance from the camera to the flag plane during the hold; the visor sits at screen (330, 800)
HOLD = np.append(V - rot(np.array([330 - 540, 800 - 960]) / 1050 * D0, ROLL), P0[2] - D0)
def at(sx, sy, dist): return [float(x) for x in np.append(HOLD[:2] + rot(np.array([sx - 540, sy - 960]) / 1050 * dist, ROLL), HOLD[2] + dist)]   # world point seen at that screen spot in the hold
setp(land, 'ADBE Position', at(425, 1562, 560))       # standing on the moon: the floor is 370 below the camera line, so y 1654 at this depth

# ---------------------------------------------------------------- drifting astronauts, then everyone lands
def floater(i, pos, scale, rot, a, b, flip=False):
    L = image('floater', FLOAT, pos, scale, rot); L['i'] = i; sc = [scale * (-1 if flip else 1), scale, scale]; setp(L, 'ADBE Scale', sc); span(L, a, b); return L
def drifter(i, p, q, scale, a0, a1, flip, sh):
    L = floater(i, [0, 0, 0], scale * 2, 0.0, 1.2, 3.3, flip); g = lambda f: (f - 36) / 48; L['start_time'] = -sh
    every(L, 'ADBE Position', lambda f: [x + (y - x) * g(f) + w * sine(f, 6, i) for x, y, w in zip(p, q, (0, 26, 0))], 36, 99); every(L, 'ADBE Rotate Z', lambda f: a0 + (a1 - a0) * g(f), 36, 99); return L
DRIFT = [drifter(130, [-520.0, 660.0, -900.0], [330.0, 440.0, -900.0], 13.0, -50.0, 60.0, False, .5), drifter(131, [1330.0, 300.0, -600.0], [650.0, 560.0, -600.0], 10.0, 50.0, -90.0, True, 1.1),
         drifter(132, [-110.0, 1260.0, -1950.0], [470.0, 1080.0, -1950.0], 15.0, -70.0, 30.0, False, 1.7)]
BLOB = footage('contact.png', 600, 140); BLOBS = []
def lander(i, to, scale, at, flip, dx, hop):
    r = math.radians(-18); U = lambda h, s: [to[0] + h * math.sin(r) + s, to[1] - h * math.cos(r), to[2]]; n = round(at * FPS); HS = [(hop, 12), (hop * .4, 9), (hop * .16, 7)] + [(hop * .3, 11), (0, 4)] * 6
    L = floater(i, [0, 0, 0], scale * 2, 0.0, at - .8, T, flip); L['start_time'] = -(i % 3) * .8; e = -1 if flip else 1; e_ = round(T * FPS)
    h = lambda f: hops(f - n, 1000, 24, HS); every(L, 'ADBE Position', lambda f: U(h(f), dx * max(0, n - f) / 24), n - 24, e_)
    every(L, 'ADBE Rotate Z', lambda f: -18 + e * (-170 * max(0, n - f) / 24 + (14 * math.exp(-.12 * (f - n)) * math.sin(.5 * (f - n)) + 4 * math.sin(.42 * (f - n)) if f >= n else 0)), n - 24, e_)
    def sq(f):                        # squash on the touch-down, stretch in the fall
        k = .22 * math.exp(-.35 * (f - n)) * math.cos(.75 * (f - n)) if f >= n else -.07; return [scale * 2 * e * (1 + k * .6), scale * 2 * (1 - k), scale * 2]
    every(L, 'ADBE Scale', sq, n - 24, e_); return L
def dust(i, pos, scale, t): L = image('dust', DUSTF, pos, scale, -18.0, start=t, anchor=[450.0, 330.0, 0.0]); L['i'] = i; span(L, t, t + 27 / 30); return L
DUST = []
LAND = []
for n, (x, dist, size, t, fl_, dx) in enumerate(((640, 935, 12.0, .45, False, 120.0), (930, 900, 13.0, .30, True, 160.0), (900, 560, 10.5, .6, True, 60.0))):
    floor, half = 960 + 370 * 1050 / dist, 8.1 * size * 1050 / dist * 1.0; LAND.append(lander(140 + n, at(x, floor - half * .92, dist), size, PLANT + t, fl_, dx, 95.0 * dist / 900)); DUST.append(dust(170 + n, at(x, floor + 6, dist - 8), size * 4.6 * (dist / 900) ** .5, PLANT + t))
    b = image('contact', BLOB, at(x + 10, floor - 4, dist + 6), size * 2.6, -18.0); b['i'] = 145 + n; setp(b, 'ADBE Opacity', [(PLANT + t - .25, 0.0, 16, 50), (PLANT + t, 85.0, 16, 50)]); span(b, PLANT + t - .25, T); BLOBS.append(b)

# ---------------------------------------------------------------- 5 into the visor: inside is frame 0 of this scene, so it loops
inner = comp(None, 8020, 'visor world', w=3156, h=2608)
def world(c, t):                      # camera world position from the null chain at time t (nulls: position, z rotation, anchor 50,50)
    m = np.eye(4)
    for L in c: m = m @ mat(L, t)
    return m
def ev(L, m, t):
    q = find(L['props'], m)
    if 'k' not in q: return q.get('v')
    ks = q['k']
    if t <= ks[0]['t']: return ks[0]['v']
    if t >= ks[-1]['t']: return ks[-1]['v']
    raise ValueError('only at rest')
def mat(L, t):
    p = ev(L, 'ADBE Position', t); z = math.radians(ev(L, 'ADBE Rotate Z', t) or 0); a = [0, 0, 0] if L['type'] == 'CameraLayer' else find(L['props'], 'ADBE Anchor Point')['v']
    A = np.eye(4); A[:3, 3] = p; Rz = np.eye(4); Rz[:2, :2] = [[math.cos(z), -math.sin(z)], [math.sin(z), math.cos(z)]]; B = np.eye(4); B[:3, 3] = [-a[0], -a[1], -a[2]]; return A @ Rz @ B
chain = [n4, n5, n6, n7, cam]
ZOOM = (172 / 30, T)
rest = world(chain, 7.0)[:3, 3]; base4 = np.array(ev(n4, 'ADBE Position', 7.0)); off = rest - base4
hold = HOLD
ks = find(n4['props'], 'ADBE Position')['k']; e4 = ks[-1]['v']
c4 = lambda w: [float(x) for x in np.array(w) - off]
ks += [key(BACK[0], list(e4), 30, 84), key(BACK[1], c4(hold), 16, 84)]
hold2 = hold + np.array([0, 0, 50.0]); n0, n1 = round(ZOOM[0] * FPS), round(ZOOM[1] * FPS)
ks.append(key(BACK[1] + .04, c4(hold), lin=True))
for f in range(n0, n1 + 1):
    u = (f - n0) / (n1 - n0); e = 3 * u * u - 2 * u ** 3 + .6 * (u ** 3 - u * u)     # log-distance: starts soft, ends at the opening push's speed
    dist = (D0 - 50) * (D1 / (D0 - 50)) ** e; c = 1 - (1 - min(1, u / .62)) ** 2 if u < .62 else 1.0; c = c * c * (3 - 2 * c)
    x0 = (hold2[:2] - V); xy = V + x0 * (1 - c) * (dist / (D0 - 50))
    ks.append(key(f / FPS, c4([xy[0], xy[1], P0[2] - dist]), lin=True))
# inside: the opening frame, frozen camera, live globe
ic = copy.deepcopy(cam); w0 = world(chain, 0.0)[:3, 3]; ic['parent'] = None; setp(ic, 'ADBE Position', [float(x) for x in w0]); ic['i'] = 0; span(ic, 0, T)
isp = copy.deepcopy(spin); setp(isp, 'ADBE Rotate Z', 0.0); iyr = image('ring words', RINGV, [4.0, 2.0, 0.0], 100.0); iyr['parent'] = 21; iyr['i'] = 23
inner['layers'] = [ic, isp, iyr] + copy.deepcopy(RING) + [copy.deepcopy(earth), copy.deepcopy(orig[28]), copy.deepcopy(orig[29])]
CEN = [1578.0, 1304.0, 0.0]
VIS0 = 172                            # visor.mov = this comp rendered once from frame 172 (render.sh step 1), so the main pass only reads a picture
VW = footage('visor.mov', 3156, 2608, (225 - VIS0) / 30)
vis = image('visor.mov', VW, [float(V[0]), float(V[1]), P0[2] - .05], sc * 100, ROLL, anchor=CEN, w=3156, h=2608); vis.update(i=150, start_time=VIS0 / FPS)
mt = image('visor matte', MATTE, [float(V[0]), float(V[1]), P0[2] - .05], sc * 100, ROLL); mt.update(i=151, enabled=False, is_track_matte=True)
vis.update(has_track_matte=True, matte_layer=151, track_matte_type=5013)
setp(vis, 'ADBE Opacity', [(ZOOM[0] + .1, 0.0, 16, 50), (ZOOM[0] + .75, 100.0, 16, 50)]); span(vis, ZOOM[0] + .1, T); span(mt, 0, T)

# ---------------------------------------------------------------- the globe rises into the sky above the flag, so the page never covers its words
SKY = at(715, 430, 2652)
for L, m in ((spin, .66), (earth, .66)):
    p, z = ev(L, 'ADBE Position', 0), ev(L, 'ADBE Scale', 0); assert abs(p[2]) < 1, p
    setp(L, 'ADBE Position', [(BACK[0], list(p), 33, 60), (PLANT - 4 / 30, [SKY[0], SKY[1], p[2]], 33, 60)]); setp(L, 'ADBE Scale', [(BACK[0], list(z), 33, 60), (PLANT - 4 / 30, [v * m for v in z], 33, 60)])

thump = lambda f: 1 + .035 * abs(sine(f, 6)) * sm(f / 10)          # the globe breathes on the beat
every(earth, 'ADBE Scale', lambda f: [100 * (1 - .34 * sm((f - BACK[0] * FPS) / (pf - 4 - BACK[0] * FPS))) * thump(f)] * 3)

# ---------------------------------------------------------------- assemble
SHAKE = [(104, 9.0), (pf, 26.0)] + [(round((PLANT + t) * FPS), 11.0) for t in (.30, .45, .6)]
def sway(f):                          # hand-held drift: never still, gone by the middle of the zoom so the loop point stays exact
    a = sm(f / 22) * (1 - sm((f - ZOOM[0] * FPS) / 20)); k = sum(p * math.exp(-.3 * (f - n)) for n, p in SHAKE if f >= n) * a
    return a, [a * 30 * sine(f, 5) + k * math.sin(f * 2.9), a * 19 * sine(f, 7, 1.0) + k * math.cos(f * 2.3), -1050 + a * 55 * sine(f, 5, 2.0)], a * 1.5 * sine(f, 6, .5) + k * .07 * math.sin(f * 2.1)
every(cam, 'ADBE Position', lambda f: sway(f)[1]); every(cam, 'ADBE Rotate Z', lambda f: sway(f)[2])
for i in (24, 25, 26, 27): orig.pop(i)
del orig[22], orig[23]; words['i'] = 23; earth['i'] = 27
for n, L in enumerate(RING): L['i'] = 160 + n
order = [orig[i] for i in range(0, 15)] + [orig[15], mt, vis] + DUST + LAND + BLOBS + [dust(180, at(330, 1330, D0 - 12), 84.0, PLANT), ast, land, sh, cap, capr, anchor16] + DRIFT + [orig[20], spin] + RING + [words, earth, orig[28], orig[29]]
def renumber(layers):
    m = {L['i']: n for n, L in enumerate(layers)}; assert len(m) == len(layers), 'duplicate index'
    for L in layers:
        L['i'] = m[L['i']]
        if L.get('parent') is not None: L['parent'] = m[L['parent']]
        if L.get('matte_layer') is not None: L['matte_layer'] = m[L['matte_layer']]
inner['layers'] = [L for L in inner['layers']]
for n, L in enumerate(inner['layers']):
    if L['name'] == 'ring q': L['i'] = 160 + n
renumber(order); renumber(inner['layers']); renumber(a2['layers'])
for L in order:
    if L['out_point'] > 3.4 and L['out_point'] < 3.44: L['out_point'] = T
for L in inner['layers']:
    L['out_point'] = T
    if L['name'] == 'ring q': q = find(L['props'], 'ADBE Position'); q['v'] = q.pop('k')[0]['v']      # frozen where frame 0 has them
for L in order: L['in_point'] = -1.0 if L['in_point'] <= 0 else L['in_point']                       # blur samples before t=0 need the camera too
S['layers'] = order; S['dur'] = T; S['motion_blur'] = True; S['shutter_angle'] = 360; S['shutter_phase'] = -180
for L in order: L['motion_blur'] = not L.get('adjustment_layer') and L['name'] not in ('actual halftone.jpg', 'star')
inner['dur'] = T
d['comps'] = [c for c in d['comps'] if c is not S] + [S]
json.dump(d, open(OUT, 'w')); print('visor', V, 'scale', sc, 'end distance', D1, 'layers', len(order))
