import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseBank, parseCalendar, setBankStatus, schedule, applyPosts } from './planner.ts'

const root = new URL('../../', import.meta.url)
const read = (p: string) => readFileSync(new URL(p, root), 'utf8')
const BANK = read('content/ideas/bank.md')
const C1 = read('content/calendar/cycle-01_2026-12-07.md'), C2 = read('content/calendar/cycle-02_2027-01-06.md')
const RUNS = ['michelin_gen', 'forty_hours_sells', 'monkey_jar', 'wrong_views', 'free_value']
const TODAY = '2026-12-12'
const PICKED = setBankStatus(BANK, 'I-010', 'picked (Mon 21 Dec)')   // as if the user picked I-010 for Mon 21 Dec

test('parses bank', () => {
  const b = parseBank(BANK), get = (id: string) => b.find(i => i.id === id)!
  assert.ok(b.length >= 30)
  assert.deepEqual([get('I-004').status, get('I-004').stage, get('I-004').type], ['new', 'MOFU', 'Reel'])
  assert.equal(get('I-004').hook, "Praise doesn't pay. Questions do.")
  assert.equal(get('I-009').status, 'parked')
  assert.equal(get('I-010').status, 'new')   // suggested only: the user has not picked it
  assert.equal(get('I-023').status, 'picked')
})

test('parses messy cycle-1 rows', () => {
  const s = parseCalendar(C1, 'c1.md', RUNS, parseBank(BANK), TODAY)
  assert.equal(s.length, 13)
  assert.ok(!s.some(x => x.key.includes('Fri 11')))
  const mon7 = s[0]
  assert.deepEqual([mon7.at, mon7.status, mon7.run], ['2026-12-07T18:00', 'posted', 'michelin_gen'])
  assert.equal(s.find(x => x.key.includes('Wed 16 Dec'))!.status, 'building')
  assert.equal(s.find(x => x.key.includes('Mon 14 Dec'))!.status, 'scheduled')
  assert.equal(s.find(x => x.key.includes('Thu 17 Dec'))!.type, 'Carousel')
})

test('links only user-picked ideas by date', () => {
  const at = (bank: string) => parseCalendar(C1, 'c1.md', RUNS, parseBank(bank), TODAY).find(x => x.key.includes('Mon 21 Dec'))!
  assert.deepEqual([at(BANK).idea, at(BANK).status], ['', 'open'])   // I-010 is only suggested for Mon 21 Dec
  assert.deepEqual([at(PICKED).idea, at(PICKED).status], ['I-010', 'planned'])
})

test('posts.json wins over the calendar', () => {
  const s = parseCalendar(C1, 'c1.md', RUNS, parseBank(BANK), TODAY)
  const out = applyPosts(s, [{ at: '2026-12-16T12:30', status: 'scheduled' }, { at: '2026-12-07T14:00', status: 'posted' }])
  const st = (k: string) => out.find(x => x.key.includes(k))!.status
  assert.equal(st('Wed 16 Dec'), 'scheduled')          // calendar said building
  assert.equal(st('Mon 14 Dec'), 'planned')            // calendar said scheduled, posts.json has nothing that day
  assert.deepEqual([st('Mon 7 Dec'), out.find(x => x.key.includes('Mon 7 Dec'))!.at], ['posted', '2026-12-07T14:00'])   // the post's real time wins (calendar said 6 pm)
  assert.equal(st('Thu 17 Dec'), s.find(x => x.key.includes('Thu 17 Dec'))!.status)
  assert.deepEqual(applyPosts(s, null), s)              // posts never synced: calendar as is
})

test('year rollover', () => {
  const s = parseCalendar(C1, 'c1.md', RUNS, parseBank(BANK), TODAY)
  assert.equal(s.find(x => x.key.includes('Mon 4 Jan'))!.at, '2027-01-04T14:00')
  const c2 = parseCalendar(C2, 'c2.md', RUNS, parseBank(BANK), TODAY)
  assert.equal(c2.length, 14)
  assert.deepEqual([c2[1].at, c2[1].status, c2[1].stage], ['2027-01-07T12:30', 'open', 'BOFU'])
})

test('schedule moves idea', () => {
  const ideas = parseBank(PICKED)
  const slots = [...parseCalendar(C1, 'c1.md', RUNS, ideas, TODAY), ...parseCalendar(C2, 'c2.md', RUNS, ideas, TODAY)]
  const thu7 = slots.find(x => x.key.includes('Thu 7 Jan'))!, i10 = ideas.find(i => i.id === 'I-010')!
  const out = schedule({ 'c1.md': C1, 'c2.md': C2 }, PICKED, thu7, i10, slots)
  const re = [...parseCalendar(out.files['c1.md'], 'c1.md', RUNS, parseBank(out.bank), TODAY), ...parseCalendar(out.files['c2.md'], 'c2.md', RUNS, parseBank(out.bank), TODAY)]
  assert.deepEqual([re.find(x => x.key.includes('Thu 7 Jan'))!.idea, re.find(x => x.key.includes('Thu 7 Jan'))!.status], ['I-010', 'planned'])
  assert.deepEqual([re.find(x => x.key.includes('Mon 21 Dec'))!.idea, re.find(x => x.key.includes('Mon 21 Dec'))!.status], ['', 'open'])
  assert.match(out.bank, /\| I-010 \|[^\n]*\| picked \(Thu 7 Jan\) \|/)
  assert.match(out.files['c2.md'], /\| Thu 7 Jan 12:30 pm \| BOFU \| Reel \| I-010 "What happens when you DM BUILD" \|[^\n]*\| picked \|/)
})

test('setBankStatus keeps other bytes', () => {
  const out = setBankStatus(BANK, 'I-004', 'saved')
  assert.equal(out.length, BANK.length + 'saved'.length - 'new'.length)
  assert.equal(parseBank(out).find(i => i.id === 'I-004')!.status, 'parked')
  assert.equal(out.split('\n').filter((l, k) => l !== BANK.split('\n')[k]).length, 1)
})
test('suggested ideas keep their proposed slot and details', () => {
  const md = '| I-009 | BOFU | Reel | "Hook" | the message | DM BUILD | @x 40x | suggested (proposed Thu 24 Dec, optional) | 2026-12-11 / W51 |'
  const [i] = parseBank(md)
  assert.equal(i.status, 'new'); assert.equal(i.proposed, 'Thu 24 Dec'); assert.equal(i.message, 'the message'); assert.equal(i.evidence, '@x 40x')
  assert.equal(parseBank(md.replace(/suggested \(proposed Thu 24 Dec, optional\)/, 'new'))[0].proposed, undefined)
})
