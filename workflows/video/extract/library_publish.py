"""Batch rescene -> library (REQUIREMENTS 7b): scene templates + assets into library/catalog.json (text insert, so the rest of
the file stays byte-identical), review previews into /home/user/tpl/previews/<name>/, CLIP descriptions, Kaggle backup.
usage: python3 -m extract.library_publish <name> <title> [--batch batch_v2] [--round "540p batch v2"] [--no-backup]
Scores come from /home/user/tpl/lib/<name>/<batch>/batch.md (per-scene SSIM and its bar). A scene under its bar is added as `draft`
with its known gap; the rest as `approved` (the user said save). Never writes the private files into git."""
import argparse, json, os, re, shutil, subprocess, sys

VID = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); TPL = '/home/user/tpl'
ap = argparse.ArgumentParser(); ap.add_argument('name'); ap.add_argument('title')
ap.add_argument('--batch', default='batch'); ap.add_argument('--round', default='540p batch'); ap.add_argument('--no-backup', action='store_true'); ap.add_argument('--replace', action='store_true', help='drop existing <name>/ entries first (e.g. after a full-res final)')
a = ap.parse_args()
LIB = f'{TPL}/lib/{a.name}'; B = f'{LIB}/{a.batch}'
LIC_T = 'Earn Edits template: use only, private (never commit or redistribute the file)'; LIC_A = 'Earn Edits template: use only, private'
CAT = f'{VID}/library/catalog.json'

pj = json.load(open(f'{LIB}/parity_shots.json')); fps = pj.get('fps') or 30
rows = {}
for ln in open(f'{B}/batch.md'):
    m = re.match(r'\| (s\d+) [^|]*\|[^|]*\| (\d+) \| ([\d.]+) \| ([\d.]+) \|.*\| (yes|no) \|', ln)
    if m: rows[m.group(1)] = dict(frames=int(m.group(2)), ssim=float(m.group(3)), bar=float(m.group(4)), ok=m.group(5) == 'yes')
static = set(re.findall(r'- (s\d+) [^\n]*\*\*(?:STATIC\?|TOO STILL)\*\*', open(f'{LIB}/batch_report' + ('' if a.batch == 'batch' else a.batch.replace('batch', '')) + '.md').read())) \
    if os.path.exists(f'{LIB}/batch_report' + ('' if a.batch == 'batch' else a.batch.replace('batch', '')) + '.md') else set()

tmpl, assets = {}, {}
for i, nm in enumerate(pj['names']):
    sid = nm.split(' ')[0]; n = sid[1:]; f = f'{LIB}/templates/shot_{n}.json'
    if not os.path.exists(f): continue
    t = json.load(open(f)); tp = t.get('template', {})
    r = rows.get(sid, {})
    e = dict(file=f'tpl:lib/{a.name}/templates/shot_{n}.json', kind='aep_scene',
             source=f'{a.title} {nm.split(" ", 1)[1] if " " in nm else sid} f{pj["cuts"][i]}-{pj["cuts"][i + 1]}',
             window=[round(pj['cuts'][i] / fps, 5), round(pj['cuts'][i + 1] / fps, 5)],
             slots=dict(texts=len(tp.get('params', {}).get('texts', [])), footage=len(t.get('footage', [])), accent=bool(tp.get('params', {}).get('accent'))),
             status='approved' if r.get('ok') else 'draft',
             score=dict(ssim_reel=r.get('ssim'), bar=r.get('bar'), meets_bar=bool(r.get('ok')), frames=r.get('frames'), round=a.round),
             license=LIC_T)
    if not r.get('ok'):
        e['notes'] = 'Known gap: scores below its bar against the reel' + (' and the motion check flags it as too still / static' if sid in static else '') + ' (engine gap, see extract/BATCH_LEARNINGS.md).'
    tmpl[f'{a.name}/{sid}'] = e
man = json.load(open(f'{LIB}/manifest.json'))
for it in man.get('footage', []):
    assets[f'{a.name}/{it["file"]}'] = dict(file=f'tpl:lib/{a.name}/assets/{it["file"]}', source=f'{a.title} .aep footage', status='approved', license=LIC_A)

raw = open(CAT).read().split('\n')


def drop_entries(lines, prefix):
    """Delete every multi-line `  "<prefix>...": {` block (text edit, so the rest of the file stays byte-identical)."""
    out, skip = [], False
    for l in lines:
        if not skip and l.startswith(f'  "{prefix}') and l.endswith('{'): skip = True; continue
        if skip:
            if l in ('  },', '  }'): skip = False
            continue
        out.append(l)
    return '\n'.join(out).replace(',\n }', '\n }').split('\n')   # a section's last entry had a comma before its closing brace


if a.replace: raw = drop_entries(raw, f'{a.name}/')
old = json.loads('\n'.join(raw))


def insert(lines, section, entries):
    s = next(i for i, l in enumerate(lines) if l == f' "{section}": {{')
    end = next(i for i in range(s + 1, len(lines)) if lines[i] in (' },', ' }'))
    body = [l for l in json.dumps(entries, indent=1, ensure_ascii=False).split('\n')[1:-1]]
    body = [' ' + l for l in body]
    if lines[end - 1] != ' {' and not lines[end - 1].endswith('{'): lines[end - 1] += ','   # previous last entry needs a comma
    return lines[:end] + body + lines[end:]


new_t = {k: v for k, v in tmpl.items() if k not in old['templates']}; new_a = {k: v for k, v in assets.items() if k not in old['assets']}
raw = insert(raw, 'templates', new_t) if new_t else raw
raw = insert(raw, 'assets', new_a) if new_a else raw
txt = '\n'.join(raw); cat = json.loads(txt)
assert all(cat[s][k] == old[s][k] for s in ('templates', 'assets') for k in old[s]), 'existing catalog entries changed'
open(CAT, 'w').write(txt)
print(f'catalog: +{len(new_t)} scenes, +{len(new_a)} assets ({sum(1 for v in new_t.values() if v["status"] == "draft")} draft)')

# previews: the batch's scene mp4s become the library previews /gen ranks (moved, then 3-frame strip)
sys.path.insert(0, VID)
from gen import previews as PV
os.makedirs(f'{TPL}/previews/{a.name}', exist_ok=True); n = 0
for k in tmpl:
    sid = k.split('/')[1]; src = f'{B}/r1/{sid}.mp4'
    if os.path.exists(src):
        tmp = f'/tmp/{a.name}_{sid}.mp4'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', 'scale=540:-2', '-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', tmp], check=True); PV.keep(tmp, dict(id=k, preview=f'{TPL}/previews/{a.name}/{sid}')); n += 1
print('previews:', n)
subprocess.run([sys.executable, '-m', 'gen.embed'], cwd=VID)
if not a.no_backup: subprocess.run([sys.executable, '-m', 'kgl.tpl_backup', 'backup'], cwd=VID)
