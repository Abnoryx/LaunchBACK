"""Parameter registry: every tunable value of the wrong_views FX/texture passes goes through param(). Edit Lab reads the schema
(params_schema.json, written on every build) to make one control per entry; edits come back as params_overrides.json
({id: value}), which param() applies on the next build. Types: slider, toggle, select, color, text, ease (4 bezier numbers),
levels ({ib, ga, iw, ob, ow} like AE Levels), curves ({pts: [[x, y]...]} 0-255)."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
REG = {}
OVR = {}


def use(run_dir):
    """point the registry at a run folder (gen/runs/<run>): reads its params_overrides.json, dump() writes its params_schema.json"""
    global HERE, OVR
    HERE = run_dir
    try:
        OVR = json.load(open(os.path.join(HERE, 'params_overrides.json')))
    except (OSError, ValueError):
        OVR = {}


def param(id, default, label, group, type='slider', lo=0, hi=100, step=1, choices=None, hist=None):
    REG[id] = {'id': id, 'label': label, 'group': group, 'type': type, 'default': default, 'lo': lo, 'hi': hi, 'step': step}
    if choices: REG[id]['choices'] = choices
    if hist: REG[id]['hist'] = hist
    v = OVR.get(id, default)
    if isinstance(default, dict) and isinstance(v, dict): v = {**default, **v}
    return v


def dump(path=None):
    path = path or os.path.join(HERE, 'params_schema.json')
    out = [dict(r, value=OVR.get(r['id'], r['default'])) for r in REG.values()]
    json.dump(out, open(path, 'w'), indent=1)
    return path
