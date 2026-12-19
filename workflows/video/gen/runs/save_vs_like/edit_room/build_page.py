"""save_vs_like: room.json from slots.json + the noupfront templates (words each scene shows) + clips.json, then the SHARED edit_room/build.py.
usage (from workflows/video): python3 gen/runs/save_vs_like/edit_room/build_page.py <out.html> [round-label]"""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE); VID = os.path.abspath(os.path.join(RUN, '..', '..', '..'))
slots = json.load(open(os.path.join(RUN, 'slots.json'))); man = json.load(open(os.path.join(RUN, 'work', 'manifest.json')))
clips = json.load(open(os.path.join(HERE, 'clips.json'))) if os.path.exists(os.path.join(HERE, 'clips.json')) else {}
CHROME = {'leverage.money', 'motivation'}   # template words now showing the handle
# template words each scene window shows (the shared comps carry their neighbours' words too)
HOOK = ['video editors', 'and entrepreneurs']
SHOW = {'01': HOOK, '02': HOOK + ['LOSE'], '03': HOOK, '04': ['hell of', 'Money', 'because', 'of this', '1', 'simple', 'reason', '?'],
        '05': ['you see..', 'scams', 'don’t just come', 'small accounts', 'big', 'motivation'],
        '06': ['700K+ followers', 'can pull this off', 'leverage.money', 'seems', 'trust worthy', 'had a \n  contract'],
        '07': ['I delivered', 'The work'],
        '08': ['you get', 'ghosted', 'Blocked', 'what should you do to', 'protect yourself', 'most professional', 'Entrepreneurs', 'nowadays',
               'Take', '50% upfront', 'payment', 'before getting', 'Started'],
        '09': ['Save', 'this video', 'to always', 'Remember']}
data = []
for e in man['entries']:
    n = e['label']; words, chrome = [], []
    for k in SHOW[n]:
        if k in slots and slots[k].strip(): (chrome if k in CHROME else words).append({'k': k, 'v': slots[k]})
    data.append({'id': 's' + n, 'n': n, 'sec': round(e['to'] - e['from'], 3), 'clip': clips.get(n, ''), 'words': words, 'chrome': chrome})
dur = [d['sec'] for d in data]; cuts = [round(sum(dur[:i + 1]), 3) for i in range(len(dur) - 1)]
room = {'title': 'Why one save beats ten likes (MOFU)', 'run': 'save_vs_like', 'sub': 'save_vs_like · ' + (sys.argv[2] if len(sys.argv) > 2 else 'round 1'),
        'scenes': data, 'reel': clips.get('reel', ''), 'cuts': cuts}
tmp = os.path.join(HERE, 'room.json'); json.dump(room, open(tmp, 'w'), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(VID, 'edit_room', 'build.py'), tmp, sys.argv[1]], check=True)
