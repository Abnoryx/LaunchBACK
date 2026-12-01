# Download public MEGA file links on Kaggle (its own internet) and send them back as job output.
# Inputs: fetch.json {"urls": ["https://mega.nz/file/..."]}. Output: the files in OUT. Prelude gives os, sys, subprocess, sh.
import json
cfg = json.load(open('fetch.json'))
r = sh('which megadl || (apt-get update -qq && apt-get install -y -qq megatools)')
print(r.stdout[-300:], r.stderr[-300:])
for u in cfg['urls']:
    r = subprocess.run(['megadl', '--no-ask-password', '--no-progress', '--path', os.environ['OUT'], u], capture_output=True, text=True, timeout=3000)
    print('megadl rc', r.returncode, r.stdout[-300:], r.stderr[-300:], flush=True)
print('done', [(f, os.path.getsize(os.path.join(os.environ['OUT'], f))) for f in os.listdir(os.environ['OUT'])])
