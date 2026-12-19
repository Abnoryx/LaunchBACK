"""barber_chair: room.json from slots.json + the brands templates' words (plan.json 'original') + clips.json, then the SHARED edit_room/build.py.
usage (from workflows/video): python3 gen/runs/barber_chair/edit_room/build_page.py <out.html> [round-label]"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE); VID = os.path.abspath(os.path.join(RUN, '..', '..', '..'))
slots = json.load(open(os.path.join(RUN, 'slots.json'))); man = json.load(open(os.path.join(RUN, 'work', 'manifest.json')))
plan = json.load(open(os.path.join(RUN, 'plan.json')))
clips = json.load(open(os.path.join(HERE, 'clips.json'))) if os.path.exists(os.path.join(HERE, 'clips.json')) else {}
CHROME = {'earnera.co', '11:40 am', '11:41 am', 'Jan 1,2026', 's ago', '.', '#', '*'} | {str(i) for i in range(10)} | {'A B C', 'D E F', 'G H I', 'M N O', 'P Q R S', 'T U V'}
OV = {('04', 'Nike'): 'You', ('05', 'Nike'): 'You', ('06', 'Nike'): 'YOUR NAME', ('01', 'about'): ' ', ('01', 'isn’t'): ' '}   # mirrors build.py IDOVR (I-089)
OV.update({(n, 'Nike'): 'you' for n in ('10', '11', '12')})
data = []
for e, s in zip(man['entries'], plan['scenes']):
    n = e['label']; words, chrome = [], []
    for k in dict.fromkeys(x.strip() for x in s.get('original', [])):
        v = OV.get((n, k), slots.get(k, ''))
        if not v.strip(): continue
        (chrome if k in CHROME else words).append({'k': k, 'v': v})
    data.append({'id': 's' + n, 'n': n, 'sec': round(e['to'] - e['from'], 3), 'clip': clips.get(n, ''), 'words': words, 'chrome': chrome})
dur = [d['sec'] for d in data]; cuts = [round(sum(dur[:i + 1]), 3) for i in range(len(dur) - 1)]
room = {'title': "Your followers won't remember your tips (brands)", 'run': 'barber_chair', 'sub': 'barber_chair · ' + (sys.argv[2] if len(sys.argv) > 2 else 'round 1'),
        'scenes': data, 'reel': clips.get('reel', ''), 'cuts': cuts}
tmp = os.path.join(HERE, 'room.json'); json.dump(room, open(tmp, 'w'), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(VID, 'edit_room', 'build.py'), tmp, sys.argv[1]], check=True)
