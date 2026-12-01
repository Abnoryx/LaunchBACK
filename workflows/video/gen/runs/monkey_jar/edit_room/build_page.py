"""(gen) writes room.json for the Monkey & Jar run from slots.json (by layer id) + the Hormozi templates + clips.json, then the shared
edit_room/build.py makes the page. usage: python3 gen/runs/monkey_jar/edit_room/build_page.py <out.html> [round label]"""
import glob, json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE)
slots = json.load(open(os.path.join(RUN, 'slots.json')))
clips = json.load(open(os.path.join(HERE, 'clips.json'))) if os.path.exists(os.path.join(HERE, 'clips.json')) else {}
man = json.load(open(os.path.join(RUN, 'work', 'manifest.json')))
CHROME = {'launch.back', '@launch.back', 'launch.back · Original audio', 'Lyrics', 'LAUNCH.BACK', '1', '11:02 PM • 30 Nov 26 • 1.2M Views'}
data, seen = [], set()
for e in man['entries']:
    n = e['label']; t = json.load(open(f'/home/user/tpl/lib/hormozi/templates/shot_{n}.json'))['template']; words, chrome, done = [], [], set()
    for x in t['params']['texts']:
        k = x['id']; v = slots.get(k); v = v.get('text', '') if isinstance(v, dict) else v   # a slot may also set fill/size
        if k in seen or v is None or v in done or not v.strip(): continue
        seen.add(k); done.add(v); (chrome if v.strip() in CHROME else words).append({'k': x['text'].strip(), 'v': v})
    data.append({'id': 's' + n, 'n': n, 'sec': round(e['to'] - e['from'], 3), 'clip': clips.get(n, ''), 'words': words, 'chrome': chrome})
dur = [d['sec'] for d in data]; cuts = [round(sum(dur[:i + 1]), 3) for i in range(len(dur) - 1)]   # the logo sting counts as part of the last scene
lab = sys.argv[2] if len(sys.argv) > 2 else 'v1'
room = {'title': 'Monkey & Jar', 'run': 'monkey_jar', 'sub': f'monkey_jar · {lab} · Hormozi cut', 'scenes': data, 'reel': clips.get('reel', ''), 'cuts': cuts}
tmp = os.path.join(HERE, 'room.json'); json.dump(room, open(tmp, 'w'), ensure_ascii=False, indent=1)
subprocess.run([sys.executable, os.path.join(RUN, '..', '..', '..', 'edit_room', 'build.py'), tmp, sys.argv[1]], check=True)
