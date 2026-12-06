"""Edit Lab uploads -> repo library: python3 gen/tex_sync.py <texlib.json>
texlib.json = the lab's `texlib/*` docs read with ArtifactData: a list (or {id: doc}) of {file: 'tex_user_<id>.jpg', name, data: 'data:image/jpeg;base64,...'}.
Writes library/assets/tex_user_*.jpg (gitignored: the user's own files stay out of the public repo) and registers class/mean in textures.json."""
import base64, json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from gen import tex
A = tex.ASSETS; man = os.path.join(A, 'textures.json'); M = json.load(open(man)) if os.path.exists(man) else {}
docs = json.load(open(sys.argv[1])); docs = list(docs.values()) if isinstance(docs, dict) else docs
for d in docs:
    f = os.path.basename(d['file']); assert f.startswith('tex_user_') and f.endswith('.jpg'), f
    open(os.path.join(A, f), 'wb').write(base64.b64decode(d['data'].split(',', 1)[1]))
    s = tex.stats(f); lst = M['textures'] if isinstance(M, dict) and 'textures' in M else M
    entry = {'file': f, 'source': 'user upload via Edit Lab', 'licence': "user's own", **s}
    if isinstance(lst, list): lst[:] = [x for x in lst if x.get('file') != f] + [entry]
    else: lst[f] = entry
    print(f, s['class'], s['mean'])
json.dump(M, open(man, 'w'), indent=1)
