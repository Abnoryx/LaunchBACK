"""Resumable local CPU render: every scene of work/manifest.json in <= 2 s chunks (heavy WebGL scenes run out of memory in parallel),
N at a time; a chunk already on disk is skipped; each scene's chunks are then joined into <out>/NN.mp4.
usage (from workflows/video): python3 gen/runs/save_vs_like/render_chunks.py <out dir> [jobs=2] [labels,...]
Resume after a cut: run the same command again (detached: setsid nohup ... &).
EXTRA_ADD="--preview 1080" (env) appends options to each scene's extra, e.g. plain 1080p without 2x supersampling (user OK for s08, 21 Dec)."""
import json, os, subprocess, sys, concurrent.futures as cf
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
man = json.load(open(os.path.join(HERE, 'work', 'manifest.json'))); out = os.path.abspath(sys.argv[1]); ch = os.path.join(out, 'chunks'); os.makedirs(ch, exist_ok=True)
jobs = int(sys.argv[2]) if len(sys.argv) > 2 else 2; only = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None
STEP = 2.0   # 60 frames at 30 fps: chunk starts stay on the scene's own frame grid
def ok(p, n=None):   # n: expected frames (a failed render can leave a short but valid mp4)
    if not os.path.exists(p) or os.path.getsize(p) < 2000: return False
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=nb_frames', '-of', 'csv=p=0', p], capture_output=True, text=True)
    return r.returncode == 0 and (n is None or r.stdout.strip() == str(n))
def nf(a, b): return round((b - a) * 30)
todo = []
for e in man['entries']:
    if only and e['label'] not in only: continue
    a, b, k = e['from'], e['to'], 0
    while a < b - 1e-6:
        todo.append((e, a, min(a + STEP, b), f"{e['label']}_{k}")); a += STEP; k += 1
def run(job):
    e, a, b, lab = job; o = os.path.join(ch, lab + '.mp4')
    if ok(o, nf(a, b)): return
    foot = ','.join([os.path.join(VID, 'library/assets')] + [man['footage'][f] for f in e['footage']])
    cmd = ['node', 'engine/render.mjs', '--project', e['project'], '--footage', foot, '--comp', e['comp'], '--from', f'{a:.4f}', '--to', f'{b:.4f}', '--fps', '30', *e['extra'].split(), *os.environ.get('EXTRA_ADD', '').split(), '--out', o]
    r = subprocess.run(cmd, cwd=VID, capture_output=True, text=True)
    print(lab, 'ok' if r.returncode == 0 and ok(o, nf(a, b)) else 'FAILED ' + r.stderr[-300:], flush=True)
with cf.ThreadPoolExecutor(jobs) as ex: list(ex.map(run, todo))
for e in man['entries']:
    if only and e['label'] not in only: continue
    parts = [(os.path.join(ch, lab + '.mp4'), nf(a, b)) for x, a, b, lab in todo if x is e]
    if all(ok(p, n) for p, n in parts):
        open(os.path.join(ch, f"{e['label']}.txt"), 'w').write('\n'.join(f"file '{p}'" for p, _ in parts))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', os.path.join(ch, f"{e['label']}.txt"), '-c', 'copy', os.path.join(out, f"{e['label']}.mp4")])
        print(e['label'], 'joined', flush=True)
    else: print(e['label'], 'INCOMPLETE (run again to resume)', flush=True)
print('ALL DONE', flush=True)
