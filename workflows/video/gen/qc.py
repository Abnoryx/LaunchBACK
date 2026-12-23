"""The gate every /gen render passes before the user sees it (IMPROVEMENTS_2026-12.md §3). Each check compares against the original
template where taste is involved, so the template's own design never fails.
usage: python3 -m gen.qc <reel.mp4> --run gen/runs/<run> [--final] [--ref <original reel mp4, same timeline>] [--vo <placement.json>]
       [--words <words.json> --script <script_scenes.json>] [--caption <caption.md>] [--no-ref "<why>"]
--final (anything headed to posting) FAILS when --vo/--words/--script/--caption or a motion reference is missing, instead of skipping.
Checks: file (1080x1920 when --final, 30 fps, audio), loudness (-14 LUFS ±1.5, true peak <= -1 dBFS), VO (every script word in the take,
gaps <= 1.4 s, nothing after the last line but the end card), caption (its numbers are said, <= 5 hashtags incl. the first comment), motion (freeze/black/pop-in not in the
original), layout (text overlaps, Instagram safe zone vs the original), legibility (text vs what's behind it, >= 3:1).
Exit 1 when anything fails; warnings don't fail."""
import sys, os, re, json, glob, subprocess, argparse
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from extract import fit_graph as F
from gen.voice import spoken

SAFE = (0, 250, 1080 - 84, 1920 - 350)   # Instagram Reels UI: profile row on top, caption/buttons bottom, actions right (2026 guides: top ~250, bottom ~350+)
FAIL, WARN = [], []
ALLOW = []   # [(first frame, last frame, reason)] from <run>/qc_allow.json: moments judged design by eye, with the reason
ALLOW_LAYOUT = []   # same, for entries with "kind": "layout" (a text overlap that is template design)


def sh(cmd): return subprocess.run(cmd, capture_output=True, text=True)


def check_file(mp4, final):
    pr = json.loads(sh(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4]).stdout)
    v = next((s for s in pr['streams'] if s['codec_type'] == 'video'), None); a = any(s['codec_type'] == 'audio' for s in pr['streams'])
    if not v: FAIL.append('file: no video stream'); return 0
    w, h = int(v['width']), int(v['height']); fps = eval(v.get('r_frame_rate', '30/1'))
    if final and (w, h) != (1080, 1920): FAIL.append(f'file: final is {w}x{h}, must be 1080x1920 (stitch with 1080:1920)')
    if abs(w / h - 9 / 16) > 0.01: FAIL.append(f'file: aspect {w}x{h} is not 9:16')
    if abs(fps - 30) > 0.01: FAIL.append(f'file: {fps:.2f} fps, expected 30')
    if not a: FAIL.append('file: no audio stream')
    return float(pr['format']['duration'])


def check_loudness(mp4):
    out = sh(['ffmpeg', '-nostats', '-i', mp4, '-af', 'ebur128=peak=true', '-f', 'null', '-']).stderr
    I = re.findall(r'I:\s+(-?[\d.]+) LUFS', out); P = re.findall(r'Peak:\s+(-?[\d.]+) dBFS', out)
    if not I: WARN.append('loudness: could not measure'); return
    i, p = float(I[-1]), float(P[-1]) if P else -99
    if not -15.5 <= i <= -12.5: FAIL.append(f'loudness: {i:.1f} LUFS, target -14 (loudnorm the mix)')
    if p > -1.0: FAIL.append(f'loudness: true peak {p:.1f} dBFS, must be <= -1')


def check_vo(vo, dur, words, script):
    if words and script:
        W = json.load(open(words)); S = json.load(open(script)); n = sum(len(spoken(s['line']).split()) for s in S)
        if len(W) < n: FAIL.append(f'VO: take has {len(W)} words, script {n}: a line is missing or changed')
    if vo:
        P = sorted(json.load(open(vo)), key=lambda p: p[2])
        for (a0, a1, at, ta), (b0, b1, bt, tb) in zip(P, P[1:]):
            gap = bt - (at + a1 - a0)
            if gap > 1.4: FAIL.append(f'VO: {gap:.2f} s silence before "{tb[:30]}" (max 1.4 s)')
            if gap < -0.02: FAIL.append(f'VO: "{tb[:30]}" overlaps the line before by {-gap:.2f} s')
        end = P[-1][2] + P[-1][1] - P[-1][0]
        if dur - end > 5: WARN.append(f'VO: {dur - end:.1f} s of reel after the last line (end card only?)')


