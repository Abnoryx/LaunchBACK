"""Queue helper for the scheduled runner session (RUNNER.md). Reads/writes jobs/queue.json; every write = one commit pushed to main.
usage (from workflows/video):
  python3 -m jobs.q claim                         -> prints the job to run (JSON) and marks it running, or {} if none
  python3 -m jobs.q beat <id> "<step>"            -> heartbeat + step + log line (every step, at least every 30 min)
  python3 -m jobs.q ask <id> "<question>"         -> needs_you (a rule stop point); end the session after
  python3 -m jobs.q pins <id> <out_dir>           -> <out_dir>/pins/reel.json for edit_room/resolve_pins.py (the notes of this round)
  python3 -m jobs.q preview <id> <round> <dir>    -> uploads <dir>/sNN.mp4 + reel.mp4 to Vercel Blob, reads <dir>/summary.md, status review
  python3 -m jobs.q done <id> "<summary>" | fail <id> "<why>"
  python3 -m jobs.q posts                         -> claims every queued post request (jobs/post_requests.json): prints them, marks them running
  python3 -m jobs.q post-done <id> "<result>" | post-fail <id> "<why>"   -> closes one post request (do the Metricool step first)
Post requests are their own lane: never blocked by a running rescene. Same claim rule as site/lib/jobs.ts `claimable`: nothing while another job runs with a heartbeat under 3 h; a stale one is taken back."""
import json, os, re, subprocess, sys, urllib.request, glob
from datetime import datetime, timezone

VID = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STALE_S = 3 * 3600
def now(): return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z')
def ts(s): return datetime.fromisoformat(s.replace('Z', '+00:00')).timestamp()

class Queue:
    def __init__(s, path=None, git=True, upload=None):
        s.path = path or os.path.join(VID, 'jobs/queue.json'); s.git = git; s.upload = upload or blob_put
    def sh(s, *a):
        return subprocess.run(a, cwd=os.path.dirname(s.path), check=True, capture_output=True, text=True).stdout
    def load(s):
        if s.git: s.sh('git', 'fetch', '-q', 'origin', 'main'); s.sh('git', 'merge', '-q', '--no-edit', 'origin/main')
        return json.load(open(s.path))
    def save(s, q, msg):
        open(s.path, 'w').write(json.dumps(q, indent=1, ensure_ascii=False) + '\n')
        if not s.git: return
        s.sh('git', 'add', s.path); s.sh('git', 'commit', '-q', '-m', f'jobs: {msg}')
        for _ in range(3):
            try: s.sh('git', 'push', '-q', 'origin', 'HEAD:main'); return
            except subprocess.CalledProcessError: s.sh('git', 'fetch', '-q', 'origin', 'main'); s.sh('git', 'merge', '-q', '--no-edit', 'origin/main')
        raise RuntimeError('push to main failed 3 times')
    def edit(s, jid, f, msg):
        q = s.load(); j = next((x for x in q if x['id'] == jid), None)
        if not j: raise SystemExit(f'no job {jid}')
        f(j); s.save(q, f'{jid} {msg}'); return j

    def claim(s, t=None):
        t = t or now(); q = s.load(); run = [j for j in q if j['status'] == 'running']
        if any(ts(t) - ts(j.get('heartbeat') or '1970-01-01T00:00:00Z') < STALE_S for j in run): return {}
        if run: j = run[0]; j['log'].append(f'{t} restarted after a lost session')
        else:
            qd = sorted((j for j in q if j['status'] == 'queued'), key=lambda j: j['created'])
            if not qd: return {}
            j = qd[0]
        j.update(status='running', heartbeat=t, step='claimed'); j['log'].append(f'{t} claimed by runner')
        s.save(q, f"{j['id']} claim"); return j
    def beat(s, jid, step):
        t = now(); return s.edit(jid, lambda j: (j.update(heartbeat=t, step=step), j['log'].append(f'{t} {step}')), 'beat')
    def ask(s, jid, question):
        t = now(); return s.edit(jid, lambda j: (j.update(status='needs_you', question=question, answer=None, step='waiting for you'), j['log'].append(f'{t} asked: {question}')), 'ask')
    def pins(s, jid, out):
        j = next(x for x in s.load() if x['id'] == jid); starts, acc = {}, 0.0
        for p in j.get('previews', []): starts[p['scene']] = acc; acc += p['dur']
        metas = {p['scene']: (p.get('meta') or {}) for p in j.get('previews', [])}
        def element(p, ref):   # a tapped element, as hitmaps.py described it (comp, layer index, precomp path) - no guessing needed
            L = next((l for l in metas.get(p['scene'], {}).get('layers', []) if l['id'] == (ref or {}).get('id')), None)
            return {k: L[k] for k in ('comp', 'i', 'name', 'path', 'text') if k in L} if L else None
        pins = []
        for p in j['pending_notes']:
            els = [e for e in (element(p, r) for r in (p.get('layers') or [p.get('layer')])) if e]   # a grouped note: one change for all of them
            el = els[0] if els else None
            pin = {'id': p['id'], 'n': p.get('n'), 't': round(p['t'] + starts.get(p['scene'], 0.0), 3), 'x': p['x'], 'y': p['y'], 'note': p['note'], 'target': p['scene'],
                   'mode': 'precise' if el else ('auto' if p['mode'] == 'element' else p['mode'])}
            if el: pin['element'] = el
            if len(els) > 1: pin['elements'] = els
            for k in ('lasso', 'bbox'):
                if p.get(k): pin[k] = p[k]
            pins.append(pin)
        if j.get('prompt'): open(os.path.join(out, 'prompt.txt'), 'w').write(j['prompt'] + '\n')
        os.makedirs(os.path.join(out, 'pins'), exist_ok=True); json.dump(pins, open(os.path.join(out, 'pins/reel.json'), 'w'), indent=1); return pins
    def preview(s, jid, rnd, d):
        files = sorted(f for f in glob.glob(os.path.join(d, 's[0-9]*.mp4')) if re.fullmatch(r's\d+\.mp4', os.path.basename(f))); reel = os.path.join(d, 'reel.mp4')
        if not files or not os.path.exists(reel): raise SystemExit(f'{d} needs sNN.mp4 clips and reel.mp4')
        summary = open(os.path.join(d, 'summary.md')).read().strip() if os.path.exists(os.path.join(d, 'summary.md')) else ''
        q = s.load(); j = next(x for x in q if x['id'] == jid); base = f"rescene/{j['set']['id']}/r{rnd}"
        def one(f):
            sid = os.path.basename(f)[:-4]; e = {'scene': sid, 'url': s.upload(f, f'{base}/{sid}.mp4'), 'dur': duration(f)}
            hp, hj = os.path.join(d, sid + '.hit.png'), os.path.join(d, sid + '.hit.json')   # element map from edit_room/hitmaps.py
            if os.path.exists(hp) and os.path.exists(hj): e['hit'] = s.upload(hp, f'{base}/{sid}.hit.png', 'image/png'); e['meta'] = json.load(open(hj))
            return e
        prev = [one(f) for f in files]
        t = now(); j.update(previews=prev, reel=s.upload(reel, f'{base}/reel.mp4'), round=int(rnd), summary=summary, status='review', step=f'round {rnd} ready', heartbeat=t)
        j['rounds'].append({'round': int(rnd), 'notes': j['pending_notes'], 'summary': summary}); j['pending_notes'] = []; j['log'].append(f'{t} round {rnd} preview ready')
        s.save(q, f'{jid} round {rnd} preview'); return j
    def end(s, jid, status, text):
        t = now(); return s.edit(jid, lambda j: (j.update(status=status, step=text), j['log'].append(f'{t} {status}: {text}')), status)

