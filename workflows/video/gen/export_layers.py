"""Layer pack for phone editors (Alight Motion): python3 gen/export_layers.py <run dir> <scene> [width]
Renders every content layer (or group) of one scene separately with a transparent background, same frames, same camera: <run>/layer_pack/<scene>/<name>.webm (VP9 alpha) + <name>_png.zip (PNG sequence), plus a full untextured reference."""
import base64, json, os, subprocess, sys, shutil, urllib.request
import numpy as np
VID = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
RUN = os.path.abspath(sys.argv[1]); S = sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 540; H = W * 16 // 9
FPS = 30; inv = json.load(open(f'{RUN}/scene_inventory.json')); sc = json.load(open(f'{RUN}/scenes.json'))
i = sc['names'].index(S); n = round(sc['durs'][i] * FPS); times = [round(sc['starts'][i] + k / FPS, 4) for k in range(n)]
layers = inv[S]['layers']; cams = [L['i'] for L in layers if L['type'] == 'CameraLayer']
groups = json.load(open(f'{RUN}/layer_groups.json'))[S]          # {name: [layer idx]} ; name 'full' = everything (reference)
out = f'{RUN}/layer_pack/{S}'; WANT = sys.argv[4:]; os.makedirs(out, exist_ok=True)
if not WANT: shutil.rmtree(out, ignore_errors=True); os.makedirs(out)
p = subprocess.Popen(['node', f'{VID}/engine/render.mjs', '--project', f'{RUN}/fx/wv_none.json', '--footage', f'{VID}/library/assets', '--comp', 'WV', '--serve', '8801', '--preview', str(W)], stdout=subprocess.PIPE, text=True)
while 'serving on' not in (p.stdout.readline() or 'serving on'): pass
def req(b): return json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8801', json.dumps(b).encode(), {'Content-Type': 'application/json'}), timeout=3600))['frames']
try:
    for name, idx in groups.items():
        if WANT and name not in WANT: continue
        only = None if 'full' in name else idx + cams; d = f'{out}/{name}_png'; os.makedirs(d)
        ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '14', '-auto-alt-ref', '0', f'{out}/{name}.webm'], stdin=subprocess.PIPE)
        for k in range(0, n, 8):
            for j, b in enumerate(req({'only_comp': S, 'only': only, 'comp': 'WV', 'times': times[k:k + 8], 'w': W, 'h': H})):
                raw = base64.b64decode(b); ff.stdin.write(raw)
                subprocess.run(['convert', '-size', f'{W}x{H}', '-depth', '8', 'rgba:-', f'{d}/{k + j + 1:03d}.png'], input=raw, check=True)
        ff.stdin.close(); ff.wait(); shutil.make_archive(f'{out}/{name}_png', 'zip', d); shutil.rmtree(d)
        req({'only_comp': S, 'only': None, 'comp': 'WV', 'times': []}); print(name, 'done', flush=True)
finally:
    p.kill()