NUM = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6, 'seven': 7, 'eight': 8, 'nine': 9, 'ten': 10, 'twenty': 20, 'thirty': 30,
       'forty': 40, 'fifty': 50, 'sixty': 60, 'hundred': 100}
def nums(t):
    t = t.lower(); out = {int(x) for x in re.findall(r'\b(\d+)\b', t)}
    return out | {v for k, v in NUM.items() if re.search(rf'\b{k}\b', t)}
def check_caption(cap, script):
    if not cap: return
    c = open(cap).read()
    if '## Caption' in c:   # caption.md layout: '## Caption' ... '## First comment' ...
        body = c.split('## Caption', 1)[1]; cap_txt = body.split('## ', 1)[0]
    else: cap_txt = body = c
    tags = re.findall(r'(?<!\w)#\w+', body)
    if len(tags) > 5: FAIL.append(f'caption: {len(tags)} hashtags (Instagram allows 5 per reel, caption + first comment)')
    if not script: return
    s = ' '.join(x['line'] for x in json.load(open(script)))
    miss = nums(re.sub(r'(?<!\w)#\w+', '', cap_txt)) - nums(s)
    if miss: FAIL.append(f'caption: numbers {sorted(miss)} are in the caption but never said in the VO (caption must follow the final script)')


def events(mp4):
    out = sh(['ffmpeg', '-i', mp4, '-vf', 'blackdetect=d=0.1,freezedetect=d=0.5', '-an', '-f', 'null', '-']).stderr
    bl = [(float(a), float(b)) for a, b in re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', out)]
    fr = [float(x) for x in re.findall(r'freeze_start: ([\d.]+)', out)]
    return bl, fr
def pop_frames(mp4, w=135, h=240, cuts=False):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp4, '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(float); d = np.abs(np.diff(f, axis=0)); out = []
    for i in range(1, len(d) - 2):
        m = d[i] > 40
        if m.mean() < 0.004 or (m.mean() > 0.35 and not cuts): continue   # tiny noise / a whole-frame cut (cuts are the edit, not a pop-in)
        now = d[i][m].mean()
        if d[i - 1][m].mean() < now * 0.2 and d[i + 1][m].mean() < now * 0.2: out.append(i + 1)
    return out
def ref_from_previews(run, dur):
    """the template's own scenes (library previews, original content) stitched in the reel's order: the fair motion reference"""
    mp = os.path.join(run, 'work', 'manifest.json')
    if not os.path.exists(mp): return None   # work/ is git-ignored: no build in this container
    M = json.load(open(mp)); grp = json.load(open(os.path.join(run, 'plan.json'))).get('group', '')
    files, t = [], 0.0
    for e in M['entries']:
        if t >= dur - 0.05: break
        p = f'/home/user/tpl/previews/{grp}/s{int(e["label"]):02d}.mp4'
        if not os.path.exists(p): return None
        files.append(p); t += e['to'] - e['from']
    out = os.path.join(run, 'work', 'qc_ref.mp4'); lst = out + '.txt'
    open(lst, 'w').write(''.join(f"file '{f}'\n" for f in files))
    sh(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-vf', 'scale=540:960,fps=30', '-an', out])
    return out if os.path.exists(out) else None


def check_motion(mp4, ref):
    bl, fr = events(mp4)
    if ref:
        rbl, rfr = events(ref)
        for a, b in bl:
            if not any(x < b and a < y for x, y in rbl): FAIL.append(f'motion: black {a:.2f}-{b:.2f} s that the original does not have')
        for a in fr:
            if not any(abs(a - x) < 0.5 for x in rfr): FAIL.append(f'motion: frozen picture from {a:.2f} s (original keeps moving)')
        rp = set(pop_frames(ref, cuts=True))   # in the original, any sudden change (flash, cut, stop-motion) nearby makes ours design too
        for p in pop_frames(mp4):
            why = next((r for a_, b_, r in ALLOW if a_ <= p <= b_), None)
            if why: WARN.append(f'motion: pop at frame {p} allowed: {why}'); continue
            if not any(abs(p - q) <= 3 for q in rp): FAIL.append(f'motion: something pops in at frame {p} ({p / 30:.2f} s) - the original animates it')
    else:
        for a in fr: WARN.append(f'motion: frozen picture from {a:.2f} s (no --ref to compare)')


def root_time(P, comp, t):
    root = P['template']['root']; comps = {c['name']: c for c in P['comps']}; cur, seen = comp, set()
    while cur != root and cur not in seen:
        seen.add(cur); cid = comps[cur]['id']
        hit = next(((pc, l) for pc in P['comps'] for l in pc['layers'] if l.get('src_type') == 'CompItem' and l.get('src_id') == cid), None)
        if not hit: return None
        t += hit[1].get('start_time') or 0; cur = hit[0]['name']
    return t
def text_boxes(P):
    """[(comp/i, text, root t, screen box)] for every visible text layer, at the middle of its time on screen"""
    a, b = P['template']['window']; out = []
    for c in P['comps']:
        L = {l['i']: l for l in c['layers']}
        for l in c['layers']:
            if not l.get('text') or l.get('enabled') is False or not l['text']['text'].strip(): continue
            t = (l.get('in_point', 0) + l.get('out_point', 0)) / 2; rt = root_time(P, c['name'], t)
            if rt is None or not a <= rt < b: continue
            F._T = t; bx = F.text_box(L, l); F._T = None
            sc = F.to_screen(P, c['name'], [[bx[0], bx[1]], [bx[2], bx[3]]], t)
            if sc: out.append((f"{c['name']}/{l['i']}", l['text']['text'], rt, [sc[0][0], sc[0][1], sc[1][0], sc[1][1]]))
    return out
def check_layout(run, mp4):
    man = os.path.join(run, 'work', 'manifest.json')
    if not os.path.exists(man): WARN.append('layout: no work/manifest.json in the run, skipped'); return
    M = json.load(open(man)); grp = json.load(open(os.path.join(run, 'plan.json'))).get('group', '')
    t0 = 0.0; frames = {}
    dur = float(json.loads(sh(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', mp4]).stdout)['format']['duration'])
    for e in M['entries']:
        if t0 >= dur - 0.05: break
        P = json.load(open(e['project'])); n = int(e['label'])
        tp = f"/home/user/tpl/lib/{grp}/templates/shot_{n:02d}.json"; O = json.load(open(tp)) if os.path.exists(tp) else None
        ours = text_boxes(P); orig = {k: bx for k, _, _, bx in text_boxes(O)} if O else {}
        for k, txt, rt, bx in ours:
            ob = orig.get(k)
            out_now = bx[0] < SAFE[0] - 2 or bx[1] < SAFE[1] or bx[2] > SAFE[2] or bx[3] > SAFE[3]
            out_was = ob is None or ob[0] < SAFE[0] - 2 or ob[1] < SAFE[1] or ob[2] > SAFE[2] or ob[3] > SAFE[3]
            if out_now and not out_was: FAIL.append(f"layout s{n:02d}: '{txt[:24]}' leaves the Instagram safe zone (the original's didn't)")
        for i, (k1, t1, r1, b1) in enumerate(ours):
            for k2, t2, r2, b2 in ours[i + 1:]:
                if abs(r1 - r2) > 0.6 or t1.strip() == t2.strip(): continue   # not on screen together / glow copies
                ov = F.inter(b1, b2) / max(1e-6, min(F.area(b1), F.area(b2)))
                o1, o2 = orig.get(k1), orig.get(k2); was = F.inter(o1, o2) / max(1e-6, min(F.area(o1), F.area(o2))) if o1 and o2 else 1
                if ov > 0.15 and ov > was + 0.1:
                    msg = f"layout s{n:02d}: '{t1[:20]}' overlaps '{t2[:20]}' ({ov:.0%}, original {was:.0%})"
                    why = next((r for a_, b_, r in ALLOW_LAYOUT if a_ <= round(max(r1, r2) * 30) <= b_), None)   # a template-design overlap judged by eye (qc_allow.json, kind layout)
                    if why: WARN.append(f'{msg} allowed: {why}')
                    else: FAIL.append(msg)
        # legibility on the rendered reel: text vs the pixels behind it, at the text's moment
        for k, txt, rt, bx in ours:
            lay = next(l for c in P['comps'] if c['name'] == k.split('/')[0] for l in c['layers'] if l['i'] == float(k.split('/')[1]))
            fill = lay['text'].get('fill_color')
            if fill: frames.setdefault(round(t0 + rt - e['from'], 2), []).append((n, txt, bx, fill))
        t0 += e['to'] - e['from']
    for t, items in frames.items():
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(t), '-i', mp4, '-frames:v', '1', '-vf', 'scale=540:960', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
        if len(raw) != 540 * 960 * 3: continue
        img = np.frombuffer(raw, np.uint8).reshape(960, 540, 3).astype(float) / 255
        for n, txt, bx, fill in items:
            x0, y0, x1, y1 = [int(max(0, v / 2)) for v in bx]; x1, y1 = min(539, x1), min(959, y1)
            if x1 - x0 < 4 or y1 - y0 < 4: continue
            px = img[y0:y1, x0:x1].reshape(-1, 3); col = np.array(fill[:3])
            far = px[np.linalg.norm(px - col, axis=1) > 0.25]   # pixels that aren't the text itself
            if len(far) < 20: continue
            lum = lambda c: 0.2126 * c[..., 0] ** 2.2 + 0.7152 * c[..., 1] ** 2.2 + 0.0722 * c[..., 2] ** 2.2
            lt, lb = lum(col), np.percentile(lum(far), 90 if lum(col) < 0.5 else 10)   # worst case behind the text (W3C G18 style)
            ratio = (max(lt, lb) + 0.05) / (min(lt, lb) + 0.05)
            if ratio < 3: WARN.append(f"legibility s{n:02d}: '{txt[:24]}' contrast {ratio:.1f}:1 at {t:.2f} s (aim >= 3:1; dim or plate the background)")


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('mp4'); ap.add_argument('--run'); ap.add_argument('--final', action='store_true')
    ap.add_argument('--ref'); ap.add_argument('--vo'); ap.add_argument('--words'); ap.add_argument('--script'); ap.add_argument('--caption')
    ap.add_argument('--no-ref', help='reason there is no original to compare motion against (e.g. our own psych templates)')
    a = ap.parse_args()
    if a.final:   # posting-bound: a missing input is a failure, never a silent skip
        for k in ('vo', 'words', 'script', 'caption'):
            if not getattr(a, k): FAIL.append(f'--final needs --{k}')
    if a.run and os.path.exists(os.path.join(a.run, 'qc_allow.json')):
        for x in json.load(open(os.path.join(a.run, 'qc_allow.json'))):
            (ALLOW_LAYOUT if x.get('kind') == 'layout' else ALLOW).append((x['from'], x['to'], x['why']))
    dur = check_file(a.mp4, a.final); check_loudness(a.mp4); check_vo(a.vo, dur, a.words, a.script); check_caption(a.caption, a.script)
    ref = a.ref or (ref_from_previews(a.run, dur) if a.run else None)
    if not ref and a.final and not a.no_ref: FAIL.append('motion: no reference reel (pass --ref, build in this container, or --no-ref "<why>")')
    if not ref and a.no_ref: WARN.append(f'motion: no reference ({a.no_ref})')
    check_motion(a.mp4, ref)
    if a.run: check_layout(a.run, a.mp4)
    for w in WARN: print('  warn', w)
    for f in FAIL: print('  FAIL', f)
    print(f"gate: {'PASS' if not FAIL else 'FAIL'} ({len(FAIL)} failures, {len(WARN)} warnings)")
    sys.exit(1 if FAIL else 0)


if __name__ == '__main__':
    main()
