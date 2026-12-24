"""Modified copy of a bought scene (No Upfront Payment s09): "They save your videos. Give them somewhere to start."
python3 build.py <untouched shot_09.json> <out.json>     The original file is only read; every change is made here, on the copy."""
import copy, json, math, sys
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]
d = json.load(open(SRC)); C = {c['id']: c for c in d['comps']}; R0, P0 = C[2], C[903]; FPS, NF = 30, 174; T = NF / FPS
RED, WHITE = [.882, .024, 0], [1, 1, 1]
SPIN0, LAUNCH, DOCK, OPEN = 72, 80, 102, 104          # the dip starts, the bookmark takes off, the phone meets it, the red box opens (props.js has OPEN too)
# ------------------------------------------------------------ helpers
def find(p, m):
    for q in p:
        if q['m'] == m: return q
        if 'c' in q:
            r = find(q['c'], m)
            if r: return r
def key(t, v, lin=True, o=16.7, i=84.0):
    k = {'t': round(t, 5), 'v': v, 'in': 6612 if lin else 6613, 'out': 6612 if lin else 6613, 'ie': [[0.0, i]], 'oe': [[0.0, o]]}
    if isinstance(v, list): k.update(in_st=[0.0] * 3, out_st=[0.0] * 3)
    return k
def setp(L, m, v):
    q = find(L['props'], m)
    for k in ('v', 'k', 'x', 'xs', 'syn'): q.pop(k, None)
    q['v'] = v
def every(L, m, fn, a=-2, b=NF + 1):
    q = find(L['props'], m); vs = [fn(f) for f in range(a, b + 1)]
    for k in ('v', 'k', 'x', 'xs', 'syn'): q.pop(k, None)
    flat = lambda v: v if isinstance(v, list) else [v]
    if max(abs(x - y) for v in vs for x, y in zip(flat(v), flat(vs[0]))) < 1e-6: q['v'] = vs[0]; return
    q['k'] = [key(f / FPS, v) for f, v in zip(range(a, b + 1), vs)]
    dist = lambda x, y: math.dist(x, y) if isinstance(x, list) else y - x      # one key per frame: carry the real speed through it, or every move stops and restarts 30 times a second
    for x, y in zip(q['k'], q['k'][1:]): sp = dist(x['v'], y['v']) * FPS; x['oe'], y['ie'] = [[sp, 33.3]], [[sp, 33.3]]
cl = lambda u: max(0.0, min(1.0, u))
out3 = lambda u: 1 - (1 - cl(u)) ** 3
sm = lambda u: cl(u) ** 2 * (3 - 2 * cl(u))
def glide(t, n, w=.08, tau=18): return 0.0 if t <= 0 else (1 - w) * out3(t / n) + w * (1 - math.exp(-t / tau))      # arrives in n frames; the last w of the way drifts in and runs out
KER = np.exp(-.5 * (np.arange(-6, 7) / 1.7) ** 2); KER /= KER.sum()
def soft(fn): return lambda f: (lambda v: v.tolist() if v.ndim else float(v))(sum(k * np.array(fn(f + j), float) for j, k in zip(range(-6, 7), KER)))      # rounds a start and an end over a few frames
mix = lambda a, b, u: [x + (y - x) * u for x, y in zip(a, b)]
def text(L, s, color=None, size=None):
    t = L['text']; t['text'] = s; t.pop('lines', None); t.pop('runs', None); v = find(L['props'], 'ADBE Text Document').get('v')
    if isinstance(v, dict): v['text'] = s
    if color: t['fill_color'] = color; isinstance(v, dict) and v.update(fill=color)
    if size: t['font_size'] = size; isinstance(v, dict) and v.update(size=size)
def shift(p, dt):
    for q in p:
        for k in q.get('k') or []: k['t'] += dt
        if 'c' in q: shift(q['c'], dt)
lay = lambda c, i: copy.deepcopy(next(L for L in c['layers'] if L['i'] == i))
IDS = iter(range(100, 400)); FID = iter(range(9001, 9100))
def footage(name, w, h, dur=0):
    n = next(FID); d['footage'].append(dict(id=n, name=name, width=w, height=h, duration=dur, frame_rate=30.0 if dur else 0.0, has_audio=False, has_video=True, pixel_aspect=1.0, source_type='FileSource', is_still=not dur, loop=1, file=name)); return n, w, h
IMG = next(L for L in C[937]['layers']); NUL = lay(R0, 28); CAM = lay(R0, 32)
def base(L, name, parent=None, a=-.1, b=T + .1):
    L.update(i=next(IDS), name=name, parent=parent and parent['i'], start_time=0.0, in_point=a, out_point=b, enabled=True, three_d_layer=True, motion_blur=True, blending_mode=5212); L.pop('has_track_matte', None); return L
