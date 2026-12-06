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


def texture_layer(c, proj, file, w, h, blend, lv, t0, t1, anim=None, scale=170, name='tex', curves=None, pos=(0, 0), rot0=0):
    f = proj.still(file, w, h)
    L = c.footage(f, t0, t1, blend=blend); c.layers.pop()        # built, not yet placed
    L['name'] = name
    sx, sy = (scale, scale) if not isinstance(scale, (list, tuple)) else scale
    base_p, base_r = [540 + pos[0], 960 + pos[1]], rot0
    if anim:
        step, r = anim.get('step', 6) / F, _rng(anim.get('seed', 1))
        k = [(t0, base_p, 'hold', base_r)]
        for n in range(1, 4):                                   # three slightly different poses
            k.append((t0 + n * step, [base_p[0] + r() * 70, base_p[1] + r() * 70], 'hold', base_r + r() * 8))
        k.append((t0 + 4 * step, base_p, 'hold', base_r))       # = the first key, so the loop is seamless
        c.transform(L, pos=K(*[(t, p, e) for t, p, e, _ in k]), anchor=[w / 2, h / 2], scale=[sx, sy], rot=K(*[(t, rr, e) for t, _, e, rr in k]))
        for pr in L['props'][-1]['c']:
            if pr['m'] in ('ADBE Position', 'ADBE Rotate Z'): pr['x'] = 'loopOut("cycle")'
    else:
        c.transform(L, pos=base_p, anchor=[w / 2, h / 2], scale=[sx, sy], rot=base_r)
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


def library():
    """textures usable in a use: every tex_*.jpg|png in library/assets (Texturelabs `tex_tl_*`, the user's own `tex_user_*`, the old fixture)"""
    return sorted(f for f in os.listdir(ASSETS) if f.startswith('tex_') and f.lower().endswith(('.jpg', '.png')) and not f.startswith('tex_crumpled'))


def control_defs():
    """every per-use control (key, label, type, default, lo, hi, step, choices) - the Edit Lab builds the same list for textures the user adds by hand"""
    return [
        dict(key='on', label='Texture on', type='toggle', default=True),
        dict(key='file', label='Texture file (library)', type='select', choices=library(), default=None),
        dict(key='blend', label='Blend mode (by texture colour)', type='select', choices=list(BLENDS), default=None),
        dict(key='curves', label='Curves (luminance)', type='curves', default=None),
        dict(key='scale', label='Size X (%)', type='slider', default=200, lo=10, hi=1000, step=5),
        dict(key='scale_y', label='Size Y (%, 0 = same as X)', type='slider', default=0, lo=0, hi=1000, step=5),
        dict(key='pos_x', label='Position X offset (px)', type='slider', default=0, lo=-1500, hi=1500, step=5),
        dict(key='pos_y', label='Position Y offset (px)', type='slider', default=0, lo=-1500, hi=1500, step=5),
        dict(key='rot', label='Rotation (deg)', type='slider', default=0, lo=-360, hi=360, step=1),
        dict(key='disp', label='Displacement horizontal (px)', type='slider', default=3, lo=0, hi=200, step=0.5),
        dict(key='disp_y', label='Displacement vertical (px, -1 = same as horizontal)', type='slider', default=-1, lo=-1, hi=200, step=0.5),
        dict(key='animate', label='Animate texture (hold keys + loop)', type='toggle', default=False),
        dict(key='step', label='Hold length (frames)', type='slider', default=6, lo=3, hi=20, step=1),
        dict(key='seed', label='Pose seed', type='slider', default=1, lo=1, hi=99, step=1),
    ]


def _controls(pid, grp, e, fg):
    """one registry entry per tunable of this texture use -> dict of resolved values"""
    D = {d['key']: d for d in control_defs()}
    an = e.get('anim')
    R = lambda k, default, **kw: PR.param(f'{pid}.{k}', default, D[k]['label'], grp, D[k]['type'], D[k].get('lo', 0), D[k].get('hi', 100), D[k].get('step', 1), **kw)
    on = R('on', e.get('by') == 'user')   # Opus's plan starts OFF in the lab (user: zero-reset start); only textures the user adds start on
    file = R('file', e['tex'], choices=library())
    cls = stats(file)['class']
    blend = R('blend', e.get('blend') or BY_CLASS[cls][0], choices=list(BLENDS))
    cu = PR.param(f'{pid}.curves', curve_default(file, cls), D['curves']['label'], grp, 'curves', hist=hist(file))
    sc = R('scale', e.get('scale', 170)); sy = R('scale_y', 0)
    d = dict(on=on, file=file, blend=BLENDS[blend], curves=cu, scale=(sc, sy or sc), pos=(R('pos_x', 0), R('pos_y', 0)), rot=R('rot', 0))
    if fg:
        dx = R('disp', e.get('disp', 3)); dy = R('disp_y', -1); d['disp'] = (dx, dx if dy < 0 else dy)
    else: d['disp'] = (0, 0)
    animate = R('animate', bool(an)); step = R('step', (an or {}).get('step', 6)); seed = R('seed', (an or {}).get('seed', 1))
    d['anim'] = {'step': step, 'seed': seed} if animate else None
    return d


