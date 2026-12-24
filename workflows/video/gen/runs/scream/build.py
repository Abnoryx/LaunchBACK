"""'The Scream' reel rebuilt from its video (Route B): 12 scenes at 1080x1920, 30 fps. Times are REEL frames everywhere; every scene shifts them to its own start.
python3 -m gen.runs.scream.build <track.json> <out scene.json>   (painting paths: track.json = SIFT track of the artwork in the reel, frame -> x, y, height, rotation)"""
import sys, json, numpy as np
from scipy.interpolate import PchipInterpolator, UnivariateSpline
from library import aeb
from library.aeb import *

FPS, RED, CREAM, WHITE = 30, '#D9001B', '#F7E9D2', '#FFFFFF'
SCENES = {'s01': (0, 76), 's02': (76, 285), 's03': (285, 370), 's04': (370 - 2, 427), 's05': (427, 550), 's06': (550, 605), 's07': (605, 786), 's08': (786, 860), 's09': (860, 954), 's10': (954, 1015), 's11': (1015, 1095), 's12': (1095, 1265)}
SCENES['s03'] = (285, 368)
SERIF, SLAB, SANS, SANS_B = 'PlayfairDisplay-Italic', 'BowlbyOne', 'SFProDisplay-Semibold', 'HelvReal-Bold'

# ------------------------------------------------ keys that carry their real speed, so a path of many keys flows through each one
_build = aeb.build_keys
def build_keys(keys):
    if not (keys and len(keys[0]) == 3 and isinstance(keys[0][2], tuple) and keys[0][2][0] == 'speed'): return _build(keys)
    out = []
    for t, v, (_, s) in keys:
        sp = [[float(x), 33.333] for x in np.atleast_1d(s)]; out.append({'t': round(t, 5), 'v': [float(x) for x in v] if isinstance(v, (list, tuple, np.ndarray)) else float(v), 'in': BEZ, 'out': BEZ, 'ie': sp, 'oe': sp})
    return out
aeb.build_keys = build_keys

class T:
    """clock of one scene: reel frame -> local seconds"""
    def __init__(s, f0): s.f0 = f0
    def __call__(s, f): return (f - s.f0) / FPS
    def path(s, *pts):                              # eye-read waypoints (frame, value): monotone cubic, never overshoots
        f = np.array([p[0] for p in pts], float); v = np.array([np.atleast_1d(p[1]) for p in pts], float); q = [PchipInterpolator(f, v[:, i]) for i in range(v.shape[1])]; one = v.shape[1] == 1
        return [(s(a), float(q[0](a)) if one else [float(k(a)) for k in q], ('speed', [float(k.derivative()(a)) * FPS for k in q])) for a in f]

def smooth(tr, pre=(), post=(), sm=2.0, step=3, rw=.06):
    """measured path (+ hand points before/after the track) -> frame, x, y, h, rot sampled every few frames"""
    pts = [(int(f), *v[:4]) for f, v in tr.items()]; pts = sorted([p for p in pre] + pts + [p for p in post]); a = np.array(pts, float); f = a[:, 0]; med = a.copy()
    for c in range(1, 5):
        for i in range(1, len(f) - 1): med[i, c] = np.median(a[i - 1:i + 2, c])
    sp = [UnivariateSpline(f, med[:, c], k=3, s=len(f) * sm * w) for c, w in ((1, 4), (2, 4), (3, 6), (4, rw))]; fr = np.unique(np.r_[np.arange(f[0], f[-1], step), f[-1]]); return [(g, *(float(q(g)) for q in sp)) for g in fr]

def keys_of(t, path, unit):
    """path -> position, scale, rotation keys. unit = height of the painting inside its picture at 100 %"""
    return dict(pos=t.path(*[(p[0], (p[1], p[2])) for p in path]), scale=t.path(*[(p[0], (p[3] / unit * 100,) * 2) for p in path]), rot=t.path(*[(p[0], p[4]) for p in path]))

# ------------------------------------------------ parts
class Kit:
    def __init__(s): s.p = Project(); s.src = {}
    def img(s, f, w, h):
        if f not in s.src: s.src[f] = s.p.still(f, w, h)
        return s.src[f]
K_ = Kit(); PR = K_.p
SIZE = dict(fog=(1600, 1200), clouds=(1536, 1152), flag=(1100, 960), strip=(900, 250), plane=(1180, 630), ww=(620, 500), hand_brush=(752, 1744), fjord=(1800, 1310), arm=(839, 2463), painter=(999, 2581), munch=(871, 1414), glow=(900, 900), inscription=(1297, 302), aep2=(600, 600), dots=(1080, 1920), falloff=(1080, 1920), vignette=(1080, 1920),
            plate_easel=(1728, 3072), plate_table=(1728, 3072), scream_gold=(1160, 1450), ww_air=(1144, 1384), ww_land=(944, 764), ww_men=(1044, 844), ww_sq=(1000, 1000), bg_mat=(2700, 2700))
for k in ('332', '333', '372', '896'): SIZE['scream_' + k] = (1052, 1337)
PNG = 'fog clouds flag strip plane ww hand_brush fjord arm painter munch glow inscription aep2 dots vignette falloff plate_easel plate_table scream_gold'.split()

def still(c, name, f0, f1, t, **kw):
    w, h = SIZE.get(name, (1728, 3072)); L = c.footage(K_.img(name + ('.png' if name in PNG else '.jpg'), w, h), t(f0), t(f1), **kw); return L, w, h
def put(c, name, f0, f1, t, pos, scale=100, rot=0, op=None, anchor=None, fx_=(), **kw):
    L, w, h = still(c, name, f0, f1, t, **kw); c.transform(L, anchor=list(anchor or (w / 2, h / 2)), pos=pos, scale=scale if isinstance(scale, list) else [scale, scale], rot=rot, op=op)
    if fx_: c.effects(L, *fx_)
    return L
def words(c, s, f0, f1, t, pos, font, size, color, rev=None, justify=CENTER, tracking=0, scale=None, op=None, rot=None, fx_=(), **kw):
    L = c.text(s, s, t(f0), t(f1), font, size, color, tracking=tracking, justify=justify, reveal=rev, **kw); c.transform(L, pos=pos, scale=scale, op=op, rot=rot)
    if fx_: c.effects(L, *fx_)
    return L
def finish(c, f0, f1, t, vig=70, dots=16, dust=26):
    """on top of every scene: halftone dots, film dust, vignette, a little colour fringe"""
    still(c, 'dots', f0, f1, t, blend=OVERLAY); c.transform(c.layers[-1], op=dots * .8)
    d = c.footage(DUST, t(f0), t(f1), start=0, blend=SCREEN); c.transform(d, op=dust)
    if vig: still(c, 'vignette', f0, f1, t); c.transform(c.layers[-1], op=vig)
    q = c.adjustment('fringe', t(f0), t(f1)); c.effects(q, qca(1.1))
DUST = PR.video('dust.mp4', 1080, 1920, 6.0, loop=6)
def soft(c, t, *pts):
    """whole-picture blur on a handoff"""
    a = c.adjustment('handoff blur', t(pts[0][0]), t(pts[-1][0])); c.effects(a, gaussian(t.path(*pts)))
