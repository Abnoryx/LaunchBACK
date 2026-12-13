import { test } from 'node:test'
import assert from 'node:assert/strict'
import { latestScript, nextTake, takes, setAudio } from './audio.ts'

test('latest script and take names', () => {
  assert.equal(latestScript(['script.txt', 'script_v3.txt', 'script_v2.txt', 'x.txt']), 'script_v3.txt')
  assert.equal(latestScript(['script.txt']), 'script.txt'); assert.equal(latestScript(['brief.json']), null)
  assert.deepEqual(takes(['take2.mp3', 'take.mp3', 'take10.mp3', 'take4_nathaniel.mp3', 'vo.wav']), ['take.mp3', 'take2.mp3', 'take4_nathaniel.mp3', 'take10.mp3'])
  assert.equal(nextTake([], 'mp3'), 'take.mp3'); assert.equal(nextTake(['take.mp3', 'take4_nathaniel.mp3'], 'm4a'), 'take5.m4a')
})
test('setAudio validates and toggles likes', () => {
  const f = ['take.mp3'], s = ['a/b.mp3']
  let a = setAudio({}, { take: 'take.mp3', music: 'subtle', sfx: 'auto', music_note: 'soft piano' }, f, s)
  assert.deepEqual(a, { take: 'take.mp3', music: 'subtle', sfx: 'auto', music_note: 'soft piano' })
  a = setAudio(a, { like: 'a/b.mp3' }, f, s); assert.deepEqual(a.sfx_like, ['a/b.mp3']); assert.deepEqual(setAudio(a, { like: 'a/b.mp3' }, f, s).sfx_like, [])
  assert.throws(() => setAudio(a, { take: 'nope.mp3' }, f, s), /No such take/); assert.throws(() => setAudio(a, { music: 'loud' }, f, s), /Unknown music/)
  assert.throws(() => setAudio(a, { like: '../../x' }, f, s), /No such sound/)
})
