"""room.json for this run's Edit Lab. usage: python3 -m gen.runs.scream.make_room <clips.json {"reel": url, "01": url, ...}> <room.json>"""
import json, os, sys
S = [(0, ['What if', 'Fear', 'could be turned into a', 'Painting?']), (76, ['1892', 'EDVARD MUNCH', 'THE', 'SCREAM', 'Oil', 'Pastel', 'Paper']), (285, ['WW']), (368, []), (427, ['Fear', 'Isolation', 'Anxiety']),
     (550, ['And', 'here’s', 'a', 'strange', 'fact']), (605, ['Paint', 'Pastel']), (786, []), (860, ['Could', 'only', 'have', 'been', 'painted', 'by', 'a', 'Madman!']), (954, []),
     (1015, ['it', 'became', 'a', 'symbol', 'of', 'fear', 'itself']), (1095, ['EDITORS', 'EarnEdits.com'])]
clips = json.load(open(sys.argv[1])) if os.path.exists(sys.argv[1]) else {}; ends = [s for s, _ in S[1:]] + [1265]
sc = [dict(id=f's{i:02d}', n=f'{i:02d}', sec=round((b - a) / 30, 2), clip=clips.get(f'{i:02d}', ''), words=[dict(k=x, v=x) for x in w], chrome=[]) for i, ((a, w), b) in enumerate(zip(S, ends), 1)]
json.dump(dict(title='The Scream rescene', run='scream', sub='rescene · scream', reel=clips.get('reel', ''), cuts=[round(b / 30, 3) for b in ends[:-1]], scenes=sc), open(sys.argv[2], 'w'), ensure_ascii=False)
