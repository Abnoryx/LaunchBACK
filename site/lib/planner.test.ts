import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseBank, parseCalendar, setBankStatus, schedule } from './planner.ts'

const root = new URL('../../', import.meta.url)
const read = (p: string) => readFileSync(new URL(p, root), 'utf8')
const BANK = read('content/ideas/bank.md')
const C1 = read('content/calendar/cycle-01_2026-12-07.md'), C2 = read('content/calendar/cycle-02_2027-01-06.md')
const RUNS = ['michelin_gen', 'forty_hours_sells', 'monkey_jar', 'wrong_views', 'free_value']
const TODAY = '2026-12-12'

test('parses bank', () => {
  const b = parseBank(BANK), get = (id: string) => b.find(i => i.id === id)!
  assert.ok(b.length >= 30)
  assert.deepEqual([get('I-004').status, get('I-004').stage, get('I-004').type], ['new', 'MOFU', 'Reel'])
  assert.equal(get('I-004').hook, "Praise doesn't pay. Questions do.")
  assert.equal(get('I-009').status, 'parked')
  assert.equal(get('I-010').status, 'picked')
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

test('links idea by date', () => {
  const mon21 = parseCalendar(C1, 'c1.md', RUNS, parseBank(BANK), TODAY).find(x => x.key.includes('Mon 21 Dec'))!
  assert.deepEqual([mon21.idea, mon21.status], ['I-010', 'planned'])
})

test('year rollover', () => {
  const s = parseCalendar(C1, 'c1.md', RUNS, parseBank(BANK), TODAY)
  assert.equal(s.find(x => x.key.includes('Mon 4 Jan'))!.at, '2027-01-04T14:00')
  const c2 = parseCalendar(C2, 'c2.md', RUNS, parseBank(BANK), TODAY)
  assert.equal(c2.length, 14)
  assert.deepEqual([c2[1].at, c2[1].status, c2[1].stage], ['2027-01-07T12:30', 'open', 'BOFU'])
})

test('schedule moves idea', () => {
  const ideas = parseBank(BANK)
  const slots = [...parseCalendar(C1, 'c1.md', RUNS, ideas, TODAY), ...parseCalendar(C2, 'c2.md', RUNS, ideas, TODAY)]
  const thu7 = slots.find(x => x.key.includes('Thu 7 Jan'))!, i10 = ideas.find(i => i.id === 'I-010')!
  const out = schedule({ 'c1.md': C1, 'c2.md': C2 }, BANK, thu7, i10, slots)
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
