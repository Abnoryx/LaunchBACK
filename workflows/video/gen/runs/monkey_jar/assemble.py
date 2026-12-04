"""Stitch the 13 scenes (local re-renders win over the Kaggle round), add the LaunchBack logo sting, mix the sound and mux.
usage: python3 gen/runs/monkey_jar/assemble.py <kaggle dir> <local dir> <out.mp4> [WxH]"""
import glob, os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); VID = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
kag, loc, out = sys.argv[1], sys.argv[2], os.path.abspath(sys.argv[3]); SZ = sys.argv[4] if len(sys.argv) > 4 else '540:960'
STING = (os.path.join(VID, 'renders', 'michelin_v2_quad_1080p.mp4'), 50.95, 54.7)   # the LaunchBack logo sting (logo PNGs are not in git)
tmp = out + '.parts'; os.makedirs(tmp, exist_ok=True); parts = []
import json
for lab in [e['label'] for e in json.load(open(os.path.join(HERE, 'work', 'manifest.json')))['entries']]:
    src = next((p for p in (f'{loc}/{lab}.mp4', f'{kag}/{lab}.mp4') if os.path.exists(p)), None)
    if not src: sys.exit(f'scene {lab} missing')
    p = f'{tmp}/{lab}.mp4'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vf', f'scale={SZ},fps=30,setsar=1', '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', p], check=True)
    parts.append(p); print(lab, 'from', 'local' if src.startswith(loc) else 'kaggle')
s, a, b = STING; p = f'{tmp}/99.mp4'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-to', str(b), '-i', s, '-vf', f'scale={SZ},fps=30,setsar=1', '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', p], check=True); parts.append(p)
open(f'{tmp}/list.txt', 'w').write('\n'.join(f"file '{q}'" for q in parts))
silent = f'{tmp}/video.mp4'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{tmp}/list.txt', '-c', 'copy', silent], check=True)
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', silent], capture_output=True, text=True).stdout)
wav = f'{tmp}/mix.wav'; subprocess.run([sys.executable, os.path.join(HERE, 'mix.py'), f'{dur:.3f}', wav], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', silent, '-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], check=True)
import shutil; shutil.rmtree(tmp, ignore_errors=True)   # scratch parts (bought-scene renders) never stay in the repo
print(f'{dur:.2f} s ->', out)
