import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addRequest, takenTimes, monthCount, type PostRec } from './posts.ts'

const T = '2026-12-18T12:00:00Z', at = '2026-12-21T19:00:00Z'
const p = (id: string, a: string, status: PostRec['status'] = 'scheduled'): PostRec => ({ id, at: a, status, network: 'instagram', source: 'metricool' })

test('addRequest: create needs a video and a future time; no duplicate while open', () => {
  assert.throws(() => addRequest([], { action: 'create', run: 'r', at }, T), /No uploaded video/)
  assert.throws(() => addRequest([], { action: 'create', run: 'r', url: 'https://x/a.mp4', at: '2026-12-01T00:00:00Z' }, T), /future/)
  const q = addRequest([], { action: 'create', run: 'r', url: 'https://x/a.mp4', at }, T)
  assert.equal(q[0].status, 'queued'); assert.match(q[0].id, /^post-r-create-/)
  assert.throws(() => addRequest(q, { action: 'create', run: 'r', url: 'https://x/a.mp4', at }, T), /Already asked/)
  assert.equal(addRequest([{ ...q[0], status: 'done' }], { action: 'create', run: 'r', url: 'https://x/a.mp4', at }, T).length, 2)
})
test('addRequest: move/delete need a post id', () => {
  assert.throws(() => addRequest([], { action: 'delete', run: 'r' }, T), /Post not found/)
  assert.equal(addRequest([], { action: 'delete', run: 'r', postId: 'p1' }, T)[0].action, 'delete')
})
test('takenTimes: pending creates count, a post being moved frees its old time', () => {
  const q = addRequest(addRequest([], { action: 'create', run: 'a', url: 'https://x/a.mp4', at }, T), { action: 'move', run: 'b', postId: 'p1', at: '2026-12-23T17:30:00Z' }, T)
  assert.deepEqual(takenTimes([p('p1', '2026-12-22T17:30:00Z'), p('p2', '2026-12-24T17:30:00Z', 'failed')], q).sort(), [at, '2026-12-23T17:30:00Z'].sort())
})
test('monthCount: ET month, failed posts excluded, pending creates included', () => {
  const q = addRequest([], { action: 'create', run: 'a', url: 'https://x/a.mp4', at }, T)
  assert.equal(monthCount([p('1', '2026-12-02T17:30:00Z'), p('2', '2026-12-03T17:30:00Z', 'failed'), p('3', '2027-01-01T03:00:00Z')], q, T), 3)   // Jan 1 03:00Z = Dec 31 ET
})