def scene(name, dur=None):
    f0, f1 = SCENES[name]; return PR.comp(name, dur=(dur or f1 - f0) / FPS, fps=FPS), T(f0), f0, f1      # the reel has no motion blur, only focus blur on handoffs
P_exp = lambda ev: fx('ADBE Exposure2', 'Exposure', **{'0003': ev})
SHADOW = lambda: drop_shadow('#000000', 62, 160, 26, 60)

def pic_comp(k):
    """one framed painting with a glint that sweeps over the glass at f640-660 of the reel"""
    c = PR.comp('pic ' + k, 1052, 1337, 262 / FPS, FPS); t = T(605); a = {'332': 641, '896': 646, '372': 639, '333': 649}[k]
    g = c.shape('glint', t(a), t(a + 16), [path_group([[-60, -900], [40, -900], [20, 900], [-80, 900]], WHITE), path_group([[80, -900], [100, -900], [70, 900], [50, 900]], WHITE)], blend=ADD); c.transform(g, pos=t.path((a, (-350, 1100)), (a + 15, (1550, 300))), rot=-28, op=60); c.effects(g, gaussian(34))
    L, _, _ = still(c, 'scream_' + k, 605, 867, t)
    if k == '896': c.effects(L, P_exp(-.08))
    return c

def s01(tr):
    c, t, f0, f1 = scene('s01'); finish(c, f0, f1, t, 95)
    put(c, 'fog', 0, 23, t, t.path((0, (560, 1000)), (6, (600, 640)), (10, (560, 60)), (14, (540, -760)), (21, (540, -1700))), 260, 8, fx_=[tint('#4a4646', '#ffffff', 100)])
    put(c, 'fog', 0, 23, t, t.path((0, (300, 700)), (6, (360, 360)), (10, (420, -220)), (14, (500, -1000)), (21, (500, -2000))), 250, 200, op=75, fx_=[tint('#2b2727', '#ffffff', 100)])
    soft(c, t, (0, 6), (10, 5), (17, 2), (24, 0)); soft(c, t, (71, 0), (74, 9), (76, 18))
    w = c.null('world', 0, t(f1)); c.transform(w, anchor=[540, 960], pos=t.path((0, (570, 2520)), (8, (566, 2460)), (12, (560, 2330)), (14, (556, 2170)), (16, (552, 1900)), (18, (549, 1690)), (22, (544, 1420)), (30, (540, 1160)), (38, (540, 1062)), (46, (540, 1000)), (54, (540, 962)), (62, (540, 946)), (76, (544, 934))),
        scale=t.path(*[(f, (s, s)) for f, s in ((0, 150), (8, 146), (12, 140), (16, 134), (22, 123), (30, 112), (38, 105.5), (46, 102), (54, 100.4), (62, 101), (76, 105))]))
    sh = lambda: drop_shadow('#000000', 75, 160, 9, 16)
    words(c, 'What if', 13, f1, t, [655, 300], SERIF, 35, '#F4F0EA', reveal(t(13), t(23), based_on=1, blur=8), fx_=[sh()], parent=w)
    words(c, 'Fear', 20, f1, t, [573, 408], SERIF, 170, '#E4021F', reveal(t(19), t(28), based_on=1, blur=14, dy=30), fx_=[sh()], parent=w)
    words(c, 'could be turned into a', 25, f1, t, [527, 452], 'HelvReal-Oblique', 32, '#F4F0EA', reveal(t(25), t(44), based_on=3, blur=6), fx_=[sh()], parent=w)
    words(c, 'Painting?', 43, f1, t, [500, 542], SERIF, 84, '#FFFFFF', reveal(t(42), t(52), based_on=1, blur=10, dy=18), fx_=[sh()], parent=w)
    put(c, 'plate_table', 18, f1, t, t.path((18, (190, 1960)), (28, (205, 1580)), (38, (216, 1430)), (50, (226, 1362)), (76, (232, 1346))), 88, anchor=(751, 1270), fx_=[gaussian(2.2)], parent=w)
    put(c, 'painter', 0, f1, t, [300, 606], 45, anchor=(430, 0), fx_=[P_exp(.35), drop_shadow('#000000', 60, 250, 14, 40)], parent=w)
    put(c, 'canvas_896', 0, f1, t, [790, 906], [37, 49.5], 1.6, anchor=(500, 642), parent=w, fx_=[P_exp(-.25), drop_shadow('#000000', 55, 200, 16, 30)]); SIZE['canvas_896'] = (1000, 1285)
    put(c, 'plate_easel', 0, f1, t, [792, 1026], [86, 101], 1.6, parent=w)
    put(c, 'plate_studio', 0, 24, t, [540, -2110], [100, -100], parent=w)      # the wall goes on above the plate while the camera is up in the fog
    put(c, 'plate_studio', 0, f1, t, [540, 960], 100, parent=w); return c
SIZE['canvas_896'] = (1000, 1285)

