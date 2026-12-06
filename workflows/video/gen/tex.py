"""Texture pass v2 (user's method, 2026-12-05). BG textures and text/asset textures are applied separately.
 - blend mode by texture colour: dark -> Lighten/Screen, light -> Darken/Multiply, neutral grey -> Overlay/Soft Light/Hard Light
 - layer opacity is NEVER touched; strength is only the texture's own AE-style Levels (input black/gamma/white, output black/white)
 - text/asset textures: a textured copy above the layer, alpha-matted by the layer, + Displacement Map on the layer with that texture as map
 - animation (optional): pos+rot key, +step frames small move/rotate, x2 more, then back to the first key; all HOLD; loopOut("cycle") on both
Assignment comes from tex_plan.json (made by the Opus advisor, re-run when new textures land). Layers are added to scene comps in memory
before the master comp exists, so references are bumped (bump) when a layer is inserted."""
import json, math, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from library import aeb
from gen import params as PR
from library.aeb import K, fx, P, MULTIPLY, SCREEN, OVERLAY, LIGHTEN, DARKEN, SOFT_LIGHT, HARD_LIGHT

F = 30.0
HERE = os.path.dirname(os.path.abspath(__file__))
ASSETS = os.path.join(HERE, '..', 'library', 'assets')
BLENDS = {'MULTIPLY': MULTIPLY, 'SCREEN': SCREEN, 'OVERLAY': OVERLAY, 'LIGHTEN': LIGHTEN, 'DARKEN': DARKEN, 'SOFT_LIGHT': SOFT_LIGHT, 'HARD_LIGHT': HARD_LIGHT}
BY_CLASS = {'dark': ('SCREEN', 'LIGHTEN'), 'light': ('MULTIPLY', 'DARKEN'), 'neutral': ('OVERLAY', 'SOFT_LIGHT', 'HARD_LIGHT')}


def stats(file):
    """class from the NEUTRALISED texture (user rule: coloured textures are desaturated first); `coloured` -> a Tint (saturation 0) effect is added"""
    im = Image.open(os.path.join(ASSETS, file)).convert('RGB').resize((480, 320))
    a = np.asarray(im.convert('L'), dtype=float) / 255
    sat = float(np.asarray(im.convert('HSV'))[..., 1].mean() / 255)
    m = float(a.mean())
    return {'mean': round(m, 3), 'std': round(float(a.std()), 3), 'sat': round(sat, 3), 'coloured': sat > 0.12,
            'class': 'dark' if m < 0.30 else 'light' if m > 0.62 else 'neutral'}


def curve_default(file, cls):
    """Curves is the ONLY strength control (user, AE Curves panel). Neutral textures: pull the mean to mid grey (overlay/soft/hard light do
    nothing at exactly 0.5) with a gentle S; dark/light textures: identity (their blend modes already key on black/white)."""
    s = stats(file)
    if cls == 'neutral':
        m = int(round(min(0.8, max(0.2, s['mean'])) * 255))
        return {'pts': [[0, 0], [m, 128], [255, 255]]}
    return {'pts': [[0, 0], [255, 255]]}


def hist(file, n=48):
    a = np.asarray(Image.open(os.path.join(ASSETS, file)).convert('L').resize((480, 320)))
    h = np.histogram(a, bins=n, range=(0, 256))[0].astype(float)
    return [round(x / h.max(), 3) for x in h]


def levels_fx(lv):  # kept for old projects only; the texture pass uses Curves
    return fx('ADBE Pro Levels2', 'Levels', **{'0003': lv['ib'], '0004': lv['iw'], '0005': lv['ga'], '0006': lv['ob'], '0007': lv['ow']})


def bump(c, idx):
    """a layer is about to be inserted at idx: shift every stored layer reference at or below it"""
    def walk(p, par=None):
        if isinstance(p, dict):
            if p.get('m') in ('ADBE Compound Blur', 'ADBE Displacement Map'):
                for ch in p.get('c') or []:
                    if ch.get('m') == p['m'] + '-0001' and isinstance(ch.get('v'), (int, float)) and ch['v'] - 1 >= idx and ch['v'] > 0: ch['v'] += 1
            for v in p.values(): walk(v)
        elif isinstance(p, list):
            for v in p: walk(v)
    for X in c.layers:
        for k in ('parent', 'matte_layer'):
            if X.get(k) is not None and X[k] >= idx: X[k] += 1
        walk(X.get('props'))


def insert(c, idx, L):
    bump(c, idx); c.layers.insert(idx, L)


def _rng(seed):
    s = [seed * 9301 + 49297]
    def r():
        s[0] = (s[0] * 9301 + 49297) % 233280
        return s[0] / 233280 - 0.5
    return r


