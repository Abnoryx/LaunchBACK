"""wrong_views: studied-technique test effects, each a separate switch (user asked 2026-12-05: radial blur, stronger motion blur, vox-paced
match cut, depth (dolly + per-depth DOF), bg/asset textures; each its own version on scenes 1-5, plus one version with all). Layers are added to the master comp only,
never to the scene templates. Technique sources: workflows/video/study/v1..v6.md."""
import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
from library import aeb
from gen import params as PR; PR.use(os.path.dirname(os.path.abspath(__file__)))
from library.aeb import K, fx, gaussian, OVERLAY, SCREEN, PIN_LIGHT

F = 30.0
MATCH_CUTS = None   # vox pace on every cut (set from the real cut times by top_layers)
ALL = ('radial', 'mblur', 'matchcut', 'dolly', 'dof', 'texbg', 'texfg')   # heat and swipe removed 2026-12-05 (user)
STARTS = []   # scene start times, filled by top_layers (for the dolly camera)


def _in(t, end): return t < end - 1e-3


def top_layers(m, proj, FX, cuts, end):
    """called BEFORE the scene precomps are added (layers append below)"""
    global MATCH_CUTS
    MATCH_CUTS = list(cuts)
    if 'dolly' in FX:   # v6: flat cards in a 3D camera: dolly back after every cut (ease-out), focus-pull blur on the scene layers
        STARTS[:] = [0.0] + list(cuts)
        dist = PR.param('dolly.distance', 450, 'Dolly-back start distance (px, closer = bigger)', 'Camera dolly (video 6)', 'slider', 0, 1000, 10)
        dd = PR.param('dolly.duration', 0.6, 'Dolly-back duration (s)', 'Camera dolly (video 6)', 'slider', 0.2, 2.0, 0.05)
        fr = []
        for i in range(int(end * F) + 1):
            t = i / F; s0 = max(x for x in STARTS if x <= t + 1e-6); p = min((t - s0) / dd, 1.0)
            fr.append((t, 540, 960, -1500 + dist * (1 - p) ** 3))
        m.camera('dolly cam', 0, end, fr)
    if 'radial' in FX or 'matchcut' in FX:
        pts = [c for c in cuts if _in(c, end)]
        amt = PR.param('radial.amount', 24 if 'radial' in FX else 14, 'Radial blur peak at each cut', 'Radial blur / cut zoom', 'slider', 0, 100, 1)
        lead = PR.param('radial.lead', 0.12, 'Ramp-in before the cut (s)', 'Radial blur / cut zoom', 'slider', 0.02, 0.6, 0.01)
        tail = PR.param('radial.tail', 0.3, 'Ramp-out after the cut (s)', 'Radial blur / cut zoom', 'slider', 0.05, 1.0, 0.01)
        q = PR.param('radial.quality', 48, 'Radial blur samples', 'Radial blur / cut zoom', 'slider', 8, 64, 1)
        keys = [(0, 0, 'lin')]
        for c in pts:
            keys += [(c - lead, 0, (0.6, 0, 1, 1)), (c, amt, (0, 0, 0.3, 1)), (c + tail, 0, 'lin')]
        keys.append((end, 0))
        keys = sorted({k[0]: k for k in keys}.values())
        L = m.adjustment('radial blur', 0, end)
        m.effects(L, fx('ADBE Radial Blur', 'Radial Blur', **{'0001': K(*keys), '0002': [540, 960], '0003': 2, '0004': q}))


G_VOX = 'Vox pace (cut zoom + drift)'


def scene_xform(m, L, t0, t1, FX):
    """vox pace on a scene's precomp layer (one Transform only: dolly 3D + cutting-the-curve zoom + drift)"""
    d3 = 'dolly' in FX
    infl = PR.param('vox.influence', 80, 'Ease influence % (80 = Vox)', G_VOX, 'slider', 33, 95, 1) / 100
    VOX, VOX_IN, VOX_OUT = (infl, 0.0, 1 - infl, 1.0), (0.0, 0.0, 1 - infl, 1.0), (infl, 0.0, 1.0, 1.0)
    EXIT_F = PR.param('vox.exit', 5, 'Frames moving into the cut', G_VOX, 'slider', 2, 20, 1)
    ENTER_F = PR.param('vox.enter', 10, 'Frames settling after the cut (golden ratio 2x exit)', G_VOX, 'slider', 4, 40, 1)
    ENTRY = PR.param('vox.entryscale', 135, 'Scale at the cut (%)', G_VOX, 'slider', 100, 250, 1)
    DRIFT = PR.param('vox.drift', 4, 'Drift through the scene (% scale)', G_VOX, 'slider', 0, 20, 0.5)
    pos, anc = ([540, 960, 0], [540, 960, 0]) if d3 else ([540, 960], [540, 960])
    if d3:
        m.effects(L, gaussian(K((t0, PR.param('dolly.focuspull', 14, 'Entry focus-pull blur', 'Camera dolly (video 6)', 'slider', 0, 60, 1), (0, 0, 0.3, 1)), (t0 + PR.param('dolly.focustime', 0.4, 'Focus-pull time (s)', 'Camera dolly (video 6)', 'slider', 0.1, 1.5, 0.05), 0), (t1, 0))))
    if 'matchcut' not in FX:
        if d3: m.transform(L, pos=pos, anchor=anc)
        return
    inn = any(abs(t0 - c) < 1e-3 for c in MATCH_CUTS)
    out = any(abs(t1 - c) < 1e-3 for c in MATCH_CUTS)
    keys = []
    if inn: keys += [(t0, [ENTRY, ENTRY], VOX_IN), (t0 + ENTER_F / F, [100, 100], VOX)]
    else: keys += [(t0, [100, 100], VOX)]
    mid = t1 - (EXIT_F / F if out else 0)
    keys += [(mid, [100 + DRIFT, 100 + DRIFT], VOX_OUT if out else 'lin')]
    if out: keys += [(t1, [ENTRY, ENTRY])]
    else: keys += [(t1, [100 + DRIFT, 100 + DRIFT])]
    m.transform(L, pos=pos, anchor=anc, scale=K(*keys))