def s02(tr):
    c, t, f0, f1 = scene('s02'); finish(c, f0, f1, t, 60)
    # the photo that opens the next scene, growing out of the painting
    put(c, 'ww_sq', 273, f1, t, t.path((273, (522, 752)), (278, (524, 734)), (282, (530, 730)), (285, (541, 742))), t.path(*[(f, (s, s)) for f, s in ((273, 1), (276, 10), (278, 19.5), (280, 35.5), (282, 61.7), (285, 128))]))
    put(c, 'glow', 270, f1, t, [524, 745], t.path((270, (10, 10)), (278, (80, 80)), (282, (210, 210)), (285, (420, 420))), blend=ADD, op=t.path((270, 0), (277, 75), (285, 100)))
    s = c.footage(PR.solid(WHITE, name='white'), t(276), t(f1)); c.transform(s, op=t.path((275, 0), (279, 38), (282, 78), (285, 94)))
    soft(c, t, (76, 24), (80, 12), (86, 0)); soft(c, t, (171, 0), (175, 13), (178, 14), (184, 0))
    lamp = [(76, 520, 380, .72), (80, 519, 316, .81), (84, 517, 262, .89), (90, 514, 186, .97), (98, 512, 148, 1.0), (110, 512, 141, 1.015), (120, 511, 146, 1.0), (126, 508, 190, .96), (132, 508, 240, .90), (174, 508, 250, .90), (182, 512, 247, .97), (190, 512, 245, .985), (212, 512, 247, .98), (225, 512, 280, .93), (236, 512, 306, .872), (250, 512, 322, .835), (268, 512, 329, .82), (285, 512, 331, .816)]
    rig = lambda n: c.null(n, t(f0), t(f1)); w = rig('wall camera'); m = rig('norway camera')
    c.transform(w, anchor=[540, 204], pos=t.path(*[(f, (x, y)) for f, x, y, s in lamp]), scale=t.path(*[(f, (s * 100,) * 2) for f, x, y, s in lamp]))
    c.transform(m, pos=t.path((120, (840, -40)), (126, (556, 8)), (130, (296, 10)), (136, (106, 10)), (142, (32, 4)), (150, (4, 0)), (160, (-26, -20)), (170, (-38, -26)), (174, (-90, -14)), (178, (-350, 0)), (182, (-700, 6)), (187, (-1300, 6))))
    at = lambda x, y, f: [540 + (x - np.interp(f, [l[0] for l in lamp], [l[1] for l in lamp])) / np.interp(f, [l[0] for l in lamp], [l[3] for l in lamp]), 204 + (y - np.interp(f, [l[0] for l in lamp], [l[2] for l in lamp])) / np.interp(f, [l[0] for l in lamp], [l[3] for l in lamp])]
    # labels
    for s_, f, x, y, dx, dy in (('Oil', 214, 206, 492, -110, -46), ('Pastel', 240, 812, 716, 60, 20), ('Paper', 249, 404, 1106, 30, 46)):
        words(c, s_, f, f1, t, t.path((f, (x + dx, y + dy)), (f + 6, (x + dx * .5, y + dy * .5)), (f + 14, (x + dx * .18, y + dy * .18)), (f + 32, (x, y))), SANS, 78, WHITE, tracking=-30, scale=t.path((f, (128, 128)), (f + 6, (107, 107)), (f + 14, (101.5, 101.5)), (f + 32, (100, 100))), op=t.path((f, 0), (f + 4, 100)), fx_=[drop_shadow('#FFFFFF', 45, 0, 0, 26)])
    # Edvard Munch
    pc = PR.comp('name strip', 900, 250, 200 / FPS, FPS); words(pc, 'EDVARD MUNCH', 0, 200, T(0), [450, 152], SLAB, 78, '#D2142B'); still(pc, 'strip', 0, 200, T(0)); pc.finalize()
    wipe = c.shape('strip wipe', t(136), t(186), [rect_group(1000, 400, WHITE)], parent=m); c.transform(wipe, pos=t.path((136, (1430, 975)), (141, (1190, 975)), (145, (960, 975)), (149, (800, 975)), (154, (760, 975))))
    st = c.precomp(pc, t(136), t(186), parent=m, matte=(wipe, MATTE_ALPHA)); c.transform(st, anchor=[450, 125], pos=[762, 975], scale=[47, 47], rot=-2); c.effects(st, drop_shadow('#000000', 45, 160, 8, 14))
    put(c, 'munch', 119, 188, t, [560, 486], 101, anchor=(480, 0), parent=m, fx_=[drop_shadow('#000000', 60, 200, 14, 60)])
    fade = lambda a, b: t.path((a, 0), (b, 100), (172, 100), (178, 0))
    fr = c.null('flag', t(118), t(188), parent=m); c.transform(fr, pos=t.path((120, (0, 860)), (126, (0, 640)), (130, (0, 470)), (136, (0, 210)), (142, (0, 90)), (150, (0, 10)), (166, (0, -60))))
    put(c, 'flag', 121, 188, t, [160, 1010], 20, 12, parent=fr, op=t.path((121, 0), (122, 100)), fx_=[tint('#1a0a08', '#ffeedd', 14)])
    pole = c.shape('flag pole', t(121), t(188), [rect_group(9, 1400, '#D8CBBB')], parent=fr); c.transform(pole, pos=[54, 1600], op=t.path((121, 0), (122, 100)))
    put(c, 'fjord', 132, 188, t, t.path((132, (720, 2150)), (138, (690, 1790)), (144, (655, 1600)), (152, (640, 1522)), (166, (632, 1480))), 88, parent=m, op=fade(132, 135), fx_=[tint('#160b08', '#f3cfae', 38)])
    for x, y, s_, r, a in ((180, 800, 62, 0, 100), (820, 900, 66, 180, 90), (420, 1290, 80, 0, 85)): put(c, 'clouds', 121, 188, t, t.path((121, (x + 40, y + 900)), (126, (x + 24, y + 430)), (132, (x + 10, y + 150)), (140, (x + 4, y + 40)), (156, (x, y))), s_, r, op=t.path((121, 0), (127, a), (172, a), (177, 0)), parent=m, fx_=[tint('#5a3b2b', '#fff3e2', 80)])
    put(c, 'bg_sky', 122, 182, t, [540, 960], 100, fx_=[tint('#1d0e08', '#d59a72', 60)], op=t.path((122, 0), (127, 25), (133, 80), (138, 100), (173, 100), (181, 0)))
    # the painting swings in on its nail
    path = smooth(tr['s02'], pre=[(177, 1420, 640, 500, min(tr['s02'].items(), key=lambda q: int(q[0]))[1][3]), (179, 1190, 668, 500, min(tr['s02'].items(), key=lambda q: int(q[0]))[1][3])], post=[(279, 522, 752, 452, 0), (285, 522, 752, 450, 0)]); L, w_, h_ = still(c, 'scream_gold', 177, f1, t); c.transform(L, anchor=[580, 725], **keys_of(t, path, 1166)); c.effects(L, drop_shadow('#000000', 65, 165, 24, 40))
    # THE / SCREAM, 1892, red rule: on the wall
    bl = lambda: gaussian(.8); x, y = at(480, 1480, 210); words(c, 'THE', 184, f1, t, [x, y], SLAB, 94, '#EBD9CC', reveal(t(183), t(193), based_on=1, blur=8, ease=(.3, .3, .7, .7)), parent=w, fx_=[bl(), drop_shadow('#FFD9B8', 40, 0, 0, 22)])
    x, y = at(480, 1568, 210); words(c, 'SCREAM', 190, f1, t, [x, y], SLAB, 94, '#EBD9CC', reveal(t(190), t(206), based_on=1, blur=8, ease=(.3, .3, .7, .7)), parent=w, fx_=[bl(), drop_shadow('#FFD9B8', 40, 0, 0, 22)])
    off = lambda: t.path((210, 100), (214, 0)); x, y = at(490, 728, 98); words(c, '1892', 82, 216, t, [x, y], 'Anton-Italic', 212, CREAM, reveal(t(78), t(96), based_on=1, blur=16), parent=w, tracking=-10, op=off(), fx_=[drop_shadow('#FFD9A0', 35, 0, 0, 30)])
    x, y = at(287, 754, 98); u = c.shape('underline', t(83), t(216), [rect_group(412, 21, RED, pos=(206, 0))], parent=w); c.transform(u, pos=[x, y], scale=t.path((83, (1, 100)), (86, (22, 100)), (91, (80, 100)), (96, (97, 100)), (112, (100, 100))), op=off())
    put(c, 'glow', f0, f1, t, [540, 300], [90, 60], op=46, blend=ADD, parent=w, fx_=[tint('#000000', '#ffd9b8', 100)])
    put(c, 'plate_wall_brown', f0, f1, t, [540, 960], 100, parent=w, fx_=[tint('#000000', '#f2d6c6', 42)]); return c