def _label(c, L): return f"{c.name} / {L['name']}" + (f" '{(L.get('text') or {}).get('text')}'" if L.get('text') else '')


def _effective(plan, scene):
    """Opus plan for the scene + the user's hand-added uses (params_overrides.json `__uses`: {id, scene, target: 'bg'|layer index, tex})"""
    sp = dict(plan.get('scenes', {}).get(scene) or {}); fg = list(sp.get('fg', [])); bgs = []
    for u in PR.OVR.get('__uses', []):
        if u.get('scene') != scene: continue
        e = {'tex': u['tex'], 'pid': u['id'], 'by': 'user', 'scale': 200}
        if u['target'] == 'bg': bgs.append(e)
        else: e['layer'] = int(u['target']); fg.append(e)
    return sp, fg, bgs


def apply(parts, proj, plan, only=None):
    """plan: {"scenes": {S1: {"bg": {...}, "fg": [{"layer": i, ...}]}}}; the user's hand-added uses come from params_overrides.json"""
    for c, t0, dur in parts:
        sp, fg, bgs = _effective(plan, c.name)
        if only and c.name not in only: continue
        if sp.get('texture') is False and not (any(e.get('by') == 'user' for e in fg) or bgs): continue
        if sp.get('texture') is False: fg = [e for e in fg if e.get('by') == 'user']
        fg = sorted(fg, key=lambda e: -e['layer'])           # bottom-up: earlier inserts only shift what is below
        for e in fg:
            if e.get('texture') is False: continue
            L = c.layers[e['layer']]
            k = _controls(e.get('pid') or f"{c.name}.fg{e['layer']}", _label(c, L), e, True)
            if not k['on']: continue
            T = texture_layer(c, proj, k['file'], 1920, 1280, k['blend'], None, 0, dur, k['anim'], k['scale'], name=f"tex fg {L['name']}", curves=k['curves'], pos=k['pos'], rot0=k['rot'])
            j = c.layers.index(L)
            T['has_track_matte'] = True; T['track_matte_type'] = aeb.MATTE_ALPHA
            insert(c, j, T)
            T['matte_layer'] = c.layers.index(L)                # L now sits one lower
            if k['disp'] != (0, 0):
                add_effect(L, fx('ADBE Displacement Map', 'Displacement Map', **{'0001': c.layers.index(T) + 1, '0002': 6, '0003': k['disp'][0], '0004': 6, '0005': k['disp'][1]}))
        bg = sp.get('bg')
        bl = ([bg] if bg and bg.get('texture') is not False and sp.get('texture') is not False else []) + bgs
        for e in bl:
            k = _controls(e.get('pid') or f"{c.name}.bg", f"{c.name} / background", e, False)
            if not k['on']: continue
            T = texture_layer(c, proj, k['file'], 1920, 1280, k['blend'], None, 0, dur, k['anim'], k['scale'], name='tex bg', curves=k['curves'], pos=k['pos'], rot0=k['rot'])
            pi = next((i for i, L in enumerate(c.layers) if L['name'] in ('paper', 'base')), len(c.layers) - 1)
            insert(c, pi, T)


SKIP = ('film_edge', 'mark', 'camera', 'tex ')


def targets(inv, scenes):
    """what the Edit Lab may texture: background + every text layer and plain (non-adjustment) footage layer; {scene: [{t: 'bg'|layer index, l: label}]}"""
    return {n: [{'t': 'bg', 'l': 'Background'}] + [{'t': L['i'], 'l': L['name'] + (f" \"{L['text'][:24]}\"" if L.get('text') else '')} for L in inv.get(n, {}).get('layers', [])
            if (L.get('type') == 'TextLayer' or (L.get('type') == 'AVLayer' and not L.get('adj'))) and not any(s in L['name'].lower() for s in SKIP)] for n in scenes}
