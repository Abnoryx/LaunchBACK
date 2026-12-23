"""trend_vs_demand: room.json from scene_starts.json + clips.json, then the SHARED edit_room/build.py.
usage (from workflows/video): python3 gen/runs/trend_vs_demand/edit_room/build_page.py <out.html> [round-label]"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE); VID = os.path.abspath(os.path.join(RUN, '..', '..', '..'))
END = 802 / 30
starts = json.load(open(os.path.join(RUN, 'scene_starts.json')))
P = os.path.join(HERE, 'clips.json'); clips = json.load(open(P)) if os.path.exists(P) else {}
SHOW = {'01': ['YOUR VIRAL POST', "ISN'T REAL DEMAND", 'VIRAL', 'CROWD'], '02': ['VIEWS', 'LIKES', 'SHARES'], '03': ['FOR ONE POST'],
        '04': ['THE WAVE PASSES'], '05': ['SAME QUESTION', 'HOW DO I START?', 'ASKED AGAIN'], '06': ['ASKED?', "THAT'S DEMAND"], '07': ['SAVE THIS']}
ns = sorted(starts); t = [starts[n] for n in ns] + [END]
data = [{'id': 's' + n, 'n': n, 'sec': round(t[i + 1] - t[i], 3), 'clip': clips.get(n, ''), 'words': [{'k': w, 'v': w} for w in SHOW[n]], 'chrome': []}
        for i, n in enumerate(ns)]
room = {'title': 'Your viral post isn\'t real demand (MOFU)', 'run': 'trend_vs_demand', 'sub': 'trend_vs_demand · ' + (sys.argv[2] if len(sys.argv) > 2 else 'round 1'),
        'scenes': data, 'reel': clips.get('reel', ''), 'cuts': [round(x, 3) for x in t[1:-1]]}
tmp = os.path.join(HERE, 'room.json'); json.dump(room, open(tmp, 'w'), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(VID, 'edit_room', 'build.py'), tmp, sys.argv[1]], check=True)
