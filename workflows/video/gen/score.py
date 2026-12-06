"""Score a /gen plan before building (catches weak plans for free). Rules: gen/config.json + learned gen/rules.json.
plan.json: {"shots": [{"template", "text", "seconds", "world", "invert": bool, "text_px", "elements": n}], ...}
usage: python3 -m gen.score <plan.json>  -> prints problems; exit 1 if any"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
R = json.load(open(os.path.join(HERE, 'config.json')))['rules']
LEARNED = os.path.join(HERE, 'rules.json'); WARN = []


def score_group(plan):
    """A group plan = one rescened video's exact scenes in original order (user rule 2026-11-24): pacing, cuts and handoffs belong to the
    original, so only the group rules are checked: one group, >= min_scene_use of its scenes, original order, the one ease graph."""
    cfg = json.load(open(os.path.join(HERE, 'config.json'))); bad = []; from . import groups as G
    g = G.groups().get(plan['group']); ids = [s['scene'] for s in plan['scenes']]
    if g is None: return [f"unknown group {plan['group']}"]
    order = [x['id'] for x in g]; used = [i for i in ids if i in order]
    if len(used) != len(ids): bad.append('plan has scenes from another group')
    if len(set(used)) < cfg['group']['min_scene_use'] * len(order):   # a planner hint, not a rule (user 2026-11-28/12-01: cut unused end scenes, drop unneeded ones)
        WARN.append(f"uses {len(set(used))}/{len(order)} scenes of {plan['group']} (hint: {cfg['group']['min_scene_use']:.0%}); say in the scene table which were dropped and why")
    if used != sorted(used, key=order.index): bad.append('scenes are not in the original order')
    if plan.get('ease') != cfg.get('ease'): bad.append(f"ease {plan.get('ease')} != configured {cfg.get('ease')}")
    return bad + learned([dict(sc, template=sc['scene']) for sc in plan['scenes']], plan, 'scenes')


def score(plan):
    if plan.get('group'): return score_group(plan)
    S = plan['shots']; bad = []
    lo, hi = R['shot_seconds']
    for i, s in enumerate(S):
        if not lo <= s['seconds'] <= hi + 1.5: bad.append(f"shot {i} is {s['seconds']}s (aim {lo}-{hi}s)")
        if len(s.get('text', '').split()) > R['max_words_per_beat']: bad.append(f"shot {i} has more than {R['max_words_per_beat']} words on screen")
        if s.get('text_px') and s['text_px'] < R['min_text_px']: bad.append(f"shot {i} text {s['text_px']}px < {R['min_text_px']}px (phone)")
        if s.get('elements') and s['seconds'] / s['elements'] > 0.5 + 1e-9 and s['template'] != 'logo_reveal':
            bad.append(f"shot {i}: a new element only every {s['seconds'] / s['elements']:.2f}s (aim <=0.5s)")
        if i and s['template'] == S[i - 1]['template'] and s['template'] != 'cine_scene': bad.append(f"shot {i} repeats template {s['template']}")
    if S and len(S[0].get('text', '').split()) > R['hook_max_words']: bad.append('hook has too many words')
    if sum(bool(s.get('invert')) for s in S) > R['max_invert_flashes']: bad.append('too many invert flashes')
    run = 1
    for i in range(1, len(S)):
        run = run + 1 if S[i].get('world') == S[i - 1].get('world') else 1
        if run > R['world_flip_every_shots'][1]: bad.append(f"shot {i}: {run} {S[i].get('world')} shots in a row (flip paper/dark every 1-3)"); run = 0
    if not S or S[-1]['template'] != 'logo_reveal': bad.append('must end on the LaunchBack logo sting (logo_reveal)')
    return bad + learned(S, plan, 'shots')


def learned(items, plan, kind):
    """Rules learned from the user's notes (gen/rules.json, written by gen.learn note --rule), checked on shot AND group plans."""
    out = []
    for r in (json.load(open(LEARNED)) if os.path.exists(LEARNED) else []):
        v = [i for i, s in enumerate(items) if eval(r['check'], {}, dict(s=s, plan=plan))]
        if v: out.append(f"{r['note']} ({kind} {v})")
    return out


if __name__ == '__main__':
    b = score(json.load(open(sys.argv[1])))
    [print('note:', w) for w in WARN]
    print('\n'.join(b) if b else 'OK: plan passes every rule'); sys.exit(1 if b else 0)
