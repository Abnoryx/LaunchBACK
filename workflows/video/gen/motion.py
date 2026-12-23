"""Motion lint: does this scene move like the human-keyed templates, or like code? (user 2026-12-23: "the movement looks very ai")
usage: python3 -m gen.motion <scene.json> [--comp S2] [--video draft.mp4 --ref original.mp4]
       python3 -m gen.motion --profile <bought template json>      print the numbers the limits below come from
Limits were measured on the Brands Are Beliefs file (413 animated properties, 19 scenes). Exit 1 on a FAIL. Props drawn as clips (letters,
puppets) are invisible to the json check, so always pass --video too."""
import sys, json, argparse, statistics as st, subprocess
LIM = dict(at_once=4, peak=9, back_forth=.12)      # filled from --profile; an object counts once, the camera with its nulls is one object
DRIFT = .012   # share of its own range per frame: slower than this is a settle or a drift, which is wanted, so it does not count as a move
QUICK = 12      # frames: a reversal inside this window reads as a bounce or a wobble; a return after a longer rest is just the next move


def props(node, out, name):
    for p in node:
        if len(p.get('k') or []) > 1 and p['m'] != 'ADBE Marker': out.append((name, p['m'], p['k']))
        if 'c' in p: props(p['c'], out, name)


def vec(v): return [x for x in (v if isinstance(v, list) else [v]) if isinstance(x, (int, float))]


def flips(p, q, r):
    """the second stroke really heads back (an arc also turns on one axis, but keeps going)"""
    u, v = [y - x for x, y in zip(p, q)], [y - x for x, y in zip(q, r)]; return sum(x * y for x, y in zip(u, v)) < -.5 * (sum(x * x for x in u) * sum(x * x for x in v)) ** .5


def speed(a, b, rng, fps):
    return max((abs(y - x) / r for x, y, r in zip(vec(a['v']), vec(b['v']), rng) if r > 1e-3), default=0) / max(1, (b['t'] - a['t']) * fps)


def ranges(ks):
    V = [vec(k['v']) for k in ks]; return [max(x) - min(x) for x in zip(*V)]


def turns(ks, fps):
    """quick direction changes: both strokes over 3 % of the property's range, less than QUICK frames apart. Worst axis."""
    V = [vec(k['v']) for k in ks]; best = 0
    if not V[0] or len({len(v) for v in V}) > 1: return 0
    for ax in zip(*V):
        rng = max(ax) - min(ax)
        if rng < 1e-3: continue
        ends, d, i0 = [], 0, 0                    # strokes: (first frame, last frame, direction)
        for i in range(1, len(ax)):
            s = (ax[i] > ax[i - 1]) - (ax[i] < ax[i - 1])
            if not s: continue
            if s == d: ends[-1][1] = i
            else: ends.append([i - 1, i, s]); d = s
        ends = [e for e in ends if abs(ax[e[1]] - ax[e[0]]) > .03 * rng and abs(ax[e[1]] - ax[e[0]]) / rng / max(1, (ks[e[1]]['t'] - ks[e[0]]['t']) * fps) > DRIFT]
        best = max(best, sum(b[2] != a[2] and flips(V[a[0]], V[a[1]], V[b[1]]) and (ks[b[0]]['t'] - ks[a[1]]['t']) * fps < QUICK and (ks[b[1]]['t'] - ks[a[1]]['t']) * fps < 2 * QUICK for a, b in zip(ends, ends[1:])))
    return best