def scene_dof(parts):
    """camera DOF in every scene comp that has a camera: focus distance follows the camera zoom (AE default), so assets that push
    toward the lens (near) or recede blur by distance from the focus plane"""
    import copy
    aperture = PR.param('dof.aperture', 90, 'DOF aperture (bigger = blurrier)', 'Depth of field', 'slider', 0, 400, 5)
    level = PR.param('dof.level', 100, 'DOF blur level %', 'Depth of field', 'slider', 0, 300, 5)
    for c, t0, dur in parts:
        for L in c.layers:
            if L['type'] != 'CameraLayer': continue
            co = next((p for p in L['props'] if p['m'] == 'ADBE Camera Options Group'), None)
            zp = next((p for p in (co or {}).get('c', []) if p['m'] == 'ADBE Camera Zoom'), None)
            if not zp or any(p['m'] == 'ADBE Camera Depth of Field' for p in co['c']): continue
            fp = copy.deepcopy(zp); fp['n'], fp['m'] = 'Focus Distance', 'ADBE Camera Focus Distance'
            co['c'] += [aeb.P('Depth of Field', 'ADBE Camera Depth of Field', v=1), fp,
                        aeb.P('Aperture', 'ADBE Camera Aperture', v=aperture), aeb.P('Blur Level', 'ADBE Camera Blur Level', v=level)]


def post(d, FX):
    """motion blur version: every layer samples sub-frames; shutter 360 deg (render with --samples 4+)"""
    if 'mblur' not in FX: return
    for c in d['comps']:
        sa = PR.param('mblur.shutter', 360, 'Shutter angle (deg)', 'Motion blur', 'slider', 0, 720, 10)
        c['motion_blur'] = True; c['shutter_angle'] = sa; c['shutter_phase'] = -sa / 2
        for L in c['layers']: L['motion_blur'] = True


def inventory(parts, path):
    """scene -> layers (name, type, blend, 3D) so texture assignment (Opus) knows what text/assets exist"""
    inv = {}
    for c, t0, dur in parts:
        inv[c.name] = {'start': round(t0, 3), 'dur': round(dur, 3),
                       'layers': [{'i': i, 'name': L['name'], 'type': L['type'], 'blend': L.get('blending_mode'), 'adj': bool(L.get('adjustment_layer')),
                                   'd3': bool(L.get('three_d_layer')), 'text': (L.get('text') or {}).get('text')} for i, L in enumerate(c.layers)]}
    json.dump(inv, open(path, 'w'), indent=1)


# ---------------------------------------------------------------- raw layer properties ("every single thing" in Edit Lab)
RAW_SKIP = ('Source Text',)


def raw_params(d, scenes):
    """Register one control per STATIC numeric/colour property of every layer in the given scene comps (transform values, effect params,
    text size/colour, ...) and apply any override. Keyed properties are listed read-only elsewhere (their keys stay as built)."""
    names = set(scenes)
    for c in d['comps']:
        if c['name'] not in names: continue
        for i, L in enumerate(c['layers']):
            if L['name'].startswith('tex '): continue
            grp = f"Raw / {c['name']} / layer {i} {L['name']}"
            def leaf(p, path):
                if p.get('k') or p.get('x'): return
                v = p.get('v')
                pid = f"raw:{c['name']}:{i}:{path}"
                if isinstance(v, bool) or v is None or p.get('n') in RAW_SKIP: return
                if isinstance(v, (int, float)):
                    p['v'] = PR.param(pid, v, f"{path.replace('/', ' > ')}", grp, 'slider', min(0, v * 2), max(1, abs(v) * 2.5), 0.01 if abs(v) < 5 else 1)
                elif isinstance(v, list) and v and all(isinstance(x, (int, float)) for x in v) and len(v) <= 4:
                    if 'olor' in path and len(v) >= 3 and all(0 <= x <= 1 for x in v[:3]):
                        hx = '#%02x%02x%02x' % tuple(round(x * 255) for x in v[:3])
                        n = PR.param(pid, hx, path.replace('/', ' > '), grp, 'color')
                        p['v'] = [int(n[k:k + 2], 16) / 255 for k in (1, 3, 5)] + list(v[3:])
                    else:
                        for j in range(len(v)):
                            v[j] = PR.param(f"{pid}[{j}]", v[j], f"{path.replace('/', ' > ')} [{'xyzw'[j]}]", grp, 'slider', min(0, v[j] * 2), max(1, abs(v[j]) * 2.5), 0.01 if abs(v[j]) < 5 else 1)
            def walk(ps, path):
                for p in ps or []:
                    if not isinstance(p, dict): continue
                    q = f"{path}/{p.get('n') or p.get('m')}" if path else (p.get('n') or p.get('m'))
                    if p.get('c') is not None: walk(p['c'], q)
                    else: leaf(p, q)
            walk(L.get('props'), '')
