"""Monkey & Jar reel from the Hormozi group: its 13 scenes, exact windows, original order (the last scene stops before the creator's own
'comment EDITORS' ad at 35.4 s). Per scene: extract.aep_template apply (texts from slots.json by layer id, accent red, ease from config,
footage swaps from assets_out/swap.json, green UI recoloured red), then a render manifest.
usage: python3 gen/runs/monkey_jar/build.py [preview|final]   -> work/manifest.json for kgl.render_multi or render_local.py"""
import glob, json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageSequence
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..')); sys.path.insert(0, VID)
W = os.path.join(HERE, 'work'); os.makedirs(W, exist_ok=True)
TPL = '/home/user/tpl/lib/hormozi'; NEW = os.path.join(HERE, 'assets_out')
cfg = json.load(open(os.path.join(VID, 'gen', 'config.json'))); EASE = cfg.get('ease', 'quad_out'); ACCENT = cfg['rules'].get('accent', '#E10600')
OUT = sys.argv[1] if len(sys.argv) > 1 else 'preview'
EXTRA = '--samples 1 --preview 540' if OUT == 'preview' else '--samples 4'
END = {13: 35.4}
DROP = {3}         # v2 (user): scene 3, the journal list, only repeated 'reaches in / grabs the rice' -> left out
KEEP_REAL = {'1059'}   # v2 (user): the phone's app grid keeps the real apps and their real logos (no swap, no red recolour)   # scene 13 runs on into the creator's ad (grid paper, 'comment EDITORS', AEP icons): cut there
SWAP = json.load(open(os.path.join(NEW, 'swap.json')))
SLOTS = json.load(open(os.path.join(HERE, 'slots.json')))
RED = os.path.join(W, 'footage_red'); os.makedirs(RED, exist_ok=True)


def to_red(im):   # greens/cyans/blues (hue 75-260, saturation > 0.25) -> red hue; lightness, saturation, alpha kept
    a = im.convert('RGBA'); hsv = np.array(a.convert('RGB').convert('HSV')); h = hsv[..., 0].astype(float) * 360 / 255
    m = (hsv[..., 1] > 64) & (h >= 75) & (h <= 260); hsv[..., 0][m] = 251
    out = Image.fromarray(hsv, 'HSV').convert('RGB').convert('RGBA'); out.putalpha(a.getchannel('A')); return out


def inband(path):
    im = Image.open(path).convert('RGBA'); im.thumbnail((120, 120)); hsv = np.array(im.convert('RGB').convert('HSV')); m = np.array(im.getchannel('A')) > 50
    if not m.any(): return 0
    h = hsv[..., 0].astype(float) * 360 / 255; return float(((hsv[..., 1] > 64) & (h >= 75) & (h <= 260))[m].mean())


def red_copy(fid, path):
    ext = path.rsplit('.', 1)[-1].lower(); out = os.path.join(RED, f'red_{fid}.{"gif" if ext == "gif" else "png"}')
    if os.path.exists(out): return out
    im = Image.open(path)
    if ext == 'gif':
        fr = [to_red(f.copy()) for f in ImageSequence.Iterator(im)]; fr[0].save(out, save_all=True, append_images=fr[1:], loop=0, duration=im.info.get('duration', 40), disposal=2, transparency=0)
    else: to_red(im).save(out)
    return out


def patch(n, path):   # project-level edits after extract.aep_template apply
    d = json.load(open(path))
    for c in d['comps']:
        for l in c['layers']:
            if l.get('type') == 'ThreeDModelLayer' and 'wine_bottle' in l['name']: l['enabled'] = False   # alcohol bottle off: the real jar (735) carries the beat
            for p in l['props']:   # Color Balance (HLS) hue shifts turned the original teal into green; on our red they land on magenta -> no shift
                for e in p.get('c', []):
                    if e.get('n', '').startswith('Color Balance (HLS)'):
                        for q in e.get('c', []):
                            if q.get('n') == 'Hue' and not q.get('k'): q['v'] = 0.0
    if n == 7: add_flame(d)
    if n == 4: scene4_rice_only(d)
    json.dump(d, open(path, 'w'))


def scene4_rice_only(d):
    """v3 (user): scene 4 is only the rice beat - the app grid is gone (it made no sense there) - with more camera movement.
    The original camera chain (Primary Null 3 > 2 > 1 > Null 29 > 28 > Camera) flies back and aside to the apps from ~1 s:
    those keys now push in and drift around REACH IN / GRABS THE / RICE instead, ending on a swing."""
    c = next(c for c in d['comps'] if c['name'] == 'scene 4')
    def flat(ps):
        for q in ps:
            yield q
            yield from flat(q.get('c', []))
    def keys(L, name):
        tg = next(p for p in L['props'] if p['n'] == 'Transform')
        return next(q for q in flat(tg['c']) if q['n'] == name)['k']
    for L in c['layers']:
        if 7 <= L['i'] <= 16: L['enabled'] = False   # Shape Layer 2, the 4 badge, the app labels, 'without', the app-grid null, apps.png, its flash
    by = {L['name']: L for L in c['layers']}
    for k in keys(by['Primary Null 3'], 'Position'):   # hold, then a slow push in (+z) with a slight drop
        k['v'] = [347.0, 871.0, 440.5] if k['t'] < 2.0 else [330.0, 885.0, 540.0]
    k2 = keys(by['Primary Null 2'], 'Position'); k2[0]['v'] = [50.0, 50.0, 97.5]; k2[-1]['v'] = [-30.0, 20.0, 20.0]   # a slide with a little push, not the pull back to the apps
    for k in keys(by['Null 29'], 'Position'):   # was: pull back 271 and aside at 1.33 s -> pull back less, drift, then swing right at the end
        if abs(k['t'] - 1.333) < .05 or abs(k['t'] - 2.267) < .05: k['v'] = [110.0, 60.0, -170.0]
        if abs(k['t'] - 2.6) < .05: k['v'] = [190.0, 40.0, -120.0]
    for k in keys(by['Null 29'], 'Z Rotation'):
        if k['t'] > 1: k['v'] = -12.0 if not isinstance(k['v'], list) else [-12.0]


