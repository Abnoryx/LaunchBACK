"""Plates for the Edit Lab live texture preview. usage: python3 gen/lab_plates.py <run dir> [scene ...]
For each scene and two frames (settled, last) renders, with the engine in --serve mode, tiles at 360x640 RGBA:
  tile 0 = background (layers from `paper`/`base` down), tile 1 = the full untextured frame with alpha = where it differs from the bare background, then one alpha matte per textureable layer (tex.targets).
One atlas PNG per scene+frame -> <run>/edit_room/plates/<scene>_<frame>.png, index in plates.json. The lab composites textures over these in the browser, live."""
import base64, json, os, subprocess, sys, time, urllib.request
import numpy as np
from PIL import Image
VID = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, VID)
from gen import tex
RUN = os.path.abspath(sys.argv[1]); only = sys.argv[2:] or ['S1', 'S2', 'S3', 'S4', 'S5']
W, H, COLS = 360, 640, 5
inv = json.load(open(f'{RUN}/scene_inventory.json')); T = tex.targets(inv, only)
TIMES = {'S1': (1.9, 3.2), 'S2': (3.95, 4.667), 'S3': (5.7, 6.667), 'S4': (7.5, 8.3), 'S5': (10.0, 11.5)}
out = f'{RUN}/edit_room/plates'; os.makedirs(out, exist_ok=True)
port = 8791
srv = subprocess.Popen(['node', f'{VID}/engine/render.mjs', '--project', f'{RUN}/fx/wv_none.json', '--footage', f'{VID}/library/assets', '--comp', 'WV', '--serve', str(port), '--preview', str(W)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
for _ in range(600):
    if 'serving on' in (srv.stdout.readline() or ''): break
def req(body):
    r = urllib.request.Request(f'http://127.0.0.1:{port}', json.dumps(body).encode(), {'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=600))['frames']
def tile(b64): return np.frombuffer(base64.b64decode(b64), np.uint8).reshape(H, W, 4)
meta = {}
for s in only:
    layers = inv[s]['layers']; pi = next(L['i'] for L in layers if L['name'] in ('paper', 'base')); cams = [L['i'] for L in layers if L['type'] == 'CameraLayer']
    sets = {'bg': [L['i'] for L in layers if L['i'] >= pi] + cams, 'content': [L['i'] for L in layers if L['i'] < pi]}
    tl = [x['t'] for x in T[s] if x['t'] != 'bg']
    for name, t in zip(('settled', 'last'), TIMES[s]):
        tiles = []
        B = tile(req({'only_comp': s, 'only': sets['bg'], 'comp': 'WV', 'times': [t], 'w': W, 'h': H})[0]); tiles.append(B)
        F = tile(req({'only_comp': s, 'only': None, 'comp': 'WV', 'times': [t], 'w': W, 'h': H})[0]).copy()      # the full untextured frame
        d = np.abs(F[..., :3].astype(int) - B[..., :3].astype(int)).max(axis=2)                               # content = wherever the full frame differs from the bare background
        F[..., 3] = np.clip(d * 6, 0, 255).astype(np.uint8); tiles.append(F)
        for li in tl:
            tiles.append(tile(req({'only_comp': s, 'only': [li] + cams, 'comp': 'WV', 'times': [t], 'w': W, 'h': H})[0]))
        rows = (len(tiles) + COLS - 1) // COLS; A = np.zeros((rows * H, COLS * W, 4), np.uint8)
        for k, x in enumerate(tiles): A[(k // COLS) * H:(k // COLS + 1) * H, (k % COLS) * W:(k % COLS + 1) * W] = x
        Image.fromarray(A, 'RGBA').save(f'{out}/{s}_{name}.png', optimize=True)
        req({'only_comp': s, 'only': None, 'comp': 'WV', 'times': []})
        meta.setdefault(s, {})[name] = {'t': t, 'file': f'{s}_{name}.png', 'cols': COLS, 'tiles': ['bg', 'content'] + tl}
        print(s, name, len(tiles), 'tiles', flush=True)
req({'only_comp': 'S1', 'only': None, 'comp': 'WV', 'times': []})
srv.terminate()
json.dump({'w': W, 'h': H, 'scenes': meta}, open(f'{out}/plates.json', 'w'))
