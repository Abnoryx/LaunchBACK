"""wrong_views Edit Lab: python3 gen/runs/wrong_views/edit_room/build_page.py <out.html> [clips.json]
Scenes come from scenes.json + scene_inventory.json (words), the Params tab from params_schema.json (every tunable value of the fx/texture passes)."""
import base64, io, json, os, subprocess, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE); VID = os.path.abspath(os.path.join(RUN, '..', '..', '..'))
out = sys.argv[1]; clips = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {}
sc = json.load(open(os.path.join(RUN, 'scenes.json'))); inv = json.load(open(os.path.join(RUN, 'scene_inventory.json')))
scenes = []
for i, (name, st, du) in enumerate(zip(sc['names'], sc['starts'], sc['durs'])):
    words = [{'k': t, 'v': t} for t in dict.fromkeys(L['text'] for L in inv.get(name, {}).get('layers', []) if L.get('text') and L['text'].strip())]
    scenes.append({'id': f's{i + 1:02d}', 'n': f'{i + 1:02d}', 'sec': round(du, 2), 'clip': clips.get(name, ''), 'words': words, 'chrome': []})
sys.path.insert(0, VID)
from gen import tex
def _thumb(f):
    im = Image.open(os.path.join(VID, 'library', 'assets', f)).convert('RGB'); im.thumbnail((140, 140)); b = io.BytesIO(); im.save(b, 'JPEG', quality=70)
    return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
SKIP = ('film_edge', 'mark', 'camera', 'tex ')
targets = {n: [{'t': 'bg', 'l': 'Background'}] + [{'t': L['i'], 'l': (f"{L['name']}" + (f" \"{L['text'][:24]}\"" if L.get('text') else ''))} for L in inv.get(n, {}).get('layers', [])
           if not L.get('adj') and L.get('type') == 'AVLayer' and not any(s in L['name'].lower() for s in SKIP) or L.get('type') == 'TextLayer'] for n in sc['names'][:5]}
TEX = {'lib': [dict(f=f, n=f.replace('tex_tl_', '').replace('tex_user_', 'mine ').replace('.jpg', '').replace('.png', ''), c=tex.stats(f)['class'], th=_thumb(f)) for f in tex.library()],
       'defs': tex.control_defs(), 'targets': targets, 'scenes': sc['names'][:5]}
room = {'title': 'wrong_views Edit Lab', 'run': 'wrong_views', 'sub': 'wrong_views', 'reel': clips.get('reel', ''), 'cuts': sc['starts'][1:], 'scenes': scenes,
        'params': json.load(open(os.path.join(RUN, 'params_schema.json'))), 'tex': TEX}
json.dump(room, open(os.path.join(RUN, 'room.json'), 'w'), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(VID, 'edit_room', 'build.py'), os.path.join(RUN, 'room.json'), out], check=True)
