"""free_show: room.json from the sells templates (original words) + our params (build_v2.py writes params_NN.json) + clips.json, then the SHARED edit_room/build.py.
usage (from workflows/video): python3 gen/runs/free_show/edit_room/build_page.py <params dir> <out.html> [round-label]"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE); VID = os.path.abspath(os.path.join(RUN, '..', '..', '..'))
TPL = '/home/user/tpl/lib/sells/templates'
FRAMES = [('01', 76), ('02', 24), ('08', 26), ('12', 72), ('09', 44), ('15', 60), ('04', 32), ('05', 92), ('06', 120), ('11', 60), ('07', 55), ('16', 53), ('17', 135)]
clips = json.load(open(os.path.join(HERE, 'clips.json'))) if os.path.exists(os.path.join(HERE, 'clips.json')) else {}
CHROME = {'launch.back', '| |'}
data = []
for n, fr in FRAMES:
    ours = json.load(open(os.path.join(sys.argv[1], f'params_{n}.json')))['texts']
    orig = {x['id']: x['text'].strip() for x in json.load(open(f'{TPL}/shot_{n}.json'))['template']['params']['texts']}
    words, chrome, seen = [], [], set()
    for k, v in ours.items():
        v = (v['text'] if isinstance(v, dict) else v).strip()
        if not v or (orig.get(k), v) in seen: continue
        seen.add((orig.get(k), v)); (chrome if v in CHROME else words).append({'k': orig.get(k, k), 'v': v})
    data.append({'id': 's' + n, 'n': n, 'sec': round(fr / 30, 3), 'clip': clips.get(n, ''), 'words': words, 'chrome': chrome})
dur = [d['sec'] for d in data]; cuts = [round(sum(dur[:i + 1]), 3) for i in range(len(dur) - 1)]
room = {'title': 'Bob Ross reel (sells)', 'run': 'free_show', 'sub': 'free_show · ' + (sys.argv[3] if len(sys.argv) > 3 else 'round 1'),
        'scenes': data, 'reel': clips.get('reel', ''), 'cuts': cuts}
tmp = os.path.join(HERE, 'room.json'); json.dump(room, open(tmp, 'w'), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(VID, 'edit_room', 'build.py'), tmp, sys.argv[2]], check=True)
