import json, os, tempfile, unittest
from datetime import datetime, timedelta, timezone
from jobs.q import Queue, Posts

T = '2026-12-13T12:00:00.000Z'
def ago(m): return (datetime(2026, 12, 13, 12, tzinfo=timezone.utc) - timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
def job(i, **k):
    j = {'id': i, 'kind': 'rescene', 'set': {'id': i, 'name': i}, 'status': 'queued', 'round': 0, 'step': '', 'created': T, 'previews': [], 'pending_notes': [], 'rounds': [], 'log': [], 'want': 'round'}
    j.update(k); return j

class Q(unittest.TestCase):
    def mk(self, jobs):
        d = tempfile.mkdtemp(); p = os.path.join(d, 'queue.json'); json.dump(jobs, open(p, 'w'))
        return Queue(p, git=False, upload=lambda f, path, ct='video/mp4': 'https://blob.test/' + path), d
    def test_empty(self): self.assertEqual(self.mk([])[0].claim(T), {})
    def test_claim_twice(self):
        q, _ = self.mk([job('a'), job('b')]); self.assertEqual(q.claim(T)['id'], 'a'); self.assertEqual(q.claim(T), {})
    def test_stale_taken_back(self):
        q, _ = self.mk([job('a', status='running', heartbeat=ago(240)), job('b')]); j = q.claim(T)
        self.assertEqual(j['id'], 'a'); self.assertIn('restarted', j['log'][-2])
    def test_preview_and_pins(self):
        pin = {'id': 'p1', 'scene': 's02', 't': 0.5, 'x': .5, 'y': .25, 'mode': 'precise', 'note': 'bigger'}
        q, d = self.mk([job('a', status='running', pending_notes=[pin], previews=[{'scene': 's01', 'url': 'u', 'dur': 2.0}, {'scene': 's02', 'url': 'u', 'dur': 3.0}])])
        p = q.pins('a', d)[0]; self.assertEqual((p['t'], p['mode'], p['target']), (2.5, 'precise', 's02'))
        self.assertTrue(os.path.exists(os.path.join(d, 'pins/reel.json')))
        for n in ('s01', 's02', 'reel'): open(os.path.join(d, n + '.mp4'), 'wb').write(b'x')
        open(os.path.join(d, 'summary.md'), 'w').write('| s01 | 0.84 |')
        j = q.preview('a', 2, d)
        self.assertEqual(j['status'], 'review'); self.assertEqual(j['pending_notes'], []); self.assertEqual(j['rounds'][-1]['notes'][0]['id'], 'p1')
        self.assertEqual(j['reel'], 'https://blob.test/rescene/a/r2/reel.mp4'); self.assertEqual([x['scene'] for x in j['previews']], ['s01', 's02'])
    def test_element_pins_and_hitmaps(self):
        meta = {'fps': 10, 'w': 4, 'h': 7, 'frames': 1, 'layers': [{'k': 1, 'id': 'L1', 'i': 8, 'name': 'Greatness', 'comp': 'scene 2', 'path': [['11 th reel', 1]], 'text': 'Greatness'}]}
        pin = {'id': 'p1', 'n': 1, 'scene': 's01', 't': 1.2, 'x': .5, 'y': .3, 'mode': 'element', 'layer': {'id': 'L1', 'i': 8, 'name': 'Greatness'}, 'lasso': [[.1, .1], [.2, .2], [.1, .3]], 'note': 'glow pink'}
        q, d = self.mk([job('a', status='running', pending_notes=[pin], prompt='1. Greatness (L1) in s01 at 1.20s: "glow pink"', previews=[{'scene': 's01', 'url': 'u', 'dur': 2.0, 'meta': meta}])])
        p = q.pins('a', d)[0]
        self.assertEqual(p['element'], {'comp': 'scene 2', 'i': 8, 'name': 'Greatness', 'path': [['11 th reel', 1]], 'text': 'Greatness'})
        self.assertEqual(p['mode'], 'precise'); self.assertEqual(len(p['lasso']), 3); self.assertNotIn('elements', p)
        Q = json.load(open(q.path)); Q[0]['previews'][0]['meta']['layers'].append({'k': 2, 'id': 'L2', 'i': 9, 'name': 'Logo', 'comp': 'scene 2', 'path': []})
        Q[0]['pending_notes'][0]['layers'] = [{'id': 'L1', 'i': 8, 'name': 'Greatness'}, {'id': 'L2', 'i': 9, 'name': 'Logo'}]; json.dump(Q, open(q.path, 'w'))
        self.assertEqual([e['name'] for e in q.pins('a', d)[0]['elements']], ['Greatness', 'Logo']); self.assertIn('glow pink', open(os.path.join(d, 'prompt.txt')).read())
        for n in ('s01', 'reel'): open(os.path.join(d, n + '.mp4'), 'wb').write(b'x')
        open(os.path.join(d, 's01.hit.png'), 'wb').write(b'x'); json.dump(meta, open(os.path.join(d, 's01.hit.json'), 'w'))
        e = q.preview('a', 2, d)['previews'][0]
        self.assertEqual(e['hit'], 'https://blob.test/rescene/a/r2/s01.hit.png'); self.assertEqual(e['meta']['layers'][0]['id'], 'L1')



class P(unittest.TestCase):
    def test_posts_lane(self):
        d = tempfile.mkdtemp(); p = os.path.join(d, 'post_requests.json')
        json.dump([{'id': 'a', 'status': 'queued', 'log': []}, {'id': 'b', 'status': 'done', 'log': []}], open(p, 'w'))
        q = Posts(p, git=False); self.assertEqual([r['id'] for r in q.claim_all(T)], ['a']); self.assertEqual(q.claim_all(T), [])
        q.close('a', 'done', 'metricool 123'); self.assertEqual(json.load(open(p))[0]['status'], 'done')


if __name__ == '__main__': unittest.main()
