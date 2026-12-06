"""Edit Lab -> renders: python3 apply_params.py <run dir> <doc.json>  (doc = the lab's params/main doc {values, uses}, read with ArtifactData)
`values` merge into params_overrides.json (only values that differ from the registry default are ever written by the lab);
`uses` = the textures the user added by hand ({id, scene, target, tex}) replace `__uses`. Rebuild + re-render afterwards."""
import json, os, sys
HERE = os.path.abspath(sys.argv[1]); f = os.path.join(HERE, 'params_overrides.json')
cur = json.load(open(f)) if os.path.exists(f) else {}
doc = json.load(open(sys.argv[2])); new = doc.get('values', doc)
if 'uses' in doc: cur['__uses'] = doc['uses']
cur.update({k: v for k, v in new.items() if k != 'uses'})
json.dump(cur, open(f, 'w'), indent=1); print(len(new), 'values applied;', len(doc.get('uses', [])), 'hand-added textures;', len(cur), 'overrides total')
