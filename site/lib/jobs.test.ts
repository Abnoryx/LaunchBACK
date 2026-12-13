import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addRescene, addNotes, answer, approveFinal, claimable, removeDemo, type Job, type Pin } from './jobs.ts'

const T = '2026-12-13T12:00:00Z', set = { id: 'biz', name: 'Biz' }
const pin = (id: string): Pin => ({ id, scene: 's01', t: 1, x: .5, y: .25, mode: 'precise', note: 'n' })
const at = (q: Job[], patch: Partial<Job>) => q.map(j => ({ ...j, ...patch }))
const ago = (min: number) => new Date(Date.parse(T) - min * 6e4).toISOString()

test('addRescene: one unfinished job per set', () => {
  const q = addRescene([], set, T)
  assert.equal(q[0].id, 'rs-biz-20261213'); assert.equal(q[0].status, 'queued'); assert.equal(q[0].round, 0)
  assert.throws(() => addRescene(q, set, T), /already queued/)
  assert.equal(addRescene(at(q, { status: 'done' }), set, '2026-12-20T00:00:00Z').length, 2)
})
test('addNotes: running job keeps running, notes pile up', () => {
  let q = at(addRescene([], set, T), { status: 'running' })
  q = addNotes(addNotes(q, q[0].id, [pin('a')], T), q[0].id, [pin('b')], T)
  assert.equal(q[0].status, 'running'); assert.equal(q[0].pending_notes.length, 2)
})
test('addNotes: review job re-queues a round', () => {
  const q0 = at(addRescene([], set, T), { status: 'review' }), q = addNotes(q0, q0[0].id, [pin('a')], T)
  assert.equal(q[0].status, 'queued'); assert.equal(q[0].want, 'round')
  assert.throws(() => addNotes(at(q0, { status: 'done' }), q0[0].id, [pin('a')], T))
})
test('claimable: fresh heartbeat blocks, stale one is taken back', () => {
  const a = at(addRescene([], set, T), { status: 'running', heartbeat: ago(10) })
  const q = addRescene(a, { id: 'brands', name: 'Brands' }, T)
  assert.equal(claimable(q, T), null)
  assert.equal(claimable(at(a, { heartbeat: ago(240) }), T)!.id, a[0].id)
  assert.equal(claimable(addRescene([], set, T), T)!.status, 'queued')
})
test('answer and final', () => {
  const q = at(addRescene([], set, T), { status: 'needs_you', question: 'q?' })
  const r = answer(q, q[0].id, 'yes', T); assert.equal(r[0].status, 'queued'); assert.equal(r[0].answer, 'yes')
  assert.throws(() => approveFinal(addRescene([], set, T), q[0].id, T))
  const f = approveFinal(at(q, { status: 'review' }), q[0].id, T); assert.equal(f[0].want, 'final'); assert.equal(f[0].status, 'queued')
})
test('demo job: notes recorded, never queued, no full-res, removable', () => {
  const q0 = at(addRescene([], set, T), { status: 'review', demo: true }), id = q0[0].id
  const q = addNotes(q0, id, [pin('a')], T, '1. x')
  assert.equal(q[0].status, 'review'); assert.equal(q[0].pending_notes.length, 0); assert.equal(q[0].rounds.length, 1); assert.equal(claimable(q, T), null)
  assert.throws(() => approveFinal(q, id, T), /Test job/); assert.equal(removeDemo(q, id).length, 0)
  assert.throws(() => removeDemo(at(q, { demo: false }), id), /Only a test job/)
})
