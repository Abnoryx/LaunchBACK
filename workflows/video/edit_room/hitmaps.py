"""Element hit maps for the Planner's Annotate review: which element owns each pixel, for every sampled frame of each scene.
usage: python3 edit_room/hitmaps.py <rescene lib dir, e.g. /home/user/tpl/lib/brands> <out dir> [--only s01,s02] [--fps 10] [--w 135]
Writes per scene, next to the preview clips the runner uploads (jobs.q preview picks them up):
  <out>/sNN.hit.png   frames stacked top to bottom, each w x h (9:16), grey value = element number k (0 = nothing)
  <out>/sNN.hit.json  {fps, w, h, frames, layers: [{k, id 'L<k>', i, name, text?, in, out, comp, path, cover}]}  (in/out = seconds in the clip)
How: the engine's serve mode can draw chosen layers only (`setOnly`, as edit_room/resolve_pins.py uses), so each element's pixels are exact.
Precomps that fill most of the frame are containers (a scene precomp): we look inside them (depth <= 2). Other precomps stay one element (a chart, a card).
Layers that cover > 80 % of the frame (paper, textures, light leaks, backdrops) go to the bottom, so a tap finds the headline, not the overlay on top of it."""
import argparse, base64, json, os, socket, subprocess, sys, time, urllib.request
import numpy as np
from PIL import Image
VID = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKDROP, CONTAINER, ALPHA = 0.8, 0.6, 48


def free_port():
    with socket.socket() as k: k.bind(('127.0.0.1', 0)); return k.getsockname()[1]


