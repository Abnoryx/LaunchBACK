"""Back up / restore /home/user/tpl (the bought templates: fonts, reels, zips, analysis notes) as a PRIVATE Kaggle
dataset (<user>/launchback-tpl). Not in git on purpose (licence: use, not redistribution).
usage: python3 -m kgl.tpl_backup backup [--force]    (refuses unless this container restored first - a backup REPLACES the latest version; --force for a deliberate fresh start; fonts, reels, zips, previews, an/ + lib/ notes and dumps; plus lib/*/render_footage; skips regenerable x/, lib/*/assets, frames)
       python3 -m kgl.tpl_backup restore    (downloads and unpacks into /home/user/tpl)"""
import os, shutil, sys, tarfile, time, urllib.request
from .run import API, AUTH, call, user

TPL, SLUG = '/home/user/tpl', 'launchback-tpl'
KEEP_EXT = ('.md', '.json', '.tsv', '.py', '.txt')


def backup():
    if not os.path.exists(f'{TPL}/.restored') and '--force' not in sys.argv:
        sys.exit('refusing: this container never ran `kgl.tpl_backup restore`, so a backup would replace the full Kaggle copy with a partial one. Restore first (or --force).')
    owner = user(); tgz = '/tmp/launchback_tpl.tgz'
    with tarfile.open(tgz, 'w:gz') as t:
        for d in ('fonts', 'reels', 'zips', 'previews'):   # previews: /gen's renders of the bought scenes
            if os.path.isdir(f'{TPL}/{d}'): t.add(f'{TPL}/{d}', arcname=d)
        for d in sorted(os.listdir(f'{TPL}/lib')) if os.path.isdir(f'{TPL}/lib') else []:   # footage the renders read
            rf = f'{TPL}/lib/{d}/render_footage'                                       # (no harvest step needed)
            if os.path.isdir(rf): t.add(rf, arcname=os.path.relpath(rf, TPL))
        for root, _, files in [*os.walk(f'{TPL}/an'), *((r, _, f) for r, _, f in os.walk(f'{TPL}/lib') if '/assets' not in r)]:
            for f in files:
                if f.endswith(KEEP_EXT): p = os.path.join(root, f); t.add(p, arcname=os.path.relpath(p, TPL))
    n = os.path.getsize(tgz); print('archive', n // 2**20, 'MB', flush=True)
    b = call('POST', '/blobs/upload', dict(type='DATASET', name='tpl.tgz', contentLength=n, lastModifiedEpochSeconds=int(time.time())))
    with open(tgz, 'rb') as fh:
        req = urllib.request.Request(b['createUrl'], data=fh, method='PUT',
                                     headers={'Content-Type': 'application/octet-stream', 'Content-Length': str(n)})
        urllib.request.urlopen(req, timeout=3600).read()
    files = [dict(token=b['token'])]
    try: r = call('POST', f'/datasets/create/version/{owner}/{SLUG}', dict(versionNotes='backup', files=files))
    except urllib.error.HTTPError: r = None
    if not r or r.get('error'):
        r = call('POST', '/datasets/create/new', dict(ownerSlug=owner, slug=SLUG, title=SLUG, licenseName='unknown', isPrivate=True, files=files))
    print(r.get('error') or f'backed up -> {owner}/{SLUG} (private)'); os.remove(tgz)


def restore():
    owner = user()
    # the file itself, not the whole dataset: over 2 GB Kaggle makes no zip of a dataset (404 "No gcs url found")
    req = urllib.request.Request(f'{API}/datasets/download/{owner}/{SLUG}/tpl.tgz', headers={'Authorization': AUTH}); tgz = '/tmp/launchback_tpl.tgz'
    with urllib.request.urlopen(req, timeout=300) as r, open(tgz, 'wb') as fh:
        n = int(r.headers['Content-Length']); shutil.copyfileobj(r, fh, 2**22)
    if os.path.getsize(tgz) != n: sys.exit(f'download cut off: {os.path.getsize(tgz)} of {n} bytes, run it again')
    os.makedirs(TPL, exist_ok=True)
    with tarfile.open(tgz) as t: t.extractall(TPL)
    os.remove(tgz)
    open(f'{TPL}/.restored', 'w').write(time.strftime('%Y-%m-%d %H:%M'))   # backup() checks this
    print('restored ->', TPL, os.listdir(TPL))


if __name__ == '__main__':
    {'backup': backup, 'restore': restore}[sys.argv[1]]()
