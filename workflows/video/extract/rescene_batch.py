"""Batch /rescene (Route A steps 0-6, no agent review loop): zip + posted reel -> templates + 540p render + scores + report.
usage: python3 -m extract.rescene_batch <zip> <reel.mp4> <name> [--root COMP] [--stage N] [--baseline lib/sells/parity/final.md]
Every stage skips if its output exists, except with --stage N (N > 1): then stages >= N run again even if their output exists
(stage 8 re-renders every scene, or only --only's scenes). --only/--reuse need --local. Report: /home/user/tpl/lib/<name>/batch_report.md
Stages: 1 unzip, 2 dump, 3 coverage, 4 route-B cuts, 5 harvest, 6 shots, 7 templates, 8 render 540p (Kaggle), 9 score+report.
--proxy --local --stage 8: a preflight pass (270 px proxy + gen.preflight vs the reel), run 2-5 times before the first 540p."""
import argparse, glob, json, os, re, subprocess, sys, shutil
import numpy as np

VID = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TPL = '/home/user/tpl'
ap = argparse.ArgumentParser()
ap.add_argument('zip'); ap.add_argument('reel'); ap.add_argument('name')
ap.add_argument('--root'); ap.add_argument('--stage', type=int, default=1, help='start at this stage'); ap.add_argument('--baseline')
ap.add_argument('--local', action='store_true', help='render stage 8 on this CPU (3 scenes in parallel) instead of Kaggle')
ap.add_argument('--full', action='store_true', help='with --local: full resolution (1080x1920, no --preview), for the final render')
ap.add_argument('--only', help='render only these scenes (e.g. s03,s04); the rest come from --reuse')
ap.add_argument('--reuse', help='folder of earlier scene mp4s (e.g. <lib>/batch/r1) to copy for scenes not in --only')
ap.add_argument('--proxy', action='store_true', help='with --local: preflight pass. Render 270 px wide (same samples/fps as the 540p) into batch/proxy, run gen.preflight against the reel, stop (user 2026-12-09: 2-5 clean passes before the first 540p)')
ap.add_argument('--until', type=int, default=99, help='stop after this stage (e.g. 7 = templates only, no render)')
ap.add_argument('--tag', default='', help='suffix for the batch output folder/report, so a local run and a Kaggle run can coexist (e.g. _local)')
a = ap.parse_args()
N = a.name; LIB = f'{TPL}/lib/{N}'; SRC = f'{TPL}/src/{N}'; BATCH = f'{LIB}/batch{a.tag}'
os.makedirs(LIB, exist_ok=True)


def sh(*cmd, **kw):
    print('$', ' '.join(map(str, cmd)), flush=True)
    ok = kw.pop('ok', (0,))
    r = subprocess.run(list(map(str, cmd)), cwd=kw.pop('cwd', VID), **kw)
    if r.returncode not in ok: sys.exit(f'FAILED: {" ".join(map(str, cmd))}')


def stage(i, msg, out=None):
    if i < a.stage or i > a.until: return False
    if out and os.path.exists(out) and a.stage <= 1: print(f'[{i}] {msg}: have {out}'); return False   # --stage N forces N..
    print(f'[{i}] {msg}', flush=True); return True


# 1 unzip
if stage(1, 'unzip', SRC):
    os.makedirs(SRC)
    if subprocess.run(['unzip', '-q', '-o', a.zip, '-d', SRC]).returncode not in (0, 1):   # 1 = filename-encoding warnings only
        # damaged members (Drive uploads): keep every file that reads clean, list the rest for the user, never substitute
        import zipfile
        bad = []
        with zipfile.ZipFile(a.zip) as z:
            for m in z.infolist():
                out = os.path.join(SRC, m.filename)
                try:
                    if m.is_dir(): os.makedirs(out, exist_ok=True); continue
                    os.makedirs(os.path.dirname(out), exist_ok=True)
                    with z.open(m) as f, open(out, 'wb') as o: shutil.copyfileobj(f, o)
                except Exception:
                    bad.append(m.filename)
                    if os.path.exists(out): os.remove(out)
        open(f'{LIB}/damaged.txt', 'w').write('\n'.join(bad) + '\n')
        print(f'WARNING: {len(bad)} damaged file(s) in the zip, skipped (see {LIB}/damaged.txt):', *bad, sep='\n  ', flush=True)