def null(name, parent=None, pos=(0, 0, 0)):
    L = base(copy.deepcopy(NUL), name, parent)
    for m, v in (('ADBE Anchor Point', [0.0] * 3), ('ADBE Position', list(map(float, pos))), ('ADBE Scale', [100.0] * 3), ('ADBE Rotate X', 0.0), ('ADBE Rotate Y', 0.0), ('ADBE Rotate Z', 0.0)): setp(L, m, v)
    return L
def image(name, F, parent, pos, scale, rot=0.0, a=-.1, b=T + .1, anchor=None):
    L = base(copy.deepcopy(IMG), name, parent, a, b); L.update(src=name, src_id=F[0]); sc = scale if isinstance(scale, list) else [scale] * 3
    for m, v in (('ADBE Anchor Point', list(anchor or (F[1] / 2, F[2] / 2, 0.0))), ('ADBE Position', list(map(float, pos))), ('ADBE Scale', sc), ('ADBE Rotate X', 0.0), ('ADBE Rotate Y', 0.0), ('ADBE Rotate Z', float(rot)), ('ADBE Orientation', [0.0] * 3), ('ADBE Opacity', 100.0)): setp(L, m, v)
    L['props'] = [q for q in L['props'] if q['m'] != 'ADBE Effect Parade']; return L
def span(L, a, b): L['in_point'], L['out_point'] = a / FPS, b / FPS; return L
SCREEN, STREAK, GLOW, BM, BMR = footage('screen.mov', 860, 1864, T), footage('streak.png', 1600, 300), footage('glow.png', 1000, 1000), footage('bm.png', 500, 560), footage('bmred.png', 500, 560)

# ------------------------------------------------------------ the world (z = 0 is 1:1 on screen)
SX, SY = 383 / 860, 811 / 1864                         # screen px -> phone units (the model is 397 x 827 units, measured)
PS, PL, FULL = 1.5, 1.22, 2.88                         # phone scale: resting, sideways, filling the frame
ANG, FAR = math.radians(48), 2000.0                    # the Launch: the angle of the arrow in our logo, and how far
A0 = np.array([540.0, 1225.0, 0.0]); C0 = np.array([540.0, 960.0, 0.0]); dirv = np.array([math.cos(ANG), -math.sin(ANG), 0.0])
OFF = [(-30, 52, -9), (24, 26, 7), (-12, 0, -4), (5, -26, 3)]; LANDS = [40, 51, 58, 68]; BMK = 32.0; UP = lambda f, at: glide(f - (at - 15), 17, .07, 12)
def pscale(f): return FULL + (PS - FULL) * glide(f - 8, 30, .07, 20) + (PL - PS) * swing(f)
def swing(f): return glide(f - (LAUNCH + 3), DOCK - LAUNCH - 1, .03, 8)
def ppos(f):                                          # shrinks like the original; then dragged along on a slightly hanging path
    s = swing(f); return (C0 + (A0 - C0) * glide(f - 8, 30, .07, 20) + (A1 - A0) * s + 150 * math.sin(math.pi * cl(s)) * np.array([math.sin(ANG), math.cos(ANG), 0])).tolist()
def prz(f):                                           # the drag turns it a quarter; it leans past once and comes back
    t = f - LAUNCH - 3; past = 5 * math.sin(math.pi * cl((t - 14) / 16)); return -5 * glide(f - 12, 34, .1, 20) * (1 - sm(t / 17)) + 90 * sm(t / 17) ** .8 + past
def prx(f): return -13 * glide(f - 8, 32, .1, 22) * (1 - swing(f))
def pry(f): return 15 * glide(f - 8, 32, .1, 22) * (1 - swing(f)) - 24 * math.sin(math.pi * cl((f - LAUNCH - 3) / 22))
def Rx(a): a = math.radians(a); return np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
def Ry(a): a = math.radians(a); return np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
def Rz(a): a = math.radians(a); return np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
A1 = A0; Pz, Ps, Px, Py = soft(prz), soft(pscale), soft(prx), soft(pry); Pp = soft(ppos)
def out_of_phone(local, f): return np.array(Pp(f)) + Rz(Pz(f)) @ (Ps(f) * (Rx(Px(f)) @ Ry(Py(f)) @ np.array(local, float)))
zc = lambda n: -14.0 - 4 * n                           # each save lies on top of the one before
H0 = out_of_phone([OFF[3][0], OFF[3][1], zc(3)], SPIN0)
D = H0 + FAR * dirv; PLAY = np.array([(1545 - 932) * SY * PL, (395 - 430) * SX * PL, 0]); A1 = np.array([D[0] - PLAY[0], D[1] - PLAY[1], 0.0])      # the phone meets the bookmark exactly where the play button will be
def launch(f): return -44 * sm((f - SPIN0) / 7) * (1 - cl((f - LAUNCH) / 2)) + FAR * glide(f - LAUNCH, 15, .04, 7)
REL = LAUNCH + 4                                       # the grey ones lose their grip

