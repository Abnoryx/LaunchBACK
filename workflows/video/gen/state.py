"""Run state for /gen and /rescene: progress header, resume, home screen, run board. See ../UX.md.
usage: python3 -m gen.state set <kind> <run> <step> [wait text]   kind = gen | rescene; step = a STEPS name or 'done'
       python3 -m gen.state bar <kind> <run>                       header line, e.g. '/gen · Step 6/12 · Script  ▰▰▰▰▰▰▱▱▱▱▱▱'
       python3 -m gen.state home <kind>                            start screen (open runs, groups, stats)
       python3 -m gen.state board <kind> <run>                     writes <run dir>/board.html (send with SendUserFile)
State lives in gen/runs/<run>/state.json or extract/runs/<run>/state.json (small, safe for git)."""
import datetime, glob, html, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); TPL = '/home/user/tpl/lib'
STEPS = {'gen': ['Load', 'Plan', 'Brief', 'Idea', 'Group', 'Script', 'Voice', 'Preflight', 'Build', 'QC', 'Review', 'Post'],
         'rescene': ['Source', 'Inputs', 'Root', 'Run', 'Preflight', 'Report', 'Fix', 'Library', 'Improve']}
def rdir(kind, run): return os.path.join(ROOT, 'gen' if kind == 'gen' else 'extract', 'runs', run)
def load(kind, run):
    p = os.path.join(rdir(kind, run), 'state.json'); return json.load(open(p)) if os.path.exists(p) else {}
def put(kind, run, step, wait=''):
    if step != 'done' and step not in STEPS[kind]: sys.exit(f'unknown step {step!r}; use one of {STEPS[kind]} or done')
    d = rdir(kind, run); os.makedirs(d, exist_ok=True); s = load(kind, run)
    s.update(run=run, kind=kind, step=step, wait=wait, updated=datetime.datetime.now().isoformat(timespec='minutes'))
    s.setdefault('history', []).append([step, s['updated']]); json.dump(s, open(os.path.join(d, 'state.json'), 'w'), indent=1); return s
def bar(kind, run):
    s = load(kind, run); L = STEPS[kind]; st = s.get('step', L[0])
    if st == 'done': return f'/{kind} · {run} · Done ✅  ' + '▰' * len(L)
    i = L.index(st) + 1; return f'/{kind} · {run} · Step {i}/{len(L)} · {st}  ' + '▰' * i + '▱' * (len(L) - i)
def runs(kind): return sorted((json.load(open(p)) for p in glob.glob(os.path.join(ROOT, 'gen' if kind == 'gen' else 'extract', 'runs', '*', 'state.json'))), key=lambda s: s.get('updated', ''))
def home(kind):
    out = [f'/{kind} · Home']; open_ = [s for s in runs(kind) if s.get('step') != 'done']
    out += ['Open runs:'] + [f"- {s['run']}: {s['step']}" + (f" (waiting: {s['wait']})" if s.get('wait') else '') for s in open_] if open_ else ['Open runs: none']
    sets = sorted(d for d in os.listdir(TPL) if os.path.isdir(os.path.join(TPL, d))) if os.path.isdir(TPL) else []
    if kind == 'gen':
        sys.path.insert(0, ROOT); from gen.usage import blocked
        b = blocked(); ready = [g for g in sets if g not in b]
        out.append(('' if sets else '(/home/user/tpl not restored) ') + f"Groups: {len(ready)} ready ({', '.join(ready) or '-'}), {len(b)} resting" + ''.join(f'; {g} free {d:%a %-d %b}' for g, d in sorted(b.items())))
        posted = len(glob.glob(os.path.join(HERE, 'runs', '*', 'posted.md')))
        out.append(f'Stats: {posted} reels posted · {len(sets)} template sets')
    else: out.append(f"Library: {len(sets)} template sets{'' if sets else ' (or /home/user/tpl not restored)'}")
    return '\n'.join(out)
def board(kind, run):
    s = load(kind, run); L = STEPS[kind]; st = s.get('step', L[0]); cur = len(L) if st == 'done' else L.index(st)
    when = {k: t for k, t in s.get('history', [])}
    rows = ''.join(f"<li class={'d' if i < cur else 'c' if i == cur else 't'}><b>{html.escape(n)}</b><span>{when.get(n, '')}</span></li>" for i, n in enumerate(L))
    wait = f"<p class=w>Waiting on you: {html.escape(s['wait'])}</p>" if s.get('wait') else ''
    page = f"""<!DOCTYPE html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>{html.escape(run)}</title>
<style>body{{font:15px system-ui;background:#0e0e10;color:#eee;max-width:480px;margin:24px auto;padding:0 16px}}h1{{font-size:20px}}ol{{list-style:none;padding:0}}
li{{display:flex;justify-content:space-between;padding:10px 12px;margin:6px 0;border-radius:8px;background:#1b1b1f}}li span{{color:#888;font-size:12px}}
.d b:before{{content:'✅ '}}.c{{outline:2px solid #fb4c2f}}.c b:before{{content:'▶ '}}.t{{opacity:.45}}.w{{background:#fb4c2f22;padding:10px;border-radius:8px}}</style>
<h1>/{kind} · {html.escape(run)}</h1><p>{html.escape(bar(kind, run))}</p>{wait}<ol>{rows}</ol>"""
    p = os.path.join(rdir(kind, run), 'board.html'); open(p, 'w').write(page); return p
if __name__ == '__main__':
    a = sys.argv[1:]
    if len(a) < 2 or a[0] not in ('set', 'bar', 'home', 'board') or a[1] not in STEPS: sys.exit(__doc__)
    if a[0] == 'set': put(a[1], a[2], a[3], ' '.join(a[4:])); print(bar(a[1], a[2]))
    elif a[0] == 'bar': print(bar(a[1], a[2]))
    elif a[0] == 'home': print(home(a[1]))
    else: print(board(a[1], a[2]))
