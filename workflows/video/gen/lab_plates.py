"""Plates v2 for the Edit Lab live texture preview. usage: python3 gen/lab_plates.py <run dir> [scene ...]
For each scene, every frame (30 fps, 360x640), rendered with the engine in --serve mode (3 workers):
  left half  = the full untextured frame F (fx/wv_none.json build)
  right half = a grey LABEL map: 0 = background, 16 = untextured content, 32+16*j = textureable layer j (topmost wins)
A layer's cover is its own alpha (the real textured copy is track-matted by it, so a flame/graph-paper rectangle is textured as a rectangle too). Content = every non-adjustment layer above `paper`/`base` (+ cameras) rendered through `only`, so receipts/props are content, never background.
One packed mp4 per scene (720x640) -> <run>/edit_room/plates/<scene>.mp4, codes in plates.json. The lab plays it hidden, in sync with the video,
and composites the textures per pixel in the browser."""
import base64, json, os, queue, subprocess, sys, threading, urllib.request
import numpy as np
VID = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, VID)
from gen import tex
RUN = os.path.abspath(sys.argv[1]); only = sys.argv[2:] or ['S1', 'S2', 'S3', 'S4', 'S5']
W, H, FPS, NW, CH = 360, 640, 30, 3, 16
inv = json.load(open(f'{RUN}/scene_inventory.json')); sc = json.load(open(f'{RUN}/scenes.json')); T = tex.targets(inv, only)
out = f'{RUN}/edit_room/plates'; os.makedirs(out, exist_ok=True)
PORT0 = 8791


def start_worker(port):
    p = subprocess.Popen(['node', f'{VID}/engine/render.mjs', '--project', f'{RUN}/fx/wv_none.json', '--footage', f'{VID}/library/assets', '--comp', 'WV', '--serve', str(port), '--preview', str(W)],
                         stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    for _ in range(600):
        if 'serving on' in (p.stdout.readline() or ''): break
    return p


def req(port, body):
    r = urllib.request.Request(f'http://127.0.0.1:{port}', json.dumps(body).encode(), {'Content-Type': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=1800))['frames']


def render(port, s, layers, times):
    """frames [n,H,W,4] for the scene comp with only `layers` enabled (None = all), chunked so responses stay small"""
    fr = []
    for k in range(0, len(times), 12):
        fr += [np.frombuffer(base64.b64decode(b), np.uint8).reshape(H, W, 4) for b in req(port, {'only_comp': s, 'only': layers, 'comp': 'WV', 'times': times[k:k + 12], 'w': W, 'h': H})]
    req(port, {'only_comp': s, 'only': None, 'comp': 'WV', 'times': []})
    return np.stack(fr)


plan, jobs = {}, queue.Queue()
for s in only:
    i = sc['names'].index(s); n = round(sc['durs'][i] * FPS); times = [round(sc['starts'][i] + k / FPS, 4) for k in range(n)]
    layers = inv[s]['layers']; pi = next(L['i'] for L in layers if L['name'] in ('paper', 'base')); cams = [L['i'] for L in layers if L['type'] == 'CameraLayer']
    content = [L['i'] for L in layers if L['i'] < pi and not L.get('adj') and 'film_edge' not in L['name'].lower() and L['type'] != 'CameraLayer']
    tl = [x['t'] for x in T[s] if x['t'] != 'bg' and x['t'] != pi]          # paper/base ARE the background
    items, grp = [], []                                                     # bottom -> top: a textureable layer, or a run of other content layers (one union render)
    for li in sorted(content, reverse=True):
        if li in tl:
            if grp: items.append(('g' + str(grp[0]), grp)); grp = []
            items.append((li, [li]))
        else: grp.append(li)
    if grp: items.append(('g' + str(grp[0]), grp))
    plan[s] = {'times': times, 'tl': tl, 'items': [k for k, _ in items], 'res': {}, 'codes': {str(li): 32 + 16 * j for j, li in enumerate(tl)}}
    jobs.put((s, 'F', None))
    for k, ls in items: jobs.put((s, k, ls + cams))
lock = threading.Lock()


def work(port):
    while True:
        try: s, key, lay = jobs.get_nowait()
        except queue.Empty: return
        a = render(port, s, lay, plan[s]['times'])
        with lock: plan[s]['res'][key] = a[..., :3].copy() if key == 'F' else a[..., 3].copy(); print(s, key, a.shape[0], 'frames', flush=True)


procs = [start_worker(PORT0 + k) for k in range(NW)]
th = [threading.Thread(target=work, args=(PORT0 + k,)) for k in range(NW)]
try:
    [t.start() for t in th]; [t.join() for t in th]
finally:
    [p.terminate() for p in procs]

meta = {}
for s in only:
    r = plan[s]; Fm = r['res']['F']; n = len(r['times'])
    lab = np.zeros((n, H, W), np.uint8)
    for k in r['items']: lab[r['res'][k] > 127] = r['codes'].get(str(k), CH)    # painted bottom -> top, so the topmost layer wins
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{2 * W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '10', '-g', '15',
                           '-pix_fmt', 'yuv420p', '-movflags', '+faststart', f'{out}/{s}.mp4'], stdin=subprocess.PIPE)
    for k in range(n): ff.stdin.write(np.concatenate([Fm[k], np.repeat(lab[k][..., None], 3, 2)], axis=1).tobytes())
    ff.stdin.close(); ff.wait()
    meta[s] = {'file': f'{s}.mp4', 'n': n, 'fps': FPS, 'codes': r['codes'], 'bg': 0, 'content': CH}
    print(s, 'packed', n, flush=True)
pj = f'{out}/plates.json'; old = json.load(open(pj))['scenes'] if os.path.exists(pj) else {}
json.dump({'w': W, 'h': H, 'scenes': {**{k: v for k, v in old.items() if 'file' in v}, **meta}}, open(pj, 'w'))
