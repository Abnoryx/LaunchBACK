"""Preflight: frame-by-frame check of a cheap proxy render at 30 fps, run 2-5 times BEFORE the first 540p render (user, 2026-12-09).
usage: python3 -m gen.preflight <proxy.mp4> --out <run>/preflight/pass_N [--ref <original, same timeline>] [--allow <run>/qc_allow.json]
Proxy = the planned 540p render's exact flags (same --samples, blur, fps 30) but --preview 270: every frame, a quarter of the pixels.
Checks (each vs the original, so the template's own design never fails):
  file    constant fps equal to the original's (30 without --ref), same frame count as the original
  flash   one-frame glitch: frame i differs from both neighbours, which match each other
  hitch   a duplicated frame inside motion (stutter): i == i-1 while i-2 -> i-1 and i -> i+1 both move
  pop     something appears in one frame that the original animates in (gen.qc pop_frames)
  black / freeze   not in the original
  cuts    every cut within +-1 frame of the original's; no extra or missing cut
  still   a second with < 40 % of the original's motion (warn: the shot reads frozen)
  edge    a 1-3 px band on a frame edge that differs from the picture next to it (scaling / crop seam)
Writes report.md, cuts.jpg (every cut, -3..+3 frames at full rate, ours over the original), strip_NN.jpg (every 3rd frame) and
flags.jpg (each flagged frame with 2 neighbours each side). Exit 1 on any FAIL; warnings don't fail."""
import sys, os, json, argparse, subprocess
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gen.qc import sh, events, pop_frames

AW, AH = 135, 240   # analysis size (gray)
TW, TH = 144, 256   # thumbnail size for sheets


def frames(mp4, w, h, gray):
    raw = sh_raw(['ffmpeg', '-v', 'error', '-i', mp4, '-vf', f'scale={w}:{h}' + (',format=gray' if gray else ''), '-pix_fmt', 'gray' if gray else 'rgb24', '-f', 'rawvideo', '-'])
    return np.frombuffer(raw, np.uint8).reshape((-1, h, w) if gray else (-1, h, w, 3))


def sh_raw(cmd): return subprocess.run(cmd, capture_output=True).stdout


def probe(mp4):
    pr = json.loads(sh(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate,avg_frame_rate', '-of', 'json', mp4]).stdout)['streams'][0]
    return eval(pr['r_frame_rate']), eval(pr['avg_frame_rate'])


def diffs(G):
    G = G.astype(np.float32)
    return np.abs(np.diff(G, axis=0)).mean(axis=(1, 2))   # d[i] = change from frame i to i+1


def flash_frames(G):
    G = G.astype(np.float32); out = []
    for i in range(1, len(G) - 1):
        a, b, c = np.abs(G[i] - G[i - 1]).mean(), np.abs(G[i + 1] - G[i]).mean(), np.abs(G[i + 1] - G[i - 1]).mean()
        if min(a, b) > 6 and c < 0.35 * min(a, b): out.append(i)
    return out


def hitch_frames(d):
    # d[i-1] = change into frame i. A hitch: no change into i, but motion into i-1 and out of i.
    return [i for i in range(2, len(d)) if min(d[i - 2], d[i]) > 0.3 and d[i - 1] < 0.15 * min(d[i - 2], d[i])]   # relative: small props move little


def runs(fs, gap=5):   # 5: 24 fps footage in a 30 fps timeline repeats one frame in every 5
    """group frames that sit within `gap` of each other: a steady duplicate pattern is one judder run, not 100 hitches"""
    out = []
    for f in fs:
        if out and f - out[-1][-1] <= gap: out[-1].append(f)
        else: out.append([f])
    return [r for r in out if len(r) == 1 or len(r) >= 3] + [[f] for r in out if len(r) == 2 for f in r]


def cut_frames(d):
    med = np.median(d) + 1e-6
    return [i + 1 for i in range(len(d)) if d[i] > max(25, 8 * med) and d[i] == max(d[max(0, i - 3):i + 4])]


def edge_bands(C):
    out = []
    m = C.astype(np.float32).mean(axis=0)   # mean picture over the reel: a seam shows as a steady band
    for name, band, inner in (('left', m[:, :2], m[:, 3:7]), ('right', m[:, -2:], m[:, -7:-3]), ('top', m[:2], m[3:7]), ('bottom', m[-2:], m[-7:-3])):
        if abs(band.mean() - inner.mean()) > 18: out.append(name)
    return out


def near(x, xs, k): return any(abs(x - y) <= k for y in xs)


def thumb(F, i, label, red=False):
    im = Image.fromarray(F[min(max(i, 0), len(F) - 1)]); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, TW, 14], fill=(200, 30, 30) if red else (0, 0, 0)); d.text((3, 1), label, fill='white')
    return im