rig = null('phone'); every(rig, 'ADBE Position', Pp); every(rig, 'ADBE Rotate Z', Pz); every(rig, 'ADBE Scale', lambda f: [100 * Ps(f)] * 3)
tilt = null('phone tilt', rig); every(tilt, 'ADBE Rotate X', Px); every(tilt, 'ADBE Rotate Y', Py)
ph = base(lay(P0, 3), 'iphone_16_plus.glb', tilt)
for m, v in (('ADBE Position', [0.0] * 3), ('ADBE Rotate X', 0.0), ('ADBE Rotate Y', 0.0), ('ADBE Rotate Z', 0.0), ('ADBE Scale', [100.0] * 3)): setp(ph, m, v)
scr = image('screen.mov', SCREEN, tilt, (0, 0, -3.5), [100 * SX, 100 * SY, 100.0])
NULLS, MARKS = [rig, tilt], []
def mark(n, F, parent, tag, a, b):                     # flies up from below like the original's, settles on the pile
    ox, oy, r = OFF[n]; at = LANDS[n]; L = image(tag, F, parent, (0, 0, 0), BMK, a=-.1)
    every(L, 'ADBE Position', lambda f: [ox + (1 - UP(f, at)) * (60 - 38 * n), oy + 640 * (1 - UP(f, at)), zc(n) - 50 * (1 - UP(f, at))]); every(L, 'ADBE Rotate Z', lambda f: r + (14 if n % 2 else -16) * (1 - glide(f - (at - 15), 22, .2, 12))); return span(L, a, b)
for n in range(3): MARKS.append(mark(n, BM, tilt, f'save {n + 1}', LANDS[n] - 15, REL))
MARKS.append(mark(3, BM, tilt, 'save 4', LANDS[3] - 15, SPIN0))
v0 = (np.array(Pp(REL)) - np.array(Pp(REL - 1)))
for n in range(3):                                     # constant gravity; each keeps a bit of the phone's speed and turns its own way
    wait, keep, spin = ((0, .22, -3.4), (3, .34, 4.8), (1, .12, 2.3))[n]; t = lambda f, w=wait: max(0, f - REL - w); g = null(f'fall {n + 1}')
    every(g, 'ADBE Position', lambda f: [v0[0] * keep * t(f), v0[1] * keep * t(f) + .5 * 5.4 * t(f) ** 2, 0.0])
    a = null(f'left {n + 1}', g, Pp(REL)); setp(a, 'ADBE Rotate Z', Pz(REL)); setp(a, 'ADBE Scale', [100 * Ps(REL)] * 3); b = null(f'left tilt {n + 1}', a); setp(b, 'ADBE Rotate X', Px(REL)); setp(b, 'ADBE Rotate Y', Py(REL)); NULLS += [g, a, b]
    ox, oy, r = OFF[n]; L = image(f'falling {n + 1}', BM, b, (ox, oy, zc(n)), BMK); every(L, 'ADBE Rotate Z', lambda f: r + spin * t(f)); MARKS.append(span(L, REL, REL + 36))
# the hero: rests grey, dips, turns red, launches, waits for the phone
hz = lambda f: Pz(SPIN0) * (1 - sm((f - LAUNCH) / 12)); back = lambda f: 1 - sm((f - LAUNCH) / 12)
hero = null('launch', None, H0); every(hero, 'ADBE Position', lambda f: [float(x) for x in H0 * [1, 1, 1] + dirv * launch(f)]); every(hero, 'ADBE Rotate Z', hz); setp(hero, 'ADBE Scale', [100 * Ps(SPIN0)] * 3)
ht = null('launch tilt', hero); every(ht, 'ADBE Rotate X', lambda f: Px(SPIN0) * back(f)); every(ht, 'ADBE Rotate Y', lambda f: Py(SPIN0) * back(f)); NULLS += [hero, ht]
hg, hr = image('launch grey', BM, ht, (0, 0, 0), BMK), image('launch red', BMR, ht, (0, 0, -.5), BMK)
for L in (hg, hr): every(L, 'ADBE Rotate Z', lambda f: OFF[3][2] * back(f))
every(hr, 'ADBE Opacity', lambda f: 100 * sm((f - SPIN0 - 1) / 6)); span(hg, SPIN0, LAUNCH + 1); span(hr, SPIN0, OPEN + 2)
tail = lambda f: FAR * glide(f - LAUNCH - 5, 17, .02, 6)
st = image('streak', STREAK, None, (0, 0, 0), 100.0, -48.0, anchor=(1600.0, 150.0, 0.0)); every(st, 'ADBE Position', lambda f: [float(x) for x in H0 + dirv * launch(f) + [0, 0, 3.0]])
every(st, 'ADBE Scale', lambda f: [max(.1, 100 * (launch(f) - tail(f)) / 1600), 52.0 * cl((launch(f) - tail(f)) / 260), 100.0]); span(st, LAUNCH, OPEN + 1)