aeps = [p for p in glob.glob(f'{SRC}/**/*.aep', recursive=True)]
if not aeps: sys.exit('no .aep in zip')
aep = max(aeps, key=os.path.getsize)
proj_dir = os.path.dirname(aep)
DUMP = f'{LIB}/{N}.json'
# 2 dump
if stage(2, 'dump', DUMP): sh(sys.executable, '-m', 'extract.aep_dump', aep, DUMP)
d = json.load(open(DUMP))
def pick_root(d):
    """The comp that BUILDS the picture: long enough to cover the reel, most visual layers (text, shapes, cameras, 3D,
    nested comps). Sound-design wrappers that only hold one rendered video plus sfx lose (Hormozi lesson)."""
    dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', a.reel],
                               capture_output=True, text=True).stdout.strip() or 0)

    def score(c):
        ls = [l for l in c.get('layers', []) if l.get('enabled', True)]
        return (sum(1 for l in ls if l.get('type') in ('TextLayer', 'ShapeLayer', 'CameraLayer', 'ThreeDModelLayer') or l.get('src_type') == 'CompItem'),
                len(ls))
    cands = [c for c in d['comps'] if c['dur'] >= 0.8 * dur] or d['comps']
    best = max(cands, key=score)
    if score(best)[0] < 3: print(f'WARNING: best root {best["name"]!r} has almost no visual layers - this may be a sound-only project', flush=True)
    return best['name']


root = a.root or pick_root(d)
print('root comp:', root)
# 3 coverage
COV = f'{LIB}/coverage.json'
if stage(3, 'coverage', COV): sh(sys.executable, '-m', 'extract.aep_coverage', DUMP, COV)
# 4 cuts from the reel (route B)
if stage(4, 'route B cuts', f'{VID}/extract/runs/{N}/measure.json'): sh(sys.executable, '-m', 'extract.run', a.reel, N, '--no-text')
# 5 harvest
if stage(5, 'harvest', f'{LIB}/assets'): sh(sys.executable, '-m', 'extract.aep_harvest', DUMP, proj_dir, N)   # assets/ (not manifest.json): the Kaggle backup keeps the manifest but not the assets
# 6 shots
SHOTS = f'{LIB}/shots.json'
if stage(6, 'shots', SHOTS):
    # a root that is one precomp spanning the whole reel has 1 shot: descend into it until the real cuts show (max 5 levels)
    for _ in range(5):
        sh(sys.executable, '-m', 'extract.aep_shots', DUMP, root, N, SHOTS)
        j = json.load(open(SHOTS)); one = j['shots'][0] if len(j['shots']) == 1 else None
        names_ = {c['name'] for c in d['comps']}
        if not one or one.get('source') not in names_ or one['source'] == root: break
        print(f'root {root!r} is a single precomp -> descending into {one["source"]!r}', flush=True); root = one['source']
# 7 templates
if stage(7, 'templates', f'{LIB}/templates'): sh(sys.executable, '-m', 'extract.aep_template', 'make', DUMP, SHOTS, f'{LIB}/templates')
sj = json.load(open(SHOTS)); root = sj.get('root', root)
PAR = f'{LIB}/parity_shots.json'
# rebuilt whenever shots.json is newer (a --root re-run of stage 6 left the old root's cuts here: brands 2026-12-11)
if 'shots' in sj and (not os.path.exists(PAR) or os.path.getmtime(PAR) < os.path.getmtime(SHOTS)):   # scenes = project shot boundaries (frames at project fps)
    sh_ = sj['shots']
    cuts = [s['start'] for s in sh_] + [sh_[-1]['end']]
    names = [f's{i+1:02d} {s.get("source", "")}' for i, s in enumerate(sh_)]
    paper = []   # paper = bright scene: mean luma of the reel's middle frame > 0.5 (pass bar 0.80 instead of 0.70)
    for i, nm in enumerate(names):
        mid = (cuts[i] + cuts[i + 1]) // 2
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.reel, '-vf', f'select=eq(n\\,{mid}),scale=32:56,format=gray', '-frames:v', '1',
                            '-f', 'rawvideo', '-'], capture_output=True)
        if len(r.stdout) and np.frombuffer(r.stdout, np.uint8).mean() > 127: paper.append(nm)
    json.dump(dict(cuts=cuts, names=names, fps=sj.get('fps', 30), paper=paper), open(PAR, 'w'))
