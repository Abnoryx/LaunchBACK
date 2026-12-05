"""wrong_views: studied-technique test effects, each a separate switch (user asked 2026-12-05: radial blur, stronger motion blur, match cut,
swipe, textures, heat/atmosphere; each its own version on scenes 1-5, plus one version with all). Layers are added to the master comp only,
never to the scene templates. Technique sources: workflows/video/study/v1..v6.md."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
from library import aeb
from library.aeb import K, fx, gaussian, OVERLAY, SCREEN, PIN_LIGHT

F = 30.0
MATCH_CUTS = [6.7, 8.333, 15.2, 21.233, 25.833]     # cutting the curve (v3/v5): zoom-out into the cut, settle after it
SWIPES = [3.233, 8.333, 18.267, 23.8]               # slab swipe hides the cut (v5 swipe)
TEX = ('tex_crumpled_paper.png', 1920, 1280)        # real public-domain photo (PROVENANCE_wrong_views.md)
ALL = ('radial', 'mblur', 'matchcut', 'swipe', 'texture', 'heat', 'dolly')
STARTS = []   # scene start times, filled by top_layers (for the dolly camera)


def _in(t, end): return t < end - 1e-3


def top_layers(m, proj, FX, cuts, end):
    """called BEFORE the scene precomps are added (layers append below)"""
    if 'dolly' in FX:   # v6: flat cards in a 3D camera: dolly back after every cut (ease-out), focus-pull blur on the scene layers
        STARTS[:] = [0.0] + list(cuts)
        fr = []
        for i in range(int(end * F) + 1):
            t = i / F; s0 = max(x for x in STARTS if x <= t + 1e-6); p = min((t - s0) / 0.6, 1.0)
            fr.append((t, 540, 960, -1500 + 450 * (1 - p) ** 3))
        m.camera('dolly cam', 0, end, fr)
    if 'swipe' in FX:
        for T in [s for s in SWIPES if _in(s, end)]:
            L = m.shape('swipe slab', T - 0.4, T + 0.4, [aeb.rect_group(1700, 3000, color='#E10600')], motion_blur=True)
            m.transform(L, pos=K((T - 0.27, [-1150, 960], (0.6, 0, 0.2, 1)), (T + 0.27, [2230, 960])), rot=-10)
            m.effects(L, gaussian(10), fx('ADBE Motion Blur', 'Directional Blur', **{'0001': 0, '0002': 140}))
    if 'radial' in FX or 'matchcut' in FX:
        pts = [c for c in (cuts if 'radial' in FX else MATCH_CUTS) if _in(c, end)]
        keys = [(0, 0, 'lin')]
        for c in pts:
            keys += [(c - 0.12, 0, (0.6, 0, 1, 1)), (c, 24 if 'radial' in FX else 14, (0, 0, 0.3, 1)), (c + 0.3, 0, 'lin')]
        keys.append((end, 0))
        keys = sorted({k[0]: k for k in keys}.values())
        L = m.adjustment('radial blur', 0, end)
        m.effects(L, fx('ADBE Radial Blur', 'Radial Blur', **{'0001': K(*keys), '0002': [540, 960], '0003': 2, '0004': 48}))
    if 'heat' in FX:
        L = m.adjustment('heat shimmer', 0, end)
        m.effects(L, fx('ADBE Turbulent Displace', 'Turbulent Displace', **{'0002': 12, '0003': 70, '0005': 2, '0006': K((0, 0), (end, 1440))}), gaussian(1.2))
        warm = proj.solid('#FF8A4C', 1080, 1920, 'warm')
        m.footage(warm, 0, end, blend=SCREEN)
        m.transform(m.layers[-1], op=10)
    if 'texture' in FX:
        f = proj.still(*TEX)
        for rot, sc, blend, op in ((90, 100, OVERLAY, 80), (270, 135, PIN_LIGHT, 40)):   # v4: Overlay + Pin Light, fixed to the screen
            L = m.footage(f, 0, end, blend=blend)
            m.transform(L, pos=[540, 960], anchor=[960, 640], scale=[sc, sc], rot=rot, op=op)


def scene_xform(m, L, t0, t1, FX):
    """cutting the curve on a scene's precomp layer: settle in after an incoming cut, zoom out into an outgoing one"""
    if 'dolly' in FX:
        m.transform(L, pos=[540, 960, 0], anchor=[540, 960, 0])
        m.effects(L, gaussian(K((t0, 14, (0, 0, 0.3, 1)), (t0 + 0.4, 0), (t1, 0))))
    if 'matchcut' not in FX: return
    inn = any(abs(t0 - c) < 1e-3 for c in MATCH_CUTS)
    out = any(abs(t1 - c) < 1e-3 for c in MATCH_CUTS)
    if not (inn or out): return
    keys = []
    if inn: keys += [(t0, [135, 135], (0, 0, 0.3, 1)), (t0 + 20 / F, [100, 100], 'lin')]
    if out: keys += [(t1 - 8 / F, [100, 100], (0.7, 0, 1, 1)), (t1, [135, 135], 'lin')]
    m.transform(L, pos=[540, 960], anchor=[540, 960], scale=K(*keys))


def post(d, FX):
    """motion blur version: every layer samples sub-frames; shutter 360 deg (render with --samples 4+)"""
    if 'mblur' not in FX: return
    for c in d['comps']:
        c['motion_blur'] = True; c['shutter_angle'] = 360; c['shutter_phase'] = -180
        for L in c['layers']: L['motion_blur'] = True