# ------------------------------------------------------------ camera: one slow push on the pile, one chase, one slow push on the words
CEN = np.array([A1[0], A1[1] - 60.0])                  # the sideways phone sits a little below the middle
chase = lambda f: glide(f - LAUNCH - 1, 23, .05, 14)
def cam_at(f): c = C0[:2] + (CEN - C0[:2]) * chase(f); return [float(c[0]), float(c[1]), -2666.66667 + 70 * sm(f / 78) * (1 - chase(f)) + 95 * (1 - math.exp(-max(0, f - DOCK) / 45))]
def camera(): L = base(copy.deepcopy(CAM), 'Camera 1'); every(L, 'ADBE Position', soft(cam_at)); setp(L, 'ADBE Anchor Point', [0.0] * 3); return L

# ------------------------------------------------------------ words: the original's own text layers and letter animation, new words, new start
def words(i, s, at, size, pos, color=None, parent=None, rot=0.0, scale=100.0, end=NF + 2):
    L = lay(R0, i); t0 = L['in_point']; shift(L['props'], at / FPS - t0); base(L, s, parent); text(L, s, color, size); setp(L, 'ADBE Position', [float(x) for x in pos]); setp(L, 'ADBE Scale', [scale] * 3); setp(L, 'ADBE Rotate Z', rot); return span(L, at, end)
FR = lambda x, y: [CEN[0] + x - 540, CEN[1] + y - 960, 0.0]      # a spot in the frame at the end
onscreen = lambda px, v: (v / PL, -(px - 932) * SY, -5.0)          # sideways screen: px from its left edge, v = world px below its middle
save, vids = words(12, 'They save', 14, 196.0, (80, 270, 0), WHITE, end=LAUNCH + 22), words(14, 'your videos', 21, 214.0, (92, 496, 0), WHITE, end=LAUNCH + 22)
for q in vids['props']:
    if q['m'] == 'ADBE Effect Parade': q['c'] = [e for e in q['c'] if e['m'] != 'BCC Halftone']                    # the dot pattern made the thin handwriting unreadable on a phone
vids['text'].update(fill_color=WHITE, stroke_color=WHITE, stroke_width=5.0, apply_stroke=True)
give = words(11, 'Give them', DOCK - 6, 205.0, FR(96, 720))
some, start = words(10, 'somewhere', OPEN - 4, 122.0, onscreen(112, -62), WHITE, tilt, -90.0, 100 / PL), words(10, 'to start.', OPEN + 1, 122.0, onscreen(112, 54), WHITE, tilt, -90.0, 100 / PL)

# ------------------------------------------------------------ assemble
def renumber(layers):
    m = {L['i']: n for n, L in enumerate(layers)}; assert len(m) == len(layers)
    for L in layers: L['i'] = m[L['i']]; L['parent'] = m[L['parent']] if L.get('parent') is not None else None
def comp(id, name, layers): c = copy.deepcopy({k: v for k, v in P0.items() if k != 'layers'}); c.update(id=id, name=name, dur=T, motion_blur=True, shutter_angle=360, shutter_phase=-180, layers=layers); d['comps'].append(c); return c
glow = image('glow', GLOW, None, (A1[0], A1[1], 60.0), 210.0); every(glow, 'ADBE Opacity', lambda f: 75 * glide(f - OPEN, 12, .15, 12)); span(glow, OPEN, NF + 2)
flat = lambda L, name: (base(L, name), L.update(three_d_layer=False, motion_blur=False))[0]
inner = [camera(), some, start, hr, hg, st] + MARKS[4:] + MARKS[3::-1] + [ph, scr] + NULLS
inner = [L for L in inner]; phone = comp(8101, 'SV phone', inner)
vig, noise, bg = lay(R0, 0), lay(R0, 1), lay(R0, 15); nest = lay(R0, 13)
flat(vig, 'vignette'); flat(noise, 'noise'); flat(bg, 'wall'); flat(nest, 'SV phone'); vig['adjustment_layer'] = noise['adjustment_layer'] = True; nest.update(src='SV phone', src_id=8101, motion_blur=True); setp(nest, 'ADBE Position', [540.0, 960.0, 0.0])
setp(bg, 'ADBE Fill-0002', [.105, .105, .112, 1.0])
renumber(inner); outer = [vig, noise, camera(), give, nest, vids, save, glow, bg]; 
for L in (some, start, give, save, vids): L['motion_blur'] = True
renumber(outer); comp(8100, 'SV', outer)
json.dump(d, open(OUT, 'w')); print('lands at', D.round(), 'phone at', A1.round(), 'camera moves', (CEN - C0[:2]).round())