def add_flame(d):
    """The fire on the match is CC Particle Systems (not drawn by our engine): put a real burning-match clip (assets_out/flame.mp4, screen
    blend) on the match head, parented to the match so it follows the hand."""
    import copy
    c = next(c for c in d['comps'] if c['name'] == 'Fire_Glow 2'); match = next(l for l in c['layers'] if l['name'] == 'match')
    src = next(l for cc in d['comps'] if cc['name'] == 'Fire' for l in cc['layers'])   # a plain footage AVLayer to copy the shape of
    fid = 990001
    d['footage'].append(dict(id=fid, name='flame.mp4', width=300, height=600, duration=16.0, frame_rate=30.0, has_audio=False, has_video=True,
                             pixel_aspect=1.0, source_type='FileSource', is_still=False, loop=1, file=os.path.join(NEW, 'flame.mp4')))
    L = copy.deepcopy(src); L.update(name='real flame', src='flame.mp4', src_id=fid, blending_mode=5222, parent=match['i'], in_point=0.0,
                                     out_point=c['dur'], start_time=0.0, i=5.5)   # the engine stacks by i (lower = on top): just above 'Front Hand' (6)
    def flat(ps):
        for q in ps:
            yield q
            yield from flat(q.get('c', []))
    for p in L['props']:
        if p['n'] == 'Effects': p['c'] = []
    L['props'] = [p for p in L['props'] if p['n'] not in ('Time Remap', 'Replace Source', 'Marker')]
    for p in L['props']:
        if p['n'] == 'Transform':
            for q in flat(p.get('c', [])):
                q.pop('k', None)
                if q['n'] == 'Anchor Point': q['v'] = [150.0, 470.0, 0.0]          # flame base in the clip
                if q['n'] == 'Position': q['v'] = [705.0, 400.0, 0.0]             # the match head, in the match layer's space
                if q['n'] == 'Scale': q['v'] = [44.0, 44.0, 100.0]
                if q['n'] == 'Opacity': q['v'] = 100.0
    at = next(k for k, l in enumerate(c['layers']) if l['name'] == 'Front Hand')
    c['layers'].insert(at, L)   # above the hands and the match


entries, report = [], {}
for f in sorted(glob.glob(f'{TPL}/templates/shot_*.json')):
    n = int(re.search(r'shot_(\d+)', f).group(1)); t = json.load(open(f))['template']
    if n in DROP: continue
    texts = {x['id']: SLOTS[x['id']] for x in t['params']['texts'] if x['id'] in SLOTS}
    report[n] = (len(texts), len(t['params']['texts']))
    foot = {}
    for x in t['params']['footage']:
        fid = str(x['id']); pth = os.path.join(TPL, 'assets', x['name'])
        if fid in SWAP: foot[fid] = SWAP[fid]
        elif fid in KEEP_REAL: continue
        elif os.path.exists(pth) and x['name'].lower().rsplit('.', 1)[-1] in ('jpg', 'jpeg', 'png', 'gif') and inband(pth) > 0.05: foot[fid] = red_copy(fid, pth)
    pj = os.path.join(W, f'params_{n:02d}.json')
    json.dump(dict(texts=texts, accent=ACCENT, bands=[[75, 260]], ease=EASE, footage=foot), open(pj, 'w'), ensure_ascii=False)
    out = os.path.join(W, f'proj_{n:02d}.json')
    r = subprocess.run([sys.executable, '-m', 'extract.aep_template', 'apply', f, pj, out], cwd=VID, capture_output=True, text=True)
    if r.returncode: sys.exit(f'apply failed for shot {n}: {r.stderr[-400:]}')
    patch(n, out)
    a, b = t['window']; b = min(b, END.get(n, b))
    entries.append(dict(project=out, comp=t['root'], **{'from': a, 'to': b}, label=f'{n:02d}', footage=['hz', 'red', 'new'], extra=EXTRA))
man = dict(footage={'hz': f'{TPL}/assets', 'red': RED, 'new': NEW}, entries=entries, fps=30)
json.dump(man, open(os.path.join(W, 'manifest.json'), 'w'), indent=1)
print(len(entries), 'scenes', round(sum(e['to'] - e['from'] for e in entries), 2), 's; texts set per scene (set/total):', report)