def s03(tr):
    c, t, f0, f1 = scene('s03'); finish(c, f0, f1, t, 110); soft(c, t, (359, 0), (364, 8), (368, 30))
    fl = c.footage(PR.solid(WHITE, name='white'), t(285), t(296)); c.transform(fl, op=t.path((285, 26), (288, 16), (292, 10), (296, 0)))
    w = c.null('table camera', 0, t(f1)); c.transform(w, anchor=[540, 1000], pos=t.path((285, (558, 1022)), (312, (554, 998)), (340, (548, 994))),
        scale=t.path(*[(f, (s, s)) for f, s in ((285, 137), (288, 126), (294, 117), (302, 110), (312, 104), (340, 100), (358, 97), (368, 96))]), rot=t.path((285, -1.5), (288, -3), (294, -4.6), (302, -6.4), (312, -8.8), (340, -10.8), (356, -12), (362, -16), (368, -27)))
    a = np.radians(10.8); un = lambda x, y: [540 + (x - 548) * np.cos(a) - (y - 994) * np.sin(a), 1000 + (x - 548) * np.sin(a) + (y - 994) * np.cos(a)]    # place things where the reel shows them at f340
    for x, y, s_, r, o, dx in ((250, 330, 44, 0, 92, 60), (930, 1690, 50, 180, 58, -70), (330, 1560, 34, 60, 75, 40)): put(c, 'fog', 285, f1, t, t.path((285, (x - dx, y)), (368, (x + dx, y - 14))) if dx == 60 else [x, y], s_, r, op=o)
    fly = [((299, 960, 1600), (333, -40, -90), 47, 60), ((305, 830, 1900), (345, -160, 160), 43, 56), ((334, 1240, 1180), (367, 420, -150), 39, 58)]
    for (a0, x0, y0), (a1, x1, y1), s_, r in fly: put(c, 'plane', a0, a1, t, t.path((a0, (x0, y0)), (a1, (x1, y1))), s_, t.path((a0, r - 4), (a1, r + 5)), fx_=[tint('#15160f', '#e9e8dc', 78), drop_shadow('#000000', 55, 150, 170, 70)])
    m = c.shape('ww wipe', t(313), t(f1), [rect_group(420, 520, WHITE)], parent=w); x, y = un(520, 976); c.transform(m, pos=t.path((313, (x - 400, y)), (318, (x - 160, y)), (323, (x - 20, y)), (330, (x + 30, y)))); put(c, 'ww', 313, f1, t, [x, y], 52, 6, parent=w, matte=(m, MATTE_ALPHA))
    sh = lambda: drop_shadow('#000000', 80, 200, 16, 50)
    x, y = un(900, 330); put(c, 'ww_land', 285, f1, t, t.path((285, (x + 60, y - 70)), (312, (x + 8, y - 10)), (368, (x, y))), 76, -11, parent=w, fx_=[tint('#020302', '#8f988a', 88), sh()])
    put(c, 'ww_air', 285, f1, t, [540, 1000], 72, parent=w, fx_=[tint('#000000', '#b9b9b9', 100), sh()])
    x, y = un(300, 1740); put(c, 'ww_men', 285, f1, t, [x, y], 74, 8, parent=w, fx_=[sh(), tint('#000000', '#8d8d8d', 100)]); x, y = un(900, 1720); put(c, 'ww_sq', 285, f1, t, [x, y], 66, 16, parent=w, fx_=[sh(), tint('#000000', '#5a5a5a', 100)])
    put(c, 'bg_wood', 285, f1, t, [540, 960], 122, parent=w); return c

def wall_rig(c, t, f0, f1, plate, pts):
    w = c.null('wall camera', t(f0), t(f1)); c.transform(w, anchor=[540, 204], pos=t.path(*[(p[0], (p[1], p[2])) for p in pts]), scale=t.path(*[(p[0], (p[3] * 100,) * 2) for p in pts]), rot=t.path(*[(p[0], p[4]) for p in pts])); return w
def cone(c, t, f0, f1, x, y, half, h, op, parent=None):
    L = c.shape('light cone', t(f0), t(f1), [path_group([[-14, 0], [14, 0], [half, h], [-half, h]], '#FFC090')], blend=SCREEN, parent=parent); c.transform(L, pos=[x, y], op=op); c.effects(L, gaussian(46)); return L

def s04(tr):
    c, t, f0, f1 = scene('s04'); finish(c, f0, f1, t, 135); soft(c, t, (368, 20), (371, 7), (375, 0)); soft(c, t, (421, 0), (427, 22))
    w = wall_rig(c, t, f0, f1, 'plate_wall_tan', [(368, 940, -150, 1.55, 27), (372, 835, 40, 1.28, 20), (376, 742, 106, 1.17, 14.5), (382, 668, 163, 1.09, 9), (390, 600, 206, 1.02, 4.2), (400, 566, 238, .985, 1.2), (412, 546, 264, .94, .1), (420, 538, 238, .90, -.5), (427, 534, 196, .86, -1.4)])
    put(c, 'glow', f0, f1, t, [540, 330], [105, 52], op=62, blend=ADD, parent=w, fx_=[tint('#000000', '#ff4e10', 100)])
    path = smooth(tr['s04'], rw=.5, pre=[(374, 1420, 1330, 1080, 17)], post=[(427, 550, 512, 640, -2.6)]); L, _, _ = still(c, 'scream_896', 374, f1, t); c.transform(L, anchor=[526, 668], **keys_of(t, path, 1285)); c.effects(L, SHADOW())
    put(c, 'glow', f0, f1, t, [540, 290], [120, 70], op=48, blend=ADD, parent=w, fx_=[tint('#000000', '#ff5a1c', 100)])
    cone(c, t, f0, f1, 540, -500, 900, 2700, 14, w); put(c, 'falloff', f0, f1, t, [540, 560], 100, 180); put(c, 'plate_wall_tan', f0, f1, t, [540, 960], 100, parent=w, fx_=[tint('#050203', '#ff9468', 100), P_exp(.3)]); return c

def s05(tr):
    c, t, f0, f1 = scene('s05'); finish(c, f0, f1, t, 135); soft(c, t, (427, 26), (430, 9), (434, 0)); soft(c, t, (543, 0), (547, 8), (550, 28))
    w = wall_rig(c, t, f0, f1, 'plate_wall_close', [(427, 512, 738, 1.32, 0), (430, 522, 600, 1.315, 0), (434, 530, 480, 1.31, 0), (440, 536, 378, 1.305, 0), (450, 540, 296, 1.30, 0), (462, 540, 262, 1.30, 0), (480, 540, 257, 1.305, 0), (510, 540, 264, 1.30, 0), (534, 538, 268, 1.28, -.2), (540, 525, 285, 1.22, -1.2), (545, 470, 322, 1.12, -4), (550, 360, 392, .95, -12)])
    path = smooth(tr['s05'], pre=[(427, 520, 1320, 955, 0)], post=[(550, 440, 868, 800, -13)]); L, _, _ = still(c, 'scream_896', f0, f1, t); k = keys_of(t, path, 1285); px = lambda f: [np.interp(f, [q[0] for q in path], [q[i] for q in path]) for i in range(1, 5)]
    lay = []
    for s_, f, x, y in (('Fear', 473, 240, 552), ('Isolation', 487, 792, 766), ('Anxiety', 522, 404, 1118)):
        X, Y, H, R = px(f + 10); z = 1285 / H; lx, ly = 526 + (x - X) * z, 668 + (y - Y) * z
        lay.append(words(c, s_, f, f1, t, t.path((f, (lx, ly + 46)), (f + 5, (lx, ly + 14)), (f + 11, (lx, ly + 3)), (f + 30, (lx, ly))), SANS, 66 * z, WHITE, tracking=-35, rev=None, op=t.path((f, 0), (f + 5, 100)), parent=L, fx_=[drop_shadow('#000000', 45, 160, 5, 16)]))
    put(c, 'glow', f0, f1, t, [540, 400], [115, 78], op=78, blend=ADD, parent=w, fx_=[tint('#000000', '#ff4e10', 100)])
    c.layers.remove(L); c.layers.append(L); c.transform(L, anchor=[526, 668], **k); c.effects(L, SHADOW())
    put(c, 'glow', f0, f1, t, [540, 290], [135, 85], op=58, blend=ADD, parent=w, fx_=[tint('#000000', '#ff5a1c', 100)])
    cone(c, t, f0, f1, 540, -260, 1000, 2500, 16, w); put(c, 'falloff', f0, f1, t, [540, 560], 100, 180); put(c, 'plate_wall_close', f0, f1, t, [540, 960], 100, parent=w, fx_=[tint('#050203', '#ff9468', 100), P_exp(.3)]); return c