def texture_layer(c, proj, file, w, h, blend, lv, t0, t1, anim=None, scale=170, name='tex', curves=None):
    f = proj.still(file, w, h)
    L = c.footage(f, t0, t1, blend=blend); c.layers.pop()        # built, not yet placed
    L['name'] = name
    base_p, base_r = [540, 960], 0
    if anim:
        step, r = anim.get('step', 6) / F, _rng(anim.get('seed', 1))
        k = [(t0, base_p, 'hold', base_r)]
        for n in range(1, 4):                                   # three slightly different poses
            k.append((t0 + n * step, [540 + r() * 70, 960 + r() * 70], 'hold', base_r + r() * 8))
        k.append((t0 + 4 * step, base_p, 'hold', base_r))       # = the first key, so the loop is seamless
        c.transform(L, pos=K(*[(t, p, e) for t, p, e, _ in k]), anchor=[w / 2, h / 2], scale=[scale, scale], rot=K(*[(t, rr, e) for t, _, e, rr in k]))
        for pr in L['props'][-1]['c']:
            if pr['m'] in ('ADBE Position', 'ADBE Rotate Z'): pr['x'] = 'loopOut("cycle")'
    else:
        c.transform(L, pos=base_p, anchor=[w / 2, h / 2], scale=[scale, scale], rot=base_r)
    effs = []
    if stats(file)['coloured']:                                   # saturation 0: Tint maps black->black, white->white at 100 %
        effs.append(fx('ADBE Tint', 'Tint', **{'0001': [0, 0, 0, 1], '0002': [1, 1, 1, 1], '0003': 100}))
    if curves:
        effs.append(fx('ADBE CurvesCustom', 'Curves'))
        effs[-1]['c'] = [P('Curve', 'ADBE CurvesCustom-0001', v={'_curves': 1, 'channels': {'rgb': curves['pts'], 'red': IDENT, 'green': IDENT, 'blue': IDENT}})]
    c.effects(L, *effs)
    return L


def add_effect(L, e):
    for p in L['props']:
        if p['m'] == 'ADBE Effect Parade': p['c'].append(e); return
    L['props'].append(P('Effects', 'ADBE Effect Parade', children=[e]))


IDENT = [[0, 0], [255, 255]]


def _controls(pid, grp, file, e, fg):
    """one registry entry per tunable of this texture use -> (enabled, blend, levels, curves, disp, anim, scale)"""
    cls = stats(file)['class']
    on = PR.param(pid + '.on', True, 'Texture on', grp, 'toggle')
    blend = PR.param(pid + '.blend', e.get('blend') or BY_CLASS[cls][0], 'Blend mode (by texture colour)', grp, 'select', choices=list(BLENDS))
    lv = None
    cu = PR.param(pid + '.curves', curve_default(file, cls), 'Curves (luminance)', grp, 'curves', hist=hist(file))
    disp = PR.param(pid + '.disp', e.get('disp', 3), 'Displacement (px)', grp, 'slider', 0, 20, 0.5) if fg else 0
    an = e.get('anim')
    animate = PR.param(pid + '.animate', bool(an), 'Animate texture (hold keys + loop)', grp, 'toggle')
    step = PR.param(pid + '.step', (an or {}).get('step', 6), 'Hold length (frames)', grp, 'slider', 3, 20, 1)
    seed = PR.param(pid + '.seed', (an or {}).get('seed', 1), 'Pose seed', grp, 'slider', 1, 99, 1)
    scale = PR.param(pid + '.scale', e.get('scale', 170), 'Texture scale (%)', grp, 'slider', 100, 400, 5)
    return on, BLENDS[blend], lv, cu, disp, ({'step': step, 'seed': seed} if animate else None), scale


def apply(parts, proj, plan, only=None):
    """plan: {"scenes": {S1: {"bg": {...}, "fg": [{"layer": i, ...}]}}}"""
    for c, t0, dur in parts:
        sp = plan.get('scenes', {}).get(c.name)
        if not sp or sp.get('texture') is False or (only and c.name not in only): continue
        fg = sorted(sp.get('fg', []), key=lambda e: -e['layer'])     # bottom-up: earlier inserts only shift what is below
        targets = [(c.layers[e['layer']], e) for e in fg if e.get('texture') is not False]
        for L, e in targets:
            file = e['tex']
            on, blend, lv, cu, disp, anim, scale = _controls(f"{c.name}.fg{e['layer']}", f"{c.name} / {L['name']}" + (f" '{(L.get('text') or {}).get('text')}'" if L.get('text') else ''), file, e, True)
            if not on: continue
            T = texture_layer(c, proj, file, 1920, 1280, blend, lv, 0, dur, anim, scale, name=f"tex fg {L['name']}", curves=cu)
            j = c.layers.index(L)
            T['has_track_matte'] = True; T['track_matte_type'] = aeb.MATTE_ALPHA
            insert(c, j, T)
            T['matte_layer'] = c.layers.index(L)                # L now sits one lower
            if disp > 0:
                add_effect(L, fx('ADBE Displacement Map', 'Displacement Map', **{'0001': c.layers.index(T) + 1, '0002': 6, '0003': disp, '0004': 6, '0005': disp}))
        bg = sp.get('bg')
        if bg and bg.get('texture') is not False:
            file = bg['tex']
            on, blend, lv, cu, _, anim, scale = _controls(f"{c.name}.bg", f"{c.name} / background", file, bg, False)
            if on:
                T = texture_layer(c, proj, file, 1920, 1280, blend, lv, 0, dur, anim, scale, name='tex bg', curves=cu)
                pi = next((i for i, L in enumerate(c.layers) if L['name'] in ('paper', 'base')), len(c.layers) - 1)
                insert(c, pi, T)
