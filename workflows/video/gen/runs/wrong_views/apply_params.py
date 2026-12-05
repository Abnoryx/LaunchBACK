"""Edit Lab -> renders: python3 apply_params.py <values.json>  (values = the `values` object of the lab's params/main doc, read with ArtifactData)
Merges into params_overrides.json (only values that differ from the registry default are ever written by the lab); rebuild + re-render afterwards."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); f = os.path.join(HERE, 'params_overrides.json')
cur = json.load(open(f)) if os.path.exists(f) else {}
new = json.load(open(sys.argv[1])); new = new.get('values', new)
cur.update(new)
json.dump(cur, open(f, 'w'), indent=1); print(len(new), 'values applied;', len(cur), 'overrides total')