def s06(tr):
    c, t, f0, f1 = scene('s06'); finish(c, f0, f1, t, 110); soft(c, t, (550, 18), (553, 6), (557, 0))
    W = [('And', 559, 566), ('here’s', 566, 570), ('a', 570, 577), ('strange', 577, 586), ('fact', 586, 605)]
    for s_, a, b in W: words(c, s_, a, b, t, [540, 846], SERIF, 84, '#F8EBCB', scale=t.path((a, (112, 112)), (a + 2, (104, 104)), (b, (97 if b < 600 else 90,) * 2)), op=t.path((a, 45), (a + 1.5, 100)), fx_=[drop_shadow('#FFDDA0', 35, 0, 0, 24)])
    put(c, 'falloff', f0, f1, t, [540, 960], 100, op=40)
    w = c.null('cloth camera', 0, t(f1)); c.transform(w, anchor=[540, 960], pos=[540, 960], scale=t.path((550, (128, 128)), (560, (116, 116)), (572, (108, 108)), (605, (100, 100))), rot=t.path((550, 27), (554, 19), (560, 9), (567, 2.4), (575, .4), (588, 0)))
    arch = [[500 * np.sign(u) * abs(u) ** .5 * 1.0, 700 * abs(u)] for u in np.linspace(-3.6, 3.6, 73)]
    light = c.shape('light', t(f0), t(f1), [path_group(arch, WHITE)]); c.transform(light, pos=t.path((550, (-80, 720)), (556, (0, 580)), (560, (80, 480)), (565, (380, 260)), (570, (535, 200)), (580, (600, 215)), (584, (860, 380)), (588, (1080, 540)), (592, (1160, 620)), (605, (1190, 640))), rot=t.path((550, -62), (556, -56), (560, -42), (565, -14), (570, 0), (576, 3), (580, 10), (584, 36), (588, 56), (592, 61), (605, 64))); c.effects(light, gaussian(30))
    L = put(c, 'bg_cloth', f0, f1, t, [540, 960], 100, parent=w, matte=(light, MATTE_ALPHA), fx_=[tint('#140602', '#ff6c34', 90), P_exp(.5)]); put(c, 'bg_cloth', f0, f1, t, [540, 960], 100, parent=w, fx_=[tint('#000000', '#401408', 88)]); return c

PIC = {}
def wall_paths(tr):
    """four pictures on one wall: 332 | 896 over 372 | 333. Where one is out of frame it keeps its place next to a tracked neighbour."""
    P = {k: {int(f): np.array(v[:4], float) for f, v in tr['s07' + n].items() if int(f) >= 624} for k, n in (('332', 'a'), ('896', 'b'), ('372', 'c'), ('333', 'd'))}; own = {k: sorted(v) for k, v in P.items()}; near = {'332': ('896', '372', '333'), '896': ('332', '333', '372'), '372': ('333', '332', '896'), '333': ('372', '896', '332')}
    out = {}
    for k in P:
        q = dict(P[k])
        for f in range(624, 806):
            if f in q: continue
            for j in near[k]:
                both = [g for g in own[k] if g in P[j]]
                if f not in P[j] or len(both) < 3: continue
                J = P[j]; off = lambda i: np.interp(f, both, [(P[k][g][i] - J[g][i]) / J[g][2] for g in both]); h = J[f][2]; q[f] = np.array([J[f][0] + off(0) * h - (max(0, f - 784) * 12 if k == '896' else 0), J[f][1] + off(1) * h, h * np.interp(f, both, [P[k][g][2] / J[g][2] for g in both]), np.interp(f, own[k], [P[k][g][3] for g in own[k]])]); break
        out[k] = q
    i = [(612, (-900, -700), 760), (616, (-420, -120), 690), (620, (0, 262), 610)]; corner = lambda sx, sy, r: [(fr, 548 + sx * (548 - x), 918 + sy * (918 - y), h, r) for fr, (x, y), h in i]
    W = {'332': smooth(out['332'], corner(-1, -1, 3), rw=.9), '896': smooth(out['896'], corner(1, -1, 2), rw=.9), '372': smooth(out['372'], corner(-1, 1, 2), rw=.9), '333': smooth(out['333'], corner(1, 1, 1), [(860, 566, 952, 575, -36)], rw=.3)}
    for k, p in W.items():
        a = np.array(p)
        hold = lambda f, src, dx: (f, np.interp(src, a[:, 0], a[:, 1]) + dx, *(np.interp(src, a[:, 0], a[:, i]) for i in (2, 3, 4)))
        new = [hold(676, 674, -40), hold(677, 674, -62), hold(678, 682, 122), hold(679, 682, 79), hold(680, 682, 48), hold(769, 766, -330), hold(770, 766, -438), hold(771, 776, 316), hold(772, 776, 237), hold(773, 776, 166), hold(774, 776, 101)]
        W[k] = sorted([q for q in p if not (674 < q[0] < 682 or 766 < q[0] < 776)] + [hold(674, 674, 0), hold(682, 682, 0), hold(766, 766, 0), hold(767, 766, -90), hold(768, 766, -207), hold(776, 776, 0)] + new)
    X, Y = np.array(W['332']), np.array(W['333']); g = lambda A, f, i: np.interp(f, A[:, 0], A[:, i])      # after the second cut: 372 hangs right under 332, 333 drifts on its own
    n = [f for f, *_ in W['372'] if f > 770]; W['333'] = [q if q[0] not in (771, 772, 773, 774) else (q[0], g(Y, 776, 1) + {771: 92, 772: 47, 773: 18, 774: 0}[int(q[0])], *q[2:]) for q in W['333']]
    W['372'] = [q for q in W['372'] if q[0] <= 770] + [(f, g(X, f, 1), g(Y, f, 2) - 12, g(X, f, 3), 1.4) for f in n]
    return W