def sheet(rows, path):
    if not rows: return
    W = max(len(r) for r in rows) * TW; img = Image.new('RGB', (W, len(rows) * TH), (20, 20, 20))
    for y, r in enumerate(rows):
        for x, t in enumerate(r): img.paste(t, (x * TW, y * TH))
    img.save(path, quality=88)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('mp4'); ap.add_argument('--out', required=True); ap.add_argument('--ref'); ap.add_argument('--allow')
    ap.add_argument('--changed', help='frame ranges re-rendered this pass, e.g. 94-166,300-410: strips cover only these (unchanged scenes passed an earlier eye pass); cuts and flags always cover the whole reel')
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    FAIL, WARN = [], []
    allow = [(x['from'], x['to'], x['why']) for x in json.load(open(a.allow))] if a.allow and os.path.exists(a.allow) else []
    allowed = lambda f: next((w for s, e, w in allow if s <= f <= e), None)

    def flag(kind, f, msg):
        why = allowed(f) or (None if a.ref else 'no --ref, may be template design')
        (WARN if why else FAIL).append(f'{kind}: frame {f} ({f / FPS:.2f} s) {msg}' + (f' [allowed: {why}]' if why else ''))
        if not why: flagged.append((f, kind))
    flagged = []

    r, avg = probe(a.mp4)
    FPS = probe(a.ref)[0] if a.ref else 30   # the original's own rate (EarnEdits sets can be 25 fps): every native frame is checked, none invented
    if abs(r - FPS) > 0.01 or abs(avg - FPS) > 0.05: FAIL.append(f'file: {r:.3f} fps (avg {avg:.3f}); must be constant {FPS:g} (the original\'s rate)')
    G, C = frames(a.mp4, AW, AH, True), frames(a.mp4, TW, TH, False); d = diffs(G)
    RG = RC = rd = None
    if a.ref:
        RG, RC = frames(a.ref, AW, AH, True), frames(a.ref, TW, TH, False); rd = diffs(RG)
        if len(RG) != len(G): FAIL.append(f'file: {len(G)} frames, original {len(RG)}: timing drifted')

    rflash = flash_frames(RG) if a.ref else []
    oflash = flash_frames(G)
    for f in oflash:
        if not near(f, rflash, 1): flag('flash', f, 'one-frame glitch (differs from both neighbours)')
    rhitch = hitch_frames(rd) if a.ref else []
    for run in runs([f for f in hitch_frames(d) if not near(f, rhitch, 1)]):
        if len(run) == 1: flag('hitch', run[0], 'duplicate frame inside motion (stutter)'); continue
        span = run[-1] - run[0] + 2; fps_eff = FPS * (span - len(run)) / span
        msg = f'to {run[-1]}: {len(run)} duplicate frames, moves at ~{fps_eff:.0f} fps (low-fps footage or animated on twos = judder)'
        if a.ref: flag('judder', run[0], msg + '; the original is smooth here')
        else: WARN.append(f'judder: frame {run[0]} ({run[0] / FPS:.2f} s) {msg}; template design? compare with the original')
    if a.ref:
        rp = pop_frames(a.ref, cuts=True)
        for f in pop_frames(a.mp4):
            if not near(f, rp, 3): flag('pop', f, 'something pops in; the original animates it')
        bl, fr = events(a.mp4); rbl, rfr = events(a.ref)
        for s, e in bl:
            if not any(x < e and s < y for x, y in rbl): flag('black', int(s * FPS), f'black to {e:.2f} s, not in the original')
        for s in fr:
            if not near(s, rfr, 0.5) and not near(round(s * FPS), oflash, 2): flag('freeze', int(s * FPS), 'picture freezes; the original keeps moving')
        oc, rc = cut_frames(d), cut_frames(rd)
        for c in rc:
            if not near(c, oc, 1): flag('cuts', c, 'original cuts here; ours does not (or is off by 2+ frames)')
        for c in oc:
            if not near(c, rc, 1) and not near(c, oflash, 1): flag('cuts', c, 'extra cut / jump the original does not have')
        n = int(min(len(d), len(rd)) // FPS)
        for s in range(n):
            ours, ref = d[int(s * FPS):int((s + 1) * FPS)].mean(), rd[int(s * FPS):int((s + 1) * FPS)].mean()
            if ref > 2 and ours < 0.4 * ref and not allowed(int(s * FPS)): WARN.append(f'still: second {s} has {ours / ref:.0%} of the original\'s motion')
    else:
        WARN.append('no --ref: pops, cuts, freezes and motion are not compared to the original')
    for e in edge_bands(C): WARN.append(f'edge: steady band on the {e} edge (scaling or crop seam?)')

    # sheets for the eye pass
    oc = cut_frames(d)
    rows = []
    for c in oc:
        rows.append([thumb(C, c + k, f'{c + k}{" CUT" if k == 0 else ""}', k == 0) for k in range(-3, 4)])
        if RC is not None: rows.append([thumb(RC, c + k, f'orig {c + k}') for k in range(-3, 4)])
    sheet(rows, f'{a.out}/cuts.jpg')
    keep = [tuple(map(int, x.split('-'))) for x in a.changed.split(',')] if a.changed else [(0, len(C) - 1)]
    idx = [i for i in range(0, len(C), 3) if any(x <= i <= y for x, y in keep)]
    for n, k in enumerate(range(0, len(idx), 40)):
        chunk = idx[k:k + 40]; sheet([[thumb(C, i, str(i)) for i in chunk[j:j + 10]] for j in range(0, len(chunk), 10)], f'{a.out}/strip_{n:02d}.jpg')
    sheet([[thumb(C, f + k, f'{f + k} {kind if k == 0 else ""}', k == 0) for k in range(-2, 3)] for f, kind in sorted(set(flagged))], f'{a.out}/flags.jpg')

    ok = not FAIL
    rep = [f'# Preflight {"PASS" if ok else "FAIL"}', f'{a.mp4}: {len(G)} frames, {len(oc)} cuts' + (f' (original {len(cut_frames(rd))})' if a.ref else ''), '']
    rep += [f'- FAIL {x}' for x in FAIL] + [f'- warn {x}' for x in WARN]
    rep += ['', 'Eye pass still required: cuts.jpg (every cut at full rate), strip_*.jpg (every 3rd frame' + (f', changed frames {a.changed} only' if a.changed else '') + '), flags.jpg.']
    open(f'{a.out}/report.md', 'w').write('\n'.join(rep) + '\n'); print('\n'.join(rep))
    sys.exit(0 if ok else 1)


if __name__ == '__main__':
    main()
