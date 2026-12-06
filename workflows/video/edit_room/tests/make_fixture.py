"""Builds a local test page for the Edit Room: a synthetic 42 s 9:16 webm + the page built from a room.json (clips point at the local file).
usage: python3 make_fixture.py <room.json> <out dir>   -> <out dir>/page.html"""
import json, os, subprocess, sys
room = json.load(open(sys.argv[1])); out = os.path.abspath(sys.argv[2]); os.makedirs(out, exist_ok=True)
webm = os.path.join(out, 't.webm')
if not os.path.exists(webm):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=270x480:rate=30:duration=42', '-c:v', 'libvpx-vp9', '-b:v', '200k', '-an', webm], check=True)
room['reel'] = 'file://' + webm
for s in room['scenes']: s['clip'] = 'file://' + webm
PL = (room.get('tex') or {}).get('plates')             # packed preview clips (untextured frame | label map): re-encode to VP9 (the test browser has no H.264)
if PL:
    src = os.path.join(os.path.dirname(os.path.abspath(sys.argv[1])), 'edit_room', 'plates')
    for sid, v in PL['scenes'].items():
        w = os.path.join(out, sid + '.webm')
        if not os.path.exists(w): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(src, v['file']), '-c:v', 'libvpx-vp9', '-crf', '12', '-b:v', '0', '-an', w], check=True)
        v['url'] = 'file://' + w
        for sc in room['scenes']:
            if sid == 'S' + str(int(sc['n'])): sc['clip'] = v['url']
json.dump(room, open(os.path.join(out, 'room.json'), 'w'))
subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build.py'), os.path.join(out, 'room.json'), os.path.join(out, 'page.html')], check=True)