def hang(c, t, k, path, f0, f1):
    L = c.precomp(PIC[k], t(f0), t(f1), start=t(605)); c.transform(L, anchor=[526, 668], **keys_of(t, path, 1285)); c.effects(L, drop_shadow('#1a1c22', 60, 125, 22, 46)); return L
def white_wall(c, t, f0, f1, d):
    s = {p[0]: p for p in d}; fr = [p for p in d if p[0] >= 620]; pts = [(605, (560, 990)), (612, (556, 980))] + [(p[0], (540 + (p[1] - 777) * .22, 960 + (p[2] - 1210) * .10)) for p in fr[::3]]
    put(c, 'bg_white', f0, f1, t, t.path(*pts), t.path((605, (150, 150)), (622, (128, 128)), (640, (118, 118)), (676, (116, 116)), (684, (124, 124)), (768, (124, 124)), (790, (128, 128)), (840, (128, 128)), (860, (134, 134))), t.path((605, 0), (836, 0), (848, -6), (854, -14), (860, -34)))

def s07(tr):
    c, t, f0, f1 = scene('s07'); finish(c, f0, f1, t, 45, 12, 25); soft(c, t, (605, 10), (609, 0)); soft(c, t, (675, 0), (677, 14), (679, 13), (681, 0)); soft(c, t, (767, 0), (770, 14), (772, 13), (774, 0)); W = wall_paths(tr)
    words(c, 'Paint', 680, 722, t, t.path((680, (860, 925)), (696, (866, 928)), (708, (902, 926)), (714, (1080, 926)), (722, (1500, 926))), SERIF, 84, '#17171A', reveal(t(680), t(692), based_on=1, blur=10))
    words(c, 'Pastel', 726, 775, t, t.path((726, (110, 905)), (734, (170, 905)), (742, (196, 908)), (752, (210, 906)), (760, (176, 906)), (765, (60, 906)), (770, (-260, 906)), (775, (-560, 906))), SERIF, 84, '#17171A', reveal(t(728), t(741), based_on=1, blur=10))
    for k in ('896', '332', '333', '372'): hang(c, t, k, W[k], 612, f1)
    white_wall(c, t, f0, f1, W['333']); return c

def s08(tr):
    c, t, f0, f1 = scene('s08'); finish(c, f0, f1, t, 45, 12, 25); soft(c, t, (853, 0), (856, 6), (860, 26)); W = wall_paths(tr); keep = len(c.layers); P0 = hang(c, t, '333', W['333'], f0, f1); c.layers.remove(P0); cx, cy = 526, 668
    ox, oy = cx - 209, cy - 458; pill = lambda: t.path((797, (30, 30)), (801, (48, 48)), (806, (84, 84)), (811, (97, 97)), (822, (100, 100)), (846, (101.5, 101.5)))
    L = put(c, 'inscription', 797, f1, t, t.path((797, (cx - 40, cy - 60)), (806, (cx - 62, cy + 18)), (814, (cx - 68, cy + 38)), (846, (cx - 68, cy + 42))), pill(), t.path((797, 0), (812, -1.5), (836, -2.4), (858, -2.6)), op=t.path((797, 0), (799, 100)), parent=P0)
    g = c.shape('red glow', t(797), t(f1), [rect_group(1330, 335, '#FF0A2E', round_=167)], parent=L); c.transform(g, pos=[648, 151], op=t.path((800, 0), (812, 88))); c.effects(g, gaussian(75))
    b = c.shape('beam', t(799), t(f1), [path_group([[-225, 34], [225, 34], [590, 520], [-520, 520]], '#EE0018')], parent=P0); c.transform(b, pos=[ox, oy], scale=t.path((799, (90, 2)), (805, (96, 70)), (811, (99, 95)), (822, (100, 100))), op=t.path((801, 0), (804, 78), (858, 78))); c.effects(b, gaussian(3))
    o = c.shape('marker', t(792), t(f1), [rect_group(450, 64, None, '#F7E3D2', 5, 32)], parent=P0); c.transform(o, pos=[ox, oy], scale=t.path((792, (40, 60)), (797, (88, 94)), (804, (98, 99)), (816, (100, 100))), op=t.path((792, 0), (796, 100)))
    c.layers.append(P0); [hang(c, t, k, W[k], f0, 806) for k in ('896',)]; white_wall(c, t, f0, f1, W['333']); return c

def art_333(tr): return smooth(tr['s09'], pre=[(867, 640, 2780, 1400, 17), (870, 545, 2330, 1385, 16)], post=[(1040, 549, 956, 557, 0)])
def s09(tr):
    c, t, f0, f1 = scene('s09'); finish(c, f0, f1, t, 80); soft(c, t, (860, 22), (865, 8), (876, 5), (881, 0)); soft(c, t, (949, 0), (951, 8), (954, 24))
    # words typed on the mat, then loosened one by one
    ln = c.null('line', t(866), t(938)); c.transform(ln, pos=t.path((866, (250, -190)), (872, (150, -30)), (875, (112, 40)), (880, (100, 128)), (890, (90, 234)), (905, (88, 310)), (920, (90, 352)), (935, (168, 424)), (938, (190, 440))), scale=t.path(*[(f, (s, s)) for f, s in ((866, 152), (875, 143), (890, 126), (905, 115), (920, 100), (935, 83), (938, 80))]), rot=t.path((866, 17), (872, 15), (880, 11.5), (890, 6), (900, 2.6), (915, .4), (930, 0)))
    ws = [('Could', 870, 60, 0, 26), ('only', 874, 173, 22, 5), ('have', 879, 281, 0, 13), ('been', 883, 398, 11, 3), ('painted', 888, 535, 0, 20), ('by', 895, 657, 17, 9), ('a', 904, 718, 0, 2), ('Madman!', 913, 840, 9, 17)]
    for s_, f, x, dy, lag in ws: a = 903 + lag * .7; words(c, s_, f, 938, t, t.path((f, (x, 0)), (max(a, f + 3), (x, 0)), (max(a, f + 3) + 9, (x, dy * .85)), (938, (x, dy))) if dy else [x, 0], SANS_B, 37, WHITE, parent=ln, tracking=0, op=t.path((f, 0), (f + 2, 100)), fx_=[drop_shadow('#000000', 30, 160, 3, 6)])
    H = lambda *k: K(*[(t(f), v, 'hold') for f, v in k]); cur = c.shape('cursor', t(867), t(917), [rect_group(100, 50, WHITE)], parent=ln); c.transform(cur, pos=H((867, [70, -14]), (870, [173, -14]), (874, [281, -14]), (879, [398, -14]), (883, [535, -14]), (895, [657, -14]), (899, [718, -14]), (904, [840, -14])), scale=H((867, [100, 84]), (883, [140, 84]), (895, [50, 84]), (904, [165, 84])), op=H((867, 100), (888, 0), (895, 100), (904, 0), (909, 100), (914, 0)))
    put(c, 'hand_brush', 877, 936, t, t.path((877, (1400, 2000)), (881, (1080, 1500)), (886, (840, 1190)), (895, (730, 1130)), (900, (632, 1096)), (907, (690, 1124)), (915, (722, 1140)), (922, (700, 1128)), (928, (880, 1130)), (932, (1010, 1090)), (936, (1240, 1080))), 66, t.path((877, -24), (886, -40), (900, -43), (912, -39), (924, -41), (936, -34)), anchor=(372, 60), fx_=[tint('#2a120c', '#ffd6bc', 60), drop_shadow('#000000', 45, 200, 22, 40)])
    L, _, _ = still(c, 'scream_333', 866, f1, t); c.transform(L, anchor=[526, 668], **keys_of(t, art_333(tr), 1285)); c.effects(L, SHADOW())
    put(c, 'falloff', f0, f1, t, [540, 960], 100, op=80)
    put(c, 'bg_mat', f0, f1, t, t.path((860, (700, 700)), (872, (610, 860)), (890, (540, 960)), (954, (540, 960))), t.path((860, (118, 118)), (872, (112, 112)), (890, (104, 104)), (915, (100, 100)), (938, (98, 98)), (954, (92, 92))), t.path((860, 25), (866, 18), (872, 15), (880, 11.5), (890, 6), (900, 2.6), (915, .3), (932, -1), (938, -5), (943, -15), (948, -32), (954, -62)), fx_=[P_exp(.12)]); return c

