"""wrong_views Edit Lab: python3 gen/runs/wrong_views/edit_room/build_page.py <out.html> [clips.json]
Scenes come from scenes.json + scene_inventory.json (words), the Params tab from params_schema.json (every tunable value of the fx/texture passes)."""
import base64, io, json, os, subprocess, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE); VID = os.path.abspath(os.path.join(RUN, '..', '..', '..'))
out = sys.argv[1]; clips = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {}
sc = json.load(open(os.path.join(RUN, 'scenes.json'))); inv = json.load(open(os.path.join(RUN, 'scene_inventory.json')))
pj = os.path.join(HERE, 'plates', 'plates.json'); PLATES = json.load(open(pj)) if os.path.exists(pj) else None
if PLATES:                                                       # S1-S5 play the packed clip (untextured frame | label map); the lab's preview canvas covers it
    uj = os.path.join(HERE, 'plates', 'urls.json'); U = json.load(open(uj)) if os.path.exists(uj) else {}
    for s_, v in PLATES['scenes'].items():
        v['url'] = U.get(v['file'], 'plates/' + v['file']); v['bgLayers'] = [L['i'] for L in inv[s_]['layers'] if L['name'] in ('paper', 'base')][:1]; clips[s_] = v['url']
scenes = []
for i, (name, st, du) in enumerate(zip(sc['names'], sc['starts'], sc['durs'])):
    words = [{'k': t, 'v': t} for t in dict.fromkeys(L['text'] for L in inv.get(name, {}).get('layers', []) if L.get('text') and L['text'].strip())]
    scenes.append({'id': f's{i + 1:02d}', 'n': f'{i + 1:02d}', 'sec': round(du, 2), 'clip': clips.get(name, ''), 'packed': bool(PLATES and name in PLATES['scenes']), 'words': words, 'chrome': []})
sys.path.insert(0, VID)
from gen import tex
def _thumb(f, px=140, q=70):
    im = Image.open(os.path.join(VID, 'library', 'assets', f)).convert('RGB'); im.thumbnail((px, px)); b = io.BytesIO(); im.save(b, 'JPEG', quality=q)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
targets = tex.targets(inv, sc['names'][:5])
TEX = {'lib': [dict(f=f, n=f.replace('tex_tl_', '').replace('tex_user_', 'mine ').replace('.jpg', '').replace('.png', ''), c=tex.stats(f)['class'], th=_thumb(f), big=_thumb(f, 1280, 74)) for f in tex.library()],
       'defs': tex.control_defs(), 'targets': targets, 'scenes': sc['names'][:5], 'plates': PLATES}
room = {'title': 'wrong_views Edit Lab', 'run': 'wrong_views', 'sub': 'wrong_views', 'reel': clips.get('reel', ''), 'cuts': sc['starts'][1:], 'scenes': scenes,
        'params': json.load(open(os.path.join(RUN, 'params_schema.json'))), 'tex': TEX}
json.dump(room, open(os.path.join(RUN, 'room.json'), 'w'), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(VID, 'edit_room', 'build.py'), os.path.join(RUN, 'room.json'), out], check=True)
