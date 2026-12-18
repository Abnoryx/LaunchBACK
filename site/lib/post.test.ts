import { test } from 'node:test'
import assert from 'node:assert/strict'
import { etIso, nextSlots, parseCaption, label } from './post.ts'

const cap = (tags: string, first = '## First comment\nHi?') => `# x\n\n## Caption\nHook line.\n\nBody.\n\n${tags}\n\n${first}\n`

test('etIso uses EST in winter, EDT in spring', () => {
  assert.equal(etIso('2026-12-16', '12:30'), '2026-12-16T12:30:00-05:00')
  assert.equal(etIso('2027-03-15', '14:00'), '2027-03-15T14:00:00-04:00')
})
test('nextSlots skips taken Mon/Wed/Thu slots', () => {
  assert.deepEqual(nextSlots('2026-12-13T10:00:00-05:00', ['2026-12-14T14:00:00-05:00', '2026-12-16T12:30:00-05:00'], 2),
    ['2026-12-17T12:30:00-05:00', '2026-12-21T14:00:00-05:00'])
})
test('parseCaption flags 6 hashtags and a missing first comment', () => {
  assert.match(parseCaption(cap('#a #b #c #d #e #f')).error!, /hashtag/)
  assert.match(parseCaption(cap('#a #b', '')).error!, /First comment/)
  const ok = parseCaption(cap('#a #b #c'))
  assert.equal(ok.error, undefined); assert.equal(ok.tags, 3); assert.equal(ok.firstComment, 'Hi?'); assert.match(ok.caption, /^Hook line\./)
})
test('label reads weekday date time ET', () => {
  assert.equal(label('2026-12-16T12:30:00-05:00'), 'Wed 16 Dec, 12:30 pm ET')
  assert.equal(label('2026-12-14T14:00:00-05:00'), 'Mon 14 Dec, 2:00 pm ET')
})
