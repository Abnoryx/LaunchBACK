"""What a script must fit: per scene of a template group, the on-screen word slots (in time order) and the spoken-word budget at the
original VO's pace. This is the brief handed to vidIQ (vidiq_before_scripts_outlines_and_edits) so the script fits the template the
FIRST time (user, 2026-12-01). usage: python3 -m gen.slots <group> <first>-<last> [out_dir]
-> prints a table; writes <out_dir>/slots_brief.md (for vidIQ), <out_dir>/slots.json skeleton {original on-screen string: ""} and
<out_dir>/scene_starts.json {scene: reel seconds it starts} for gen.vo_plan (scenes back to back from 0; edit it if scenes are dropped)."""
import sys, os, json, glob
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
WPS = json.load(open(os.path.join(os.path.dirname(__file__), 'config.json')))['voice'].get('words_per_second', 2.9)


def scene_texts(tpl):
    """on-screen strings of one scene template, in order of appearance (root time), duplicates (glow copies) once"""
    comps = {c['name']: c for c in tpl['comps']}; root = tpl['template']['root']; a, b = tpl['template']['window']
    out, seen = [], set()
    def walk(cname, offset, depth=0):
        if depth > 6: return
        for l in comps[cname]['layers']:
            t0, t1 = l.get('in_point', 0) + offset, l.get('out_point', 0) + offset
            if l.get('enabled') is False or t1 <= a or t0 >= b: continue
            if l.get('text') and l['text']['text'].strip():
                s = l['text']['text'].strip()
                if s not in seen: seen.add(s); out.append((max(t0, a), s))
            if l.get('src_type') == 'CompItem' and l.get('src') in comps: walk(l['src'], offset + (l.get('start_time') or 0), depth + 1)
    walk(root, 0)
    return [s for _, s in sorted(out)], b - a


def main():
    group, rng = sys.argv[1], sys.argv[2]; out = sys.argv[3] if len(sys.argv) > 3 else None
    lo, hi = (int(x) for x in rng.split('-'))
    lines, skel, total_w, total_s, starts = [], {}, 0, 0, {}
    for n in range(lo, hi + 1):
        p = f'/home/user/tpl/lib/{group}/templates/shot_{n:02d}.json'
        if not os.path.exists(p): continue
        texts, dur = scene_texts(json.load(open(p))); budget = round(dur * WPS)
        starts[f'{n:02d}'] = round(total_s, 3); total_w += budget; total_s += dur
        for s in texts: skel.setdefault(s, '')
        lines.append(f"| s{n:02d} | {dur:.2f} s | ~{budget} words | " + ' / '.join(x.replace('\n', ' ').replace('\r', ' ') for x in texts) + ' |')
    if not lines:   # our own code-template groups (psych) have no bought .aep scenes: take their scenes and words from gen.groups
        from gen import groups as GR
        for i, s in enumerate(GR.groups().get(group, []), 1):
            if not lo <= i <= hi or not s['seconds']: continue
            budget = round(s['seconds'] * WPS); starts[s['id']] = round(total_s, 3); total_w += budget; total_s += s['seconds']
            for x in s['strings']: skel.setdefault(x, '')
            lines.append(f"| s{i:02d} ({s['id']}) | {s['seconds']:.2f} s | ~{budget} words | " + ' / '.join(x.replace('\n', ' ') for x in s['strings']) + ' |')
    head = (f"# Script brief: {group} scenes {lo}-{hi}\n\nTotal {total_s:.1f} s, about {total_w} spoken words at {WPS} words/s (the original VO's pace).\n"
            "Rules: each scene's line is said while that scene is on screen and USES that scene's on-screen slots (the new on-screen words are\n"
            "taken from the line); keep each slot about as long as the original string (layout fits, but much longer words get shrunk); no\n"
            "line may need more words than its budget.\n\n| scene | length | budget | original on-screen strings (in order) |\n|---|---|---|---|\n")
    txt = head + '\n'.join(lines) + '\n'
    print(txt)
    if out:
        os.makedirs(out, exist_ok=True); open(f'{out}/slots_brief.md', 'w').write(txt); json.dump(skel, open(f'{out}/slots.json', 'w'), indent=1, ensure_ascii=False)
        json.dump(starts, open(f'{out}/scene_starts.json', 'w'))
        print('wrote', f'{out}/slots_brief.md', f'{out}/slots.json', f'{out}/scene_starts.json')


if __name__ == '__main__':
    main()