class Posts(Queue):
    """jobs/post_requests.json: what the app asked to post / move / delete (site/lib/posts.ts). The runner does each through Metricool."""
    def __init__(s, path=None, git=True): super().__init__(path or os.path.join(VID, 'jobs/post_requests.json'), git)
    def claim_all(s, t=None):
        t = t or now(); q = s.load(); todo = [r for r in q if r['status'] == 'queued']
        if not todo: return []
        for r in todo: r['status'] = 'running'; r['log'].append(f'{t} claimed by runner')
        s.save(q, 'post requests claimed'); return todo
    def close(s, rid, status, result):
        t = now(); q = s.load(); r = next((x for x in q if x['id'] == rid), None)
        if not r: raise SystemExit(f'no post request {rid}')
        r.update(status=status, result=result); r['log'].append(f'{t} {status}: {result}'); s.save(q, f'{rid} {status}'); return r


def duration(f):
    try: return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True, check=True).stdout.strip())
    except Exception: return 0.0
def blob_put(f, path, ctype='video/mp4'):
    """Vercel Blob upload (random suffix in the URL). Token: the cloud environment's network secret for blob.vercel-storage.com
    (the proxy puts it in the Authorization header), or env BLOB_READ_WRITE_TOKEN elsewhere."""
    tok = os.environ.get('BLOB_READ_WRITE_TOKEN', 'vercel_blob_rw_proxy_injects_real_token')
    r = urllib.request.Request(f'https://blob.vercel-storage.com/{path}', data=open(f, 'rb').read(), method='PUT',
        headers={'authorization': f'Bearer {tok}', 'x-api-version': '7', 'x-add-random-suffix': '1', 'x-content-type': ctype})
    return json.loads(urllib.request.urlopen(r, timeout=600).read())['url']

if __name__ == '__main__':
    a = sys.argv[1:]; Q = Queue(); cmd = a[0] if a else ''
    out = {'claim': lambda: Q.claim(), 'beat': lambda: Q.beat(a[1], a[2]), 'ask': lambda: Q.ask(a[1], a[2]), 'pins': lambda: Q.pins(a[1], a[2]),
           'preview': lambda: Q.preview(a[1], a[2], a[3]), 'done': lambda: Q.end(a[1], 'done', a[2]), 'fail': lambda: Q.end(a[1], 'failed', a[2]),
           'posts': lambda: Posts().claim_all(), 'post-done': lambda: Posts().close(a[1], 'done', a[2]), 'post-fail': lambda: Posts().close(a[1], 'failed', a[2])}.get(cmd)
    if not out: sys.exit(__doc__)
    print(json.dumps(out(), indent=1))