def s10(tr):
    f0, f1 = SCENES['s10']; c, t, f0, f1 = scene('s10', 87); f1 = 1041; finish(c, f0, f1, t, 95); soft(c, t, (954, 22), (957, 5), (960, 0))
    for a, b, x0, y0, x1, y1, s_ in ((980, 992, 560, 1240, 525, 1340, 20), (987, 1002, 745, 200, 690, 420, 58), (997, 1012, 120, 740, 40, 1010, 62), (999, 1014, 420, 90, 300, 260, 34), (1000, 1016, 830, 980, 930, 1240, 44), (1006, 1024, 740, 180, 640, 640, 60), (1010, 1030, 1090, 1300, 620, 1420, 56)): put(c, 'glow', a, b, t, t.path((a, (x0, y0)), (b, (x1, y1))), t.path((a, (1, 1)), (a + 5, (s_, s_))), blend=ADD, op=t.path((a, 95), (b - 6, 90), (b, 0)))
    L, _, _ = still(c, 'scream_333', f0, f1, t); c.transform(L, anchor=[526, 668], **keys_of(t, [p for p in art_333(tr) if p[0] >= 952], 1285)); c.effects(L, SHADOW())
    w = c.null('room camera', 0, t(f1)); c.transform(w, anchor=[540, 960], pos=[540, 960], scale=[145, 145], rot=t.path((954, 62), (958, 41), (964, 7), (970, -30), (976, -55), (982, -71), (990, -83), (1000, -88.6), (1041, -90)))
    m = c.shape('cone', t(f0), t(f1), [path_group([[-5, 0], [5, 0], [520, 1950], [-520, 1950]], WHITE)]); c.transform(m, pos=[540, -14], scale=t.path((954, (900, 100)), (972, (700, 100)), (978, (420, 100)), (984, (240, 100)), (990, (165, 100)), (998, (116, 100)), (1008, (103, 100)), (1030, (100, 100)))); c.effects(m, gaussian(t.path((954, 120), (984, 40), (1000, 14))))
    put(c, 'falloff', f0, f1, t, [540, 1000], 104, op=96)
    put(c, 'glow', f0, f1, t, [540, 430], [58, 92], op=t.path((954, 30), (990, 46), (1010, 52)), blend=ADD, fx_=[tint('#000000', '#bdeef7', 100)], matte=(m, MATTE_ALPHA))
    put(c, 'plate_wall_blue', f0, f1, t, [540, 960], 100, parent=w, matte=(m, MATTE_ALPHA), fx_=[tint('#00121c', '#96cbdd')]); put(c, 'plate_wall_blue', f0, f1, t, [540, 960], 100, parent=w, fx_=[tint('#01060a', '#17303f')]); return c

def s11(tr, room):
    c, t, f0, f1 = scene('s11'); finish(c, f0, f1, t, 125); soft(c, t, (1088, 0), (1095, 16)); z = [(1015, 380), (1018, 300), (1021, 238), (1024, 192), (1030, 144), (1036, 125.5), (1042, 114.5), (1050, 107), (1060, 103), (1070, 100), (1076, 97), (1082, 89), (1088, 76), (1092, 62), (1095, 50)]
    w = c.null('depth', 0, t(f1)); c.transform(w, anchor=[540, 960], pos=[540, 960], scale=t.path(*[(f, (s, s)) for f, s in z]), rot=t.path((1070, 0), (1076, -2.4), (1082, -7), (1088, -14.5), (1092, -24), (1095, -34)))
    for s_, f, x, y in (('it', 1017, 371, 652), ('became', 1024, 363, 1146), ('a', 1031, 169, 896), ('symbol', 1036, 676, 480), ('of', 1044, 697, 1226), ('fear', 1051, 593, 808), ('itself', 1069, 920, 965)): words(c, s_, f, f1, t, [x, y], SANS, 72, '#F4F4F2', tracking=-30, parent=w, op=t.path((f, 0), (f + 2, 100)), fx_=[drop_shadow('#FFFFFF', 30, 0, 0, 18)])
    m = c.shape('window', t(f0), t(1036), [rect_group(100, 100, WHITE)]); size = lambda: t.path(*[(f, (a, b)) for f, a, b in ((1015, 1085, 1725), (1016, 990, 1240), (1017, 905, 905), (1018, 651, 651), (1020, 391, 391), (1022, 254, 254), (1024, 157, 157), (1027, 74, 74), (1030, 33, 33), (1036, 1, 1))]); y = lambda: t.path((1015, (540, 950)), (1018, (540, 965)), (1024, (540, 965)))
    c.transform(m, pos=y(), scale=size()); r = c.precomp(room, t(f0), t(1036), start=t(954), matte=(m, MATTE_ALPHA)); c.transform(r, anchor=[540, 960], pos=[540, 965], scale=t.path((1015, (100, 100)), (1020, (100, 100)), (1024, (52, 52)), (1030, (12, 12)), (1036, (1, 1))))
    h = c.shape('window halo', t(f0), t(1036), [rect_group(100, 100, WHITE)], blend=ADD); c.transform(h, pos=y(), scale=t.path((1015, (1140, 1780)), (1017, (1010, 1010)), (1018, (770, 770)), (1020, (490, 490)), (1024, (215, 215)), (1030, (62, 62)), (1036, (1, 1)))); c.effects(h, gaussian(t.path((1015, 60), (1020, 40), (1030, 18))))
    gm = put(c, 'glow', f0, 1052, t, [540, 965], t.path((1015, (420, 420)), (1018, (330, 330)), (1024, (190, 190)), (1030, (110, 110)), (1040, (70, 70)), (1052, (50, 50))), op=t.path((1015, 100), (1024, 80), (1030, 45), (1040, 16), (1052, 0)))
    bgw = lambda: t.path((1015, (150, 150)), (1024, (128, 128)), (1036, (114, 114)), (1070, (104, 104)), (1095, (100, 100))); turn = lambda: t.path((1070, 0), (1082, -4), (1090, -11), (1095, -20))
    put(c, 'bg_dark_lit', f0, 1052, t, [540, 960], bgw(), matte=(gm, MATTE_ALPHA), fx_=[P_exp(.7)]); put(c, 'bg_dark', f0, f1, t, [540, 960], bgw(), turn()); return c

