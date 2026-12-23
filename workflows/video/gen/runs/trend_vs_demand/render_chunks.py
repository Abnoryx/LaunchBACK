"""Heavy scenes on this machine: one browser at a time, short frame chunks, resumable (s03 needs 5+ GB and the GL context can die).
usage (from workflows/video): python3 gen/runs/trend_vs_demand/render_chunks.py <label> <out dir> [chunk=8] [first] [last]   -> <out dir>/<label>.mp4 when every chunk is there"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
lab, out = sys.argv[1], os.path.abspath(sys.argv[2]); size = int(sys.argv[3]) if len(sys.argv) > 3 else 8
man = json.load(open(os.path.join(HERE, 'work', 'manifest.json'))); e = next(x for x in man['entries'] if x['label'] == lab)
F0, F1 = round(e['from'] * 30), round(e['to'] * 30); d = os.path.join(out, 'chunks_' + lab); os.makedirs(d, exist_ok=True)
lo, hi = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (F0, F1)
def frames(p):
    r = subprocess.run(['ffprobe', '-v', 'error', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', p], capture_output=True, text=True); return int(r.stdout.strip() or 0) if r.returncode == 0 else 0
chunks = [(a, min(a + size, F1)) for a in range(F0, F1, size)]; name = lambda a: f'{d}/{a:04d}.mp4'
for a, b in chunks:
    if a < lo or a >= hi: continue
    for _ in range(3):
        if os.path.exists(name(a)) and frames(name(a)) == b - a: break
        cmd = ['node', 'engine/render.mjs', '--project', e['project'], '--footage', ','.join(man['footage'][k] for k in e['footage']), '--comp', e['comp'], '--from', f'{a / 30:.5f}', '--to', f'{b / 30:.5f}', '--fps', '30', *e['extra'].split(), '--out', name(a)]
        r = subprocess.run(cmd, cwd=VID, capture_output=True, text=True); print(a, b, frames(name(a)), r.returncode, flush=True)
if all(os.path.exists(name(a)) and frames(name(a)) == b - a for a, b in chunks):
    open(f'{d}/list.txt', 'w').write('\n'.join(f"file '{name(a)}'" for a, _ in chunks))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{d}/list.txt', '-c', 'copy', f'{out}/{lab}.mp4'], check=True); print('JOINED', frames(f'{out}/{lab}.mp4'), 'of', F1 - F0)