class Engine:
    def __init__(s, lib, name, root):
        s.port = free_port(); s.root = root; foot = f'{lib}/assets,{VID}/library/assets'
        cmd = ['node', 'render.mjs', '--project', f'{lib}/{name}.json', '--footage', foot, '--comp', root, '--serve', str(s.port), '--cache', f'/tmp/ec-hit-{name}']
        if os.path.exists(f'{lib}/assets/luts.json'): cmd += ['--luts', f'{lib}/assets/luts.json']
        if os.path.exists(f'{lib}/modelopts.json'): cmd += ['--modelopts', f'{lib}/modelopts.json']
        s.log = open(f'/tmp/hitmaps_{name}.log', 'w'); s.p = subprocess.Popen(cmd, cwd=f'{VID}/engine', stdout=s.log, stderr=subprocess.STDOUT)
        for _ in range(120):
            if 'serving on' in open(s.log.name).read(): return
            if s.p.poll() is not None: break
            time.sleep(1)
        raise RuntimeError(f'engine did not start, see {s.log.name}')
    def post(s, q):
        return json.loads(urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{s.port}/render', json.dumps(q).encode(), {'Content-Type': 'application/json'}), timeout=1800).read())
    def isolate(s, path, comp, chain, cams):
        s.post({'comp': s.root, 'times': [], 'only': None})
        for c, i in path: s.post({'comp': s.root, 'times': [], 'only': [i] + cams.get(c, []), 'only_comp': c})
        s.post({'comp': s.root, 'times': [], 'only': list(chain) + cams.get(comp, []), 'only_comp': comp})
    def alphas(s, times, w, h):
        out = []
        for k in range(0, len(times), 12):
            for b in s.post({'comp': s.root, 'times': times[k:k + 12], 'w': w, 'h': h})['frames']:
                out.append(np.frombuffer(base64.b64decode(b), np.uint8).reshape(h, w, 4)[..., 3] > ALPHA)
        return np.stack(out)
    def close(s):
        try: s.post({'comp': s.root, 'times': [], 'only': None})
        except Exception: pass
        s.p.kill(); s.p.wait()


def candidates(comp):
    return sorted([l for l in comp['layers'] if l.get('enabled') is True and not l.get('adjustment_layer') and l.get('type') != 'CameraLayer'
                   and not l['name'].lower().startswith(('null', 'primary null', 'adjustment layer'))], key=lambda l: l['i'])


def chain_of(comp, l):
    by = {x['i']: x for x in comp['layers']}; out = [l['i']]; p = l.get('parent')
    while p is not None and p in by and p not in out: out.append(p); p = by[p].get('parent')
    return out


def scene_maps(eng, proj, root, t0, t1, fps, w, h, cams):
    """-> (labels uint8 [n, h, w], layers meta) for global window [t0, t1)"""
    byname = {c['name']: c for c in proj['comps']}; byid = {c['id']: c for c in proj['comps']}
    times = [round(t0 + k / fps, 4) for k in range(max(1, round((t1 - t0) * fps)))]
    found = []   # (z order key, element meta, alpha stack)

    def walk(comp, path, offset, depth, z):
        for l in candidates(comp):
            a0, a1 = l['in_point'] + 0, l['out_point'] + 0   # comp time
            if not (a0 < t1 - offset and a1 > t0 - offset): continue
            eng.isolate(path, comp['name'], chain_of(comp, l), cams); A = eng.alphas(times, w, h)
            if not A.any(): continue
            cover = float(A.mean(axis=(1, 2))[A.any(axis=(1, 2))].mean())
            if l.get('src_type') == 'CompItem' and depth < 2 and cover > CONTAINER and l['src_id'] in byid:
                walk(byid[l['src_id']], path + [(comp['name'], l['i'])], offset + (l.get('start_time') or 0), depth + 1, z + [l['i']]); continue
            on = np.where(A.any(axis=(1, 2)))[0]
            meta = {'i': l['i'], 'name': l['name'], 'comp': comp['name'], 'path': [list(p) for p in path], 'cover': round(cover, 3),
                    'in': round(on[0] / fps, 2), 'out': round((on[-1] + 1) / fps, 2)}
            if l.get('type') == 'TextLayer' and (l.get('text') or {}).get('text'): meta['text'] = l['text']['text'].strip()[:60]
            found.append((z + [l['i']], meta, A))
    walk(byname[root], [], 0.0, 0, [])
    # paint bottom-up: backdrops first, then everything else from the bottom of the stack to the top (lower AE index = on top)
    order = sorted(found, key=lambda f: (f[1]['cover'] <= BACKDROP, [-x for x in f[0]]))
    lab = np.zeros((len(times), h, w), np.uint8); layers = []
    for k, (_, meta, A) in enumerate(order[:255], 1):
        lab[A] = k; layers.append({'k': k, 'id': f'L{k}', **meta})
    return lab, layers


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('lib'); ap.add_argument('out'); ap.add_argument('--only'); ap.add_argument('--fps', type=float, default=10); ap.add_argument('--w', type=int, default=135)
    a = ap.parse_args(); lib = os.path.abspath(a.lib); name = os.path.basename(lib); w = a.w; h = w * 16 // 9
    proj = json.load(open(f'{lib}/{name}.json')); root = json.load(open(f'{lib}/shots.json'))['root']; par = json.load(open(f'{lib}/parity_shots.json'))
    cams = {c['name']: [l['i'] for l in c['layers'] if l.get('type') == 'CameraLayer'] for c in proj['comps']}
    cuts, names, fps0 = par['cuts'], par['names'], par.get('fps', 30); want = set(a.only.split(',')) if a.only else None
    os.makedirs(a.out, exist_ok=True); eng = Engine(lib, name, root)
    try:
        for i, nm in enumerate(names[:len(cuts) - 1]):
            sid = nm.split(' ')[0]
            if want and sid not in want: continue
            t = time.time(); lab, layers = scene_maps(eng, proj, root, cuts[i] / fps0, cuts[i + 1] / fps0, a.fps, w, h, cams)
            Image.fromarray(lab.reshape(-1, w), 'L').save(f'{a.out}/{sid}.hit.png', optimize=True)
            json.dump({'fps': a.fps, 'w': w, 'h': h, 'frames': len(lab), 'layers': layers}, open(f'{a.out}/{sid}.hit.json', 'w'), indent=1)
            print(f'{sid}: {len(layers)} elements, {len(lab)} frames, {time.time() - t:.0f}s', flush=True)
    finally: eng.close()


if __name__ == '__main__': main()
