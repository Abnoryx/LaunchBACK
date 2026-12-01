"""Place a voice-over on the template's ORIGINAL pacing from word timings (no hand-made placement files).
usage: python3 -m gen.vo_plan <words.json> <script_scenes.json> <scene_starts.json> <out placement.json>
  words.json         from gen.voice (generated or aligned take): [{word, start, end}]
  script_scenes.json [{"scene": "07", "line": "One got rebuilt at 2AM,"}, ...] in spoken order ([directions] allowed, ignored)
  scene_starts.json  {"07": 12.6, ...} reel seconds where each scene starts
Rules (user, 2026-11-30): each line starts as its scene comes in (a few frames after the cut); the take is cut ONLY where it already
breathes (>= 0.12 s of silence between lines) - a line said in one breath with the next stays joined; nothing is ever stretched;
sentence gaps stay natural. Writes [[src_from, src_to, reel_at, text], ...] for gen/vo_place.py and prints any line that lands late."""
import sys, json, re
sys.path.insert(0, __import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..'))
from gen.voice import spoken

LEAD, PAD, MIN_GAP, BREATH = 0.08, 0.04, 0.22, 0.12


def main(words_p, script_p, starts_p, out_p):
    W = json.load(open(words_p)); S = json.load(open(script_p)); T = json.load(open(starts_p))
    i, chunks = 0, []
    for s in S:
        n = len(spoken(s['line']).split())
        if not n: continue
        seg = W[i:i + n]; i += n
        if len(seg) < n: sys.exit(f'take is shorter than the script at scene {s["scene"]}: re-align or re-record')
        a, b = seg[0]['start'] - PAD, seg[-1]['end'] + PAD
        if chunks and seg[0]['start'] - chunks[-1]['b_raw'] < BREATH:   # said in one breath with the previous line: keep joined
            chunks[-1].update(b=b, b_raw=seg[-1]['end'], text=chunks[-1]['text'] + ' ' + spoken(s['line']))
        else:
            chunks.append(dict(scene=s['scene'], a=a, b=b, b_raw=seg[-1]['end'], text=spoken(s['line'])))
    out, t = [], 0.0
    for c in chunks:
        want = T[c['scene']] + LEAD
        at = max(want, t + MIN_GAP if out else 0.0)
        if at - want > 0.4: print(f"  late: scene {c['scene']} line starts {at - want:.2f} s after its scene (previous line runs long)")
        out.append([round(max(0, c['a']), 3), round(c['b'], 3), round(at, 3), c['text']]); t = at + (c['b'] - c['a'])
    json.dump(out, open(out_p, 'w'), indent=1)
    print(f"{len(out)} pieces from {len(S)} lines (joined where the take had no breath); ends at {t:.2f} s")


if __name__ == '__main__':
    main(*sys.argv[1:5])
