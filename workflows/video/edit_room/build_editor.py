"""Edit Lab with Edit mode: the lab page (build.py) plus the live editor, engine, three.js, asset pack and project.
usage: python3 edit_room/build_editor.py <room.json> <project.json> <pack dir> <out dir> [--comp NAME]
  <pack dir> = engine/render.mjs --pack output for the same project and comp (whole comp range).
  --comp     = the comp Edit mode shows (default: the longest comp no other comp uses as a layer).
Clears <out dir> (an empty folder or an earlier build), then writes index.html, editor/, engine/, nm/three/..., pack/, project.json. Publish the whole folder (mode replace)
to the run's lab URL (edit_room/labs.json) with capabilities {db:{}, assets:{}, comments:{}}.
The edit/ops db doc's base is the SHA-1 of <out dir>/project.json (printed below); apply_edits.mjs checks it."""
import hashlib, json, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__)); VIDEO = os.path.dirname(HERE)
ENGINE = ['engine.js', 'anim.js', 'text.js', 'gl.js', 'gltf.js']
THREE = ['build/three.module.js', 'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/loaders/DRACOLoader.js',
         'examples/jsm/environments/RoomEnvironment.js', 'examples/jsm/utils/BufferGeometryUtils.js']
LIMIT = 32 << 20   # artifact file limit

args = [a for a in sys.argv[1:] if a != '--comp']
i = sys.argv.index('--comp') if '--comp' in sys.argv else -1
if i >= 0 and i + 1 >= len(sys.argv): sys.exit('--comp needs a comp name\n' + __doc__)
comp_arg = sys.argv[i + 1] if i >= 0 else None
if comp_arg: args.remove(comp_arg)
if len(args) != 4: sys.exit(__doc__)
room_f, proj_f, pack, out = args
out = os.path.abspath(out)

raw = open(proj_f, 'rb').read(); project = json.loads(raw)
if comp_arg:
    if not any(c['name'] == comp_arg for c in project['comps']):
        sys.exit('no comp named %r; comps: %s\n%s' % (comp_arg, ', '.join(c['name'] for c in project['comps']), __doc__))
    comp = comp_arg
else:
    used = {L.get('src_id') for c in project['comps'] for L in c['layers']}
    comp = max((c for c in project['comps'] if c['id'] not in used), key=lambda c: c['dur'])['name']
for f in ['manifest.json', 'config.json', 'fonts.css']:
    if not os.path.exists(os.path.join(pack, f)): sys.exit('pack is missing ' + f + ' (run engine/render.mjs --pack)')

# <out> is cleared so no stale file can be published; only an empty folder or an earlier build (has index.html) is cleared
if os.path.isdir(out) and os.listdir(out):
    if not os.path.exists(os.path.join(out, 'index.html')): sys.exit(out + ' is not empty and is not an earlier build: pick an empty folder')
    shutil.rmtree(out)
os.makedirs(out)
room = json.load(open(room_f)); room['editor'] = {'comp': comp}
with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as t: json.dump(room, t)
subprocess.run([sys.executable, os.path.join(HERE, 'build.py'), t.name, os.path.join(out, 'index.html')], check=True)
os.unlink(t.name)
shutil.copytree(os.path.join(HERE, 'editor'), os.path.join(out, 'editor'))
os.makedirs(os.path.join(out, 'engine'))
for f in ENGINE: shutil.copy(os.path.join(VIDEO, 'engine', f), os.path.join(out, 'engine', f))
for f in THREE:
    dst = os.path.join(out, 'nm', 'three', f); os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy(os.path.join(VIDEO, 'node_modules', 'three', f), dst)
shutil.copytree(pack, os.path.join(out, 'pack'))
open(os.path.join(out, 'project.json'), 'wb').write(raw)

files = [os.path.join(r, f) for r, _, fs in os.walk(out) for f in fs]
big = [os.path.relpath(f, out) for f in files if os.path.getsize(f) > LIMIT]
print('editor lab', out, '| comp', comp, '|', len(files), 'files,', round(sum(map(os.path.getsize, files)) / 1e6, 1), 'MB | base', hashlib.sha1(raw).hexdigest())
if big: sys.exit('over the 32 MiB artifact limit: ' + ', '.join(big))