# 8 render 540p
OUT = f'{BATCH}/proxy' if a.proxy else f'{BATCH}/r1'; STITCH = f'{OUT}/{N}_270p.mp4' if a.proxy else f'{OUT}/{N}_540p.mp4'
PREVIEW = '270' if a.proxy else '540'
FOOT = f'{LIB}/assets'
def render_local():
    """CPU render, 3 scenes at a time (4 cores), then stitch. ~2 s/frame at 540p per process."""
    from concurrent.futures import ThreadPoolExecutor
    pj = json.load(open(PAR)); cuts_, names_ = pj['cuts'], pj['names']; fps_ = pj.get('fps', 30)
    foot = f'{FOOT},{VID}/library/assets'; luts = f'{FOOT}/luts.json'

    want = set(a.only.split(',')) if a.only else None

    def one(i):
        lab = names_[i].split(' ')[0]; o = f'{OUT}/{lab}.mp4'
        if want and lab not in want:   # unchanged scene: reuse the earlier render instead of drawing it again
            src = f'{a.reuse}/{lab}.mp4' if a.reuse else o
            if os.path.exists(src):
                if os.path.abspath(src) != os.path.abspath(o): shutil.copy(src, o)
                return lab, True
            return lab, False
        if os.path.exists(o) and not want and a.stage <= 1: return lab, True   # cached; --stage 8 or --only re-renders
        cmd = ['node', 'render.mjs', '--project', DUMP, '--footage', foot, '--comp', root, '--from', f'{cuts_[i] / fps_:.4f}',
               '--to', f'{cuts_[i + 1] / fps_:.4f}', '--fps', str(fps_), '--samples', '1', *([] if a.full else ['--preview', PREVIEW]), '--cache', f'/tmp/ec-{N}-{i % 3}', '--out', o]
        if os.path.exists(luts): cmd += ['--luts', luts]
        if os.path.exists(f'{LIB}/modelopts.json'): cmd += ['--modelopts', f'{LIB}/modelopts.json']   # per-project 3D model size/light (e.g. noupfront iPhone scale 0.1)
        r = subprocess.run(cmd, cwd=f'{VID}/engine', capture_output=True, text=True)
        ok = r.returncode == 0 and os.path.exists(o)
        print(lab, 'ok' if ok else 'FAILED ' + r.stderr[-300:], flush=True); return lab, ok
    for k in range(3): shutil.rmtree(f'/tmp/ec-{N}-{k}', ignore_errors=True)   # all three workers' frame caches
    with ThreadPoolExecutor(3) as ex: res = list(ex.map(one, range(len(names_))))
    good = [l for l, ok in res if ok]
    open(f'{OUT}/list.txt', 'w').write('\n'.join(f"file '{OUT}/{l}.mp4'" for l in good))
    sh('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{OUT}/list.txt', '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', STITCH)
    if len(good) < len(names_): print('WARNING: scenes failed:', [l for l, ok in res if not ok], flush=True)


if stage(8, 'render 540p', STITCH) and a.local:
    os.makedirs(OUT, exist_ok=True); render_local()
elif stage(8, 'render 540p', STITCH):
    if a.proxy: sys.exit('--proxy needs --local')
    if a.only or a.full: sys.exit('--only/--reuse/--full need --local (the Kaggle path renders every scene at 540p)')
    os.makedirs(OUT, exist_ok=True)
    extra = '--samples 1 --preview 540' + (f' --luts footage/luts.json' if os.path.exists(f'{FOOT}/luts.json') else '')
    sh(sys.executable, '-m', 'kgl.render', DUMP, STITCH, root, '--shots', PAR, '--footage', FOOT, '--extra', extra)