def scan(comp, fps=30):
    by = {L['i']: L for L in comp['layers']}; rig = set()
    for L in comp['layers']:
        if L['type'] == 'CameraLayer':
            while L: rig.add(L['i']); L = by.get(L.get('parent'))
    N = max(1, round(comp['dur'] * fps)); live = [set() for _ in range(N)]; back, wob, n = [], [], 0
    for L in comp['layers']:
        if not L.get('enabled', True): continue
        out = []; props(L['props'], out, L['name']); n += len(out); who = 'camera' if L['i'] in rig else L['i']
        for name, m, ks in out:
            rng = ranges(ks)
            for a, b in zip(ks, ks[1:]):
                if a['v'] != b['v'] and speed(a, b, rng, fps) > DRIFT:
                    for f in range(max(0, int(max(a['t'], L['in_point']) * fps)), min(N, max(int(a['t'] * fps) + 1, int(min(b['t'], L['out_point']) * fps)))): live[f].add(who)
            t = turns(ks, fps); t and back.append(f'{name} {m}'); t >= 4 and wob.append(f'{name} {m} ({t} direction changes)')
    c = [len(x) for x in live]; return dict(n=n, at_once=st.median(c), peak=max(c), at=c.index(max(c)), back_forth=len(back) / max(1, n), wobble=wob, back=back)


def energy(mp4):
    """mean picture change per frame at 135x240, after a light blur"""
    import numpy as np
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp4, '-vf', 'scale=135:240,gblur=1,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    return np.abs(np.diff(np.frombuffer(raw, np.uint8).reshape(-1, 240, 135).astype(np.float32), axis=0)).mean((1, 2))


def contrast(e):
    """loud / quiet: 90th over 25th percentile of the motion energy. Human work swings; code hums at one level."""
    import numpy as np
    return float(np.percentile(e, 90) / max(.05, np.percentile(e, 25)))


def quietest(e):
    """quietest 5 frames over the median: near 0 = everything hit a wall at once (user 2026-12-23: "weird stops")"""
    import numpy as np
    return float(np.convolve(e, np.ones(5) / 5, 'valid').min() / np.median(e))


def longest_still(e, thr=.12):
    n = best = 0
    for x in e: n = n + 1 if x < thr else 0; best = max(best, n)
    return best


def main():
    a = argparse.ArgumentParser(); a.add_argument('scene'); a.add_argument('--comp'); a.add_argument('--video'); a.add_argument('--ref'); a.add_argument('--profile', action='store_true'); a = a.parse_args()
    d = json.load(open(a.scene)); fails = []
    if a.profile:
        R = [(c['name'], scan(c)) for c in d['comps']]
        for n, r in R:
            if r['n'] >= 5: print(f"{n:22} props {r['n']:3}  at once {r['at_once']:4}  peak {r['peak']:3}  back-and-forth {r['back_forth']:.0%}  wobbles {len(r['wobble'])}")
        return
    C = [c for c in d['comps'] if c['name'] == a.comp] if a.comp else [max(d['comps'], key=lambda c: len(c['layers']))]; r = scan(C[-1])
    def row(name, val, ok, lim, why=''): print(f"{'ok  ' if ok else 'FAIL'} {name:34} {val:>8}   limit {lim} {why}"); ok or fails.append(name)
    row('things moving at once (median)', r['at_once'], r['at_once'] <= LIM['at_once'], LIM['at_once']); row('things moving at once (peak)', r['peak'], r['peak'] <= LIM['peak'], LIM['peak'], f"(frame {r['at']})")
    row('moves that go back and forth', f"{r['back_forth']:.0%}", r['back_forth'] <= LIM['back_forth'], f"{LIM['back_forth']:.0%}", ', '.join(r['back'][:5])); row('endless wobbles', len(r['wobble']), not r['wobble'], 0, ', '.join(r['wobble'][:6]))
    if a.video:
        e = energy(a.video); c = contrast(e); lim = .6 * contrast(energy(a.ref)) if a.ref else 3.0; row('loud / quiet contrast', f'{c:.1f}', c >= lim, f'>= {lim:.1f}'); q = quietest(e); ql = .6 * quietest(energy(a.ref)) if a.ref else .14; row('quietest moment / normal', f'{q:.2f}', q >= ql, f'>= {ql:.2f}', '(settles, no dead stop)'); s = longest_still(e); row('longest frozen stretch (frames)', s, s <= 12, 12)
    print('FAIL: ' + ', '.join(fails) if fails else 'PASS'); sys.exit(bool(fails))


if __name__ == '__main__': main()