def s12(tr):
    c, t, f0, f1 = scene('s12'); finish(c, f0, f1, t, 100); soft(c, t, (1095, 16), (1099, 0)); mid = 938
    # search pill
    mg = lambda: t.path((1202, (40, 40)), (1207, (88, 88)), (1213, (98, 98)), (1226, (100, 100))); go = lambda: t.path((1202, 0), (1206, 100))
    gl = c.shape('lens', t(1202), t(f1), [ellipse_group(1, 1, WHITE), path_group([[17, 17], [30, 30]], None, '#B9B6BF', 8, closed=False), P('ring', 'ADBE Vector Group', children=[P('Contents', 'ADBE Vectors Group', children=[P('Ellipse Path 1', 'ADBE Vector Shape - Ellipse', children=[P('Size', 'ADBE Vector Ellipse Size', v=[46, 46])]), P('Stroke 1', 'ADBE Vector Graphic - Stroke', children=[P('Color', 'ADBE Vector Stroke Color', v=hexc('#B9B6BF')), P('Stroke Width', 'ADBE Vector Stroke Width', v=8)])])])]); c.transform(gl, pos=[852, mid], scale=mg(), op=go())
    b = c.shape('button', t(1202), t(f1), [ellipse_group(124, 124, WHITE)]); c.transform(b, pos=[852, mid], scale=mg(), op=go())
    words(c, 'EarnEdits.com', 1197, f1, t, [262, mid + 21], SANS, 54, WHITE, reveal(t(1196), t(1234), based_on=1, blur=4, ease=(.3, .3, .7, .7)), justify=LEFT, tracking=-30)
    size = lambda: t.path((1185, (2, 2)), (1188, (128, 128)), (1191, (190, 149)), (1195, (505, 150)), (1200, (665, 150)), (1207, (724, 150)), (1220, (742, 150))); x = lambda: t.path((1185, (540, mid)), (1195, (540, mid)), (1207, (558, mid)), (1220, (563, mid)))
    def pill(name, **kw): L = c.shape(name, t(1185), t(f1), [P('Pill', 'ADBE Vector Group', children=[P('Contents', 'ADBE Vectors Group', children=[P('Rectangle Path 1', 'ADBE Vector Shape - Rect', children=[aeb.val('Size', 'ADBE Vector Rect Size', size()), P('Roundness', 'ADBE Vector Rect Roundness', v=75)]), *kw.pop('paint')])])], **kw); c.transform(L, pos=x()); return L
    pill('pill edge', paint=[P('Stroke 1', 'ADBE Vector Graphic - Stroke', children=[P('Color', 'ADBE Vector Stroke Color', v=hexc('#DAD6DC')), P('Stroke Width', 'ADBE Vector Stroke Width', v=5)])])
    pill('pill glass', paint=[P('Fill 1', 'ADBE Vector Graphic - Fill', children=[P('Color', 'ADBE Vector Fill Color', v=hexc('#B4B1BA'))])])
    n = c.null('title', 0, t(f1)); c.transform(n, pos=t.path((1097, (575, 830)), (1106, (586, 860)), (1114, (578, 877)), (1122, (556, 890)), (1130, (541, 900)), (1138, (530, 908)), (1146, (521, 918)), (1155, (519, 923)), (1165, (522, 922)), (1185, (524, 922))), scale=t.path(*[(f, (s, s)) for f, s in ((1097, 150), (1106, 139), (1114, 131), (1122, 122), (1130, 114.5), (1138, 109), (1146, 105), (1155, 102.4), (1165, 100.8), (1185, 100))]), rot=t.path((1097, 33), (1106, 28.5), (1114, 23), (1122, 16.5), (1130, 11.4), (1138, 7.8), (1146, 5.2), (1155, 3.3), (1165, 2.1), (1185, 1.6)))
    words(c, 'EDITORS', 1097, 1206, t, [0, 46], SLAB, 128, '#F4F2F0', reveal(t(1097), t(1121), based_on=1, blur=6, ease=(.3, .3, .7, .7)), parent=n, op=t.path((1189, 100), (1200, 0)), fx_=[drop_shadow('#FFFFFF', 26, 0, 0, 34)])
    # four project cards, each pushed in by a hand
    for i, (x0, y0, x1, y1, rot, f, flip, hx) in enumerate(((150, -330, 304, 552, 173, 1131, 1, 98), (980, -420, 747, 560, 190, 1133, 0, -98), (-180, 2130, 322, 1290, 10, 1132, 0, -98), (880, 2330, 777, 1295, -6, 1129, 1, 98))):
        d = lambda q: (x0 + (x1 - x0) * q, y0 + (y1 - y0) * q); n = c.null(f'card {i + 1}', t(f), t(f1)); c.transform(n, pos=t.path((f, d(0)), (f + 5, d(.30)), (f + 11, d(.64)), (f + 18, d(.855)), (f + 27, d(.952)), (f + 40, d(.985)), (f + 70, d(1)), (1265, d(1.02))), rot=t.path((f, rot + (14 if flip else -14)), (f + 11, rot + (6 if flip else -6)), (f + 24, rot + (1.4 if flip else -1.4)), (f + 52, rot)))
        put(c, 'arm', f, f1, t, [hx, 22], [-72 if flip else 72, 72], -3 if flip else 3, anchor=(233, 12), parent=n, fx_=[tint('#120603', '#c9846a', 50), drop_shadow('#000000', 70, 200, 10, 30)])
        put(c, 'aep2', f, f1, t, [0, 0], 71, parent=n, fx_=[tint('#1a10a8', '#9fa0ff', 62), drop_shadow('#1512B8', 80, 180, 0, 90)])
    put(c, 'glow', f0, f1, t, [540, 930], [150, 130], op=t.path((1095, 0), (1112, 17), (1265, 17)), blend=ADD)
    put(c, 'bg_grunge', f0, f1, t, [540, 960], t.path((1095, (116, 116)), (1114, (110, 110)), (1146, (104, 104)), (1185, (102.2, 102.2)), (1265, (100, 100))), fx_=[P_exp(.05)]); return c

def main(track, out):
    tr = json.load(open(track))
    for k in ('332', '333', '372', '896'): PIC[k] = pic_comp(k)
    made = [f(tr) for f in (s01, s02, s03, s04, s05, s06, s07, s08, s09, s10)]; made.append(s11(tr, made[-1])); made.append(s12(tr))
    m = PR.comp('MASTER', dur=1265 / FPS, fps=FPS)
    for c in made: a, b = SCENES[c.name]; m.precomp(c, a / FPS, b / FPS, start=a / FPS)
    for c in PR.comps:
        c.finalize()
        for L in c.layers:
            if L.get('is_track_matte'): L['enabled'] = False      # AE hides a matte layer; only its shape is used
    PR.dump(out); print(out, len(PR.comps), 'comps')
main(*sys.argv[1:3])
