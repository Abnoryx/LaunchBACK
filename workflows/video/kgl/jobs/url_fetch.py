# Download files on Kaggle (its own internet) and send them back as job output: for hosts this container can't reach
# (rawpixel, stocksnap, Wikimedia when it rate-limits us). Inputs: fetch.json
#   {"files": [{"name": "x.jpg", "url": "https://..."}],
#    "commons": [{"q": "macaque", "n": 4, "prefix": "vid_macaque", "video": true}]}   # Wikimedia Commons search, free licences only
# Output: the files in OUT plus OUT/fetched.json (name, url, licence, artist, page) for credits. Prelude gives os, sys, subprocess, sh.
import json, time, urllib.parse, urllib.request
cfg = json.load(open('fetch.json'))
UA = {'User-Agent': 'LaunchBackReelFetcher/1.0 (private video research; Kaggle notebook)'}
OK_LIC = ('cc0', 'public domain', 'pd', 'cc by', 'cc-by')   # cc by-sa is accepted too (credit kept), checked below
got = []

def fetch(url, path):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(path, 'wb') as o: o.write(r.read())
            return True
        except Exception as e:
            print('retry', i, url[:90], e, flush=True); time.sleep(5 * (i + 1))
    return False

for f in cfg.get('files', []):
    p = os.path.join(os.environ['OUT'], f['name'])
    if fetch(f['url'], p): got.append(dict(name=f['name'], url=f['url'], **{k: f[k] for k in f if k not in ('name', 'url')}))
    time.sleep(1)

for s in cfg.get('commons', []):
    q = s['q'] + (' filetype:video' if s.get('video') else ' filetype:bitmap')
    api = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(dict(action='query', format='json', generator='search', gsrnamespace=6, gsrlimit=30,
          gsrsearch=q, prop='imageinfo', iiprop='url|size|extmetadata|mime', iiurlwidth=1280))
    try: d = json.load(urllib.request.urlopen(urllib.request.Request(api, headers=UA), timeout=60))
    except Exception as e: print('search failed', q, e); continue
    n = 0
    for pg in sorted(d.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 0)):
        ii = pg['imageinfo'][0]; m = ii.get('extmetadata', {})
        lic = (m.get('LicenseShortName', {}).get('value') or '').lower()
        if not any(lic.startswith(x) for x in OK_LIC): continue
        url = ii['url'] if s.get('video') else ii.get('thumburl', ii['url'])
        ext = urllib.parse.urlparse(url).path.rsplit('.', 1)[-1].lower()   # Commons urls carry ?utm_source=...wikimedia.org
        name = f"{s['prefix']}_{n}.{ext}"
        if fetch(url, os.path.join(os.environ['OUT'], name)):
            got.append(dict(name=name, url=url, title=pg['title'], licence=lic, artist=urllib.parse.unquote(m.get('Artist', {}).get('value', ''))[:200],
                            page='https://commons.wikimedia.org/wiki/' + urllib.parse.quote(pg['title'].replace(' ', '_')), w=ii.get('width'), h=ii.get('height')))
            n += 1
        time.sleep(2)
        if n >= s.get('n', 3): break
json.dump(got, open(os.path.join(os.environ['OUT'], 'fetched.json'), 'w'), indent=1)
print('done', len(got), [g['name'] for g in got])
