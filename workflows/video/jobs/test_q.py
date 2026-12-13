import json, os, tempfile, unittest
from datetime import datetime, timedelta, timezone
from jobs.q import Queue

T = '2026-12-13T12:00:00.000Z'
def ago(m): return (datetime(2026, 12, 13, 12, tzinfo=timezone.utc) - timedelta(minutes=m)).strftime('%Y-%m-%dT%H:%M:%S.000Z')
def job(i, **k):
    j = {'id': i, 'kind': 'rescene', 'set': {'id': i, 'name': i}, 'status': 'queued', 'round': 0, 'step': '', 'created': T, 'previews': [], 'pending_notes': [], 'rounds': [], 'log': [], 'want': 'round'}
    j.update(k); return j

class Q(unittest.TestCase):
    def mk(self, jobs):
        d = tempfile.mkdtemp(); p = os.path.join(d, 'queue.json'); json.dump(jobs, open(p, 'w'))
        return Queue(p, git=False, upload=lambda f, path: 'https://blob.test/' + path), d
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

if __name__ == '__main__': unittest.main()