if a.proxy:   # preflight pass: check the proxy frame by frame against the reel, then stop (no 540p, no score)
    k = 1
    while os.path.exists(f'{BATCH}/preflight/pass_{k}'): k += 1
    pj = json.load(open(PAR)); ch = []   # --only: strips cover just the re-rendered scenes (cuts + flags stay whole-reel)
    if a.only: ch = ['--changed', ','.join(f"{pj['cuts'][i]}-{pj['cuts'][i + 1] - 1}" for i, nm in enumerate(pj['names']) if nm.split(' ')[0] in a.only.split(','))]
    r = subprocess.run([sys.executable, '-m', 'gen.preflight', STITCH, '--ref', a.reel, '--out', f'{BATCH}/preflight/pass_{k}', *ch], cwd=VID)
    sys.exit(r.returncode)
# 9 score + report
if a.stage <= 9 <= a.until:
    FR =f'{BATCH}/frames'; shutil.rmtree(FR, ignore_errors=True); os.makedirs(FR)
    sh('ffmpeg', '-v', 'error', '-i', STITCH, '-vf', 'scale=360:640', '-start_number', '0', f'{FR}/f%05d.png')
    sh(sys.executable, '-I', f'{VID}/engine/parity.py', FR, a.reel, str(json.load(open(PAR)).get('fps', 30)), f'{BATCH}', 'batch', PAR)
    # motion check: per scene, share of frame pairs that change at all
    from PIL import Image
    pj = json.load(open(PAR)); cuts, names = pj['cuts'], pj['names']
    rows, flags, ratio = [], [], []
    for i, nm in enumerate(names):
        fs = [f'{FR}/f{n:05d}.png' for n in range(cuts[i], min(cuts[i + 1], len(glob.glob(f'{FR}/f*.png'))))]
        if len(fs) < 4: continue
        a_ = [np.asarray(Image.open(f).convert('L').resize((90, 160)), dtype=np.int16) for f in fs[::2]]
        moving = float(np.mean([np.abs(a_[k + 1] - a_[k]).mean() > 0.4 for k in range(len(a_) - 1)]))
        rows.append((nm, moving))
        if moving < 0.3: flags.append(nm)
        rr = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.reel, '-vf', f'select=between(n\\,{cuts[i]}\\,{cuts[i + 1] - 1}),scale=90:160,format=gray',
                             '-vsync', '0', '-f', 'rawvideo', '-'], capture_output=True).stdout
        rf = np.frombuffer(rr, np.uint8).reshape(-1, 160, 90).astype(np.int16)
        if len(rf) > 3:
            full = [np.asarray(Image.open(f).convert('L').resize((90, 160)), dtype=np.int16) for f in fs]
            dr = np.abs(np.diff(rf[:len(full)], axis=0)).mean(); de = np.abs(np.diff(np.array(full)[:len(rf)], axis=0)).mean()
            ratio.append((nm, de / dr if dr > 0.05 else 1.0))
    md = open(f'{BATCH}/batch.md').read()
    base = {}
    if a.baseline and os.path.exists(f'{TPL}/{a.baseline}'):
        for ln in open(f'{TPL}/{a.baseline}'):
            m = re.match(r'\| (s\d+)[^|]*\|[^|]*\|[^|]*\| ([\d.]+) \|', ln)
            if m: base[m.group(1)] = float(m.group(2))
    out = [f'# Batch rescene report: {N}', '', f'root comp `{root}`, scenes {len(names)}, 540p, 1 sample', '', md, '', '## Motion check (share of frame pairs that change)', '']
    out += [f'- {nm}: {mv:.2f}' + ('  **STATIC?**' if nm in flags else '') for nm, mv in rows]
    out += ['', '## Motion match vs the reel (render change / reel change per frame; 1.0 = same amount of motion)', '']
    out += [f'- {nm}: {r_:.2f}' + ('  **TOO STILL**' if r_ < 0.5 else '  **TOO BUSY**' if r_ > 2 else '') for nm, r_ in ratio]
    if base:
        out += ['', '## Compared with the approved manual rescene', '', '| scene | batch | manual |', '|---|---|---|']
        for ln in md.splitlines():
            m = re.match(r'\| (s\d+)[^|]*\|[^|]*\|[^|]*\| ([\d.]+) \|', ln)
            if m and m.group(1) in base: out.append(f'| {m.group(1)} | {m.group(2)} | {base[m.group(1)]:.3f} |')
    open(f'{LIB}/batch_report{a.tag}.md', 'w').write('\n'.join(out) + '\n')
    print('\n'.join(out[-60:])); print('report ->', f'{LIB}/batch_report{a.tag}.md')
