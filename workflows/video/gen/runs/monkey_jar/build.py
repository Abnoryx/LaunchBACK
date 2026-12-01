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
END = {13: 35.4}   # scene 13 runs on into the creator's ad (grid paper, 'comment EDITORS', AEP icons): cut there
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
    json.dump(d, open(path, 'w'))


entries, report = [], {}
for f in sorted(glob.glob(f'{TPL}/templates/shot_*.json')):
    n = int(re.search(r'shot_(\d+)', f).group(1)); t = json.load(open(f))['template']
    texts = {x['id']: SLOTS[x['id']] for x in t['params']['texts'] if x['id'] in SLOTS}
    report[n] = (len(texts), len(t['params']['texts']))
    foot = {}
    for x in t['params']['footage']:
        fid = str(x['id']); pth = os.path.join(TPL, 'assets', x['name'])
        if fid in SWAP: foot[fid] = SWAP[fid]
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
