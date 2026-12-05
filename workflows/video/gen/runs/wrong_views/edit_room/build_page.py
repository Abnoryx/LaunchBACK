"""wrong_views Edit Lab: python3 gen/runs/wrong_views/edit_room/build_page.py <out.html> [clips.json]
Scenes come from scenes.json + scene_inventory.json (words), the Params tab from params_schema.json (every tunable value of the fx/texture passes)."""
import json, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); RUN = os.path.dirname(HERE); VID = os.path.abspath(os.path.join(RUN, '..', '..', '..'))
out = sys.argv[1]; clips = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else {}
sc = json.load(open(os.path.join(RUN, 'scenes.json'))); inv = json.load(open(os.path.join(RUN, 'scene_inventory.json')))
scenes = []
for i, (name, st, du) in enumerate(zip(sc['names'], sc['starts'], sc['durs'])):
    words = [{'k': t, 'v': t} for t in dict.fromkeys(L['text'] for L in inv.get(name, {}).get('layers', []) if L.get('text') and L['text'].strip())]
    scenes.append({'id': f's{i + 1:02d}', 'n': f'{i + 1:02d}', 'sec': round(du, 2), 'clip': clips.get(name, ''), 'words': words, 'chrome': []})
room = {'title': 'wrong_views Edit Lab', 'run': 'wrong_views', 'sub': 'wrong_views', 'reel': clips.get('reel', ''), 'cuts': sc['starts'][1:], 'scenes': scenes,
        'params': json.load(open(os.path.join(RUN, 'params_schema.json')))}
json.dump(room, open(os.path.join(RUN, 'room.json'), 'w'), ensure_ascii=False)
subprocess.run([sys.executable, os.path.join(VID, 'edit_room', 'build.py'), os.path.join(RUN, 'room.json'), out], check=True)
