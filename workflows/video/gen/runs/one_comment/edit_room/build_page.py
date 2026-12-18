"""one_comment: room.json from the biz templates (original words) + work/params_NN.json (our words) + clips.json, then the SHARED edit_room/build.py.
usage (from workflows/video): python3 gen/runs/one_comment/edit_room/build_page.py <out.html> [round-label]"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE); VID = os.path.abspath(os.path.join(RUN, '..', '..', '..'))
TPL = '/home/user/tpl/lib/biz/templates'
man = json.load(open(os.path.join(RUN, 'work', 'manifest.json')))
clips = json.load(open(os.path.join(HERE, 'clips.json'))) if os.path.exists(os.path.join(HERE, 'clips.json')) else {}
CHROME = {'launch.back', 'iMessage', 'Read 12:30PM', 'Today 12:29PM', 'comments', 'replies', 'praise.jpg', 'question.jpg', 'signal.jpg'}
data = []
for e in man['entries']:
    n = e['label']; ours = json.load(open(os.path.join(RUN, 'work', f'params_{n}.json')))['texts']
    orig = {x['id']: x['text'].strip() for x in json.load(open(f'{TPL}/shot_{n}.json'))['template']['params']['texts']}
    words, chrome, seen = [], [], set()
    for k, v in ours.items():
        v = (v['text'] if isinstance(v, dict) else v).strip()
        if not v or (orig.get(k), v) in seen: continue
        seen.add((orig.get(k), v)); (chrome if v in CHROME else words).append({'k': orig.get(k, k), 'v': v})
    data.append({'id': 's' + n, 'n': n, 'sec': round(e['to'] - e['from'], 3), 'clip': clips.get(n, ''), 'words': words, 'chrome': chrome})
dur = [d['sec'] for d in data]; cuts = [round(sum(dur[:i + 1]), 3) for i in range(len(dur) - 1)]
room = {'title': 'One comment, three readings (biz)', 'run': 'one_comment', 'sub': 'one_comment · ' + (sys.argv[2] if len(sys.argv) > 2 else 'round 1'),
        'scenes': data, 'reel': clips.get('reel', ''), 'cuts': cuts}
tmp = os.path.join(HERE, 'room.json'); json.dump(room, open(tmp, 'w'), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(VID, 'edit_room', 'build.py'), tmp, sys.argv[1]], check=True)
