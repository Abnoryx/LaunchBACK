// Planner: read and edit the content markdown (idea bank, calendar cycles). Pure functions; edits change only the cells they touch.
export type Stage = 'TOFU' | 'MOFU' | 'BOFU'
export type PIdea = { id: string; stage: Stage; type: string; hook: string; status: 'new' | 'picked' | 'parked' | 'dropped' | 'used'; raw: string
  message: string; cta: string; evidence: string; proposed?: string }   // proposed: the slot the idea skill suggested it for, e.g. "Mon 21 Dec"
export type PSlot = { key: string; file: string; at: string; stage: Stage; type: 'Reel' | 'Carousel'; idea: string; run: string; status: 'posted' | 'scheduled' | 'building' | 'planned' | 'open'; text: string }

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const cells = (line: string) => line.split('|').slice(1, -1).map(c => c.trim())
const clean = (s: string) => s.replace(/\*\*/g, '').trim()
const BANK_STATUS: Record<string, PIdea['status']> = { new: 'new', suggested: 'new', picked: 'picked', saved: 'parked', dropped: 'dropped', used: 'used' }

export function parseBank(md: string): PIdea[] {
  return md.split('\n').filter(l => /^\| I-\d+ \|/.test(l)).map(l => {
    const c = cells(l)
    const prop = /^suggested \(proposed ([^,)]+)/.exec(c[7])?.[1]
    return { id: c[0], stage: c[1] as Stage, type: c[2], hook: c[3].replace(/^"(.*)"$/, '$1'), status: BANK_STATUS[c[7].split(/[\s(]/)[0]] ?? 'new', raw: c[7],
      message: c[4] ?? '', cta: c[5] ?? '', evidence: c[6] ?? '', ...(prop ? { proposed: prop.trim() } : {}) }
  })
}

/** "Mon 21 Dec" from a Date cell like "**Mon 21 Dec 2:00 pm**". */
export const shortDate = (key: string) => clean(key).split(' ').slice(0, 3).join(' ')

export function parseCalendar(md: string, file: string, runs: string[], ideas: PIdea[], today: string): PSlot[] {
  // The heading's first date starts the cycle; its year may only be written on the end date ("6 Jan - 4 Feb 2027").
  const ds = [...md.split('\n')[0].matchAll(/(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?: (\d{4}))?/g)], owner = ds.find(d => d[3])
  if (!ds.length || !owner) return []
  const startMonth = MON.indexOf(ds[0][2]), startYear = +owner[3] - (startMonth > MON.indexOf(owner[2]) ? 1 : 0), out: PSlot[] = []
  for (const line of md.split('\n')) {
    if (!line.startsWith('| ') || line.includes('~~')) continue
    const c = cells(line)
    if (c.length < 7) continue
    const m = /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\d{1,2}) (\w{3}) (\d{1,2}):(\d{2}) (am|pm)/.exec(clean(c[0]))
    if (!m || MON.indexOf(m[3]) < 0) continue
    const mo = MON.indexOf(m[3]), y = startYear + (mo < startMonth ? 1 : 0), h = (+m[4] % 12) + (m[6] === 'pm' ? 12 : 0)
    const at = `${y}-${String(mo + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}T${String(h).padStart(2, '0')}:${m[5]}`
    const ideaCell = clean(c[3]), st = c[6].toLowerCase(), day = shortDate(c[0])
    const run = [...ideaCell.matchAll(/`([^`]+)`/g)].map(x => x[1]).find(r => runs.includes(r)) ?? ''
    const idea = /\bI-\d+\b/.exec(ideaCell)?.[0] ?? (ideas.find(i => i.status === 'picked' && i.raw.includes(day))?.id ?? '')   // only ideas the user picked
    const status: PSlot['status'] = st.includes('scheduled') ? (at.slice(0, 10) < today ? 'posted' : 'scheduled') : st.includes('building') ? 'building' : idea || run ? 'planned' : 'open'
    out.push({ key: c[0], file, at, stage: clean(c[1]) as Stage, type: /carousel/i.test(c[2]) ? 'Carousel' : 'Reel', idea, run, status, text: ideaCell })
  }
  return out
}

export type Post = { at: string; status: 'posted' | 'scheduled' }
/** posts.json (synced from Metricool) is the truth for what is posted or scheduled: a post sets its day's slot (and its real time);
 *  a slot the calendar calls scheduled/posted but posts.json doesn't have falls back to planned/open. null = never synced: calendar as is. */
export function applyPosts(slots: PSlot[], posts: Post[] | null): PSlot[] {
  if (!posts) return slots
  return slots.map(s => {
    const p = posts.find(p => p.at.slice(0, 10) === s.at.slice(0, 10))
    if (p) return { ...s, at: p.at, status: p.status }
    return s.status === 'posted' || s.status === 'scheduled' ? { ...s, status: s.idea || s.run ? 'planned' : 'open' } : s
  })
}

/** Replace raw cell k of the row that `match` picks; every other byte stays. */
function editRow(md: string, match: (c: string[]) => boolean, edit: Record<number, string>) {
  const lines = md.split('\n'), k = lines.findIndex(l => l.startsWith('| ') && match(cells(l)))
  if (k < 0) throw new Error('row not found')
  const p = lines[k].split('|')
  for (const [i, v] of Object.entries(edit)) p[+i + 1] = v ? ` ${v} ` : ' '
  lines[k] = p.join('|')
  return lines.join('\n')
}
export const setBankStatus = (md: string, id: string, status: string) => editRow(md, c => c[0] === id, { 7: status })
export const setSlot = (md: string, key: string, idea: string, status: string) => editRow(md, c => c[0] === key, { 3: idea, 6: status })

type Files = Record<string, string>
export function unschedule(files: Files, bank: string, slot: PSlot) {
  files = { ...files, [slot.file]: setSlot(files[slot.file], slot.key, '', 'open') }
  if (slot.idea) bank = setBankStatus(bank, slot.idea, 'new')
  return { files, bank }
}
export function schedule(files: Files, bank: string, slot: PSlot, idea: PIdea, slots: PSlot[]) {
  for (const s of slots) if (s.idea === idea.id && s.key !== slot.key) files = { ...files, [s.file]: setSlot(files[s.file], s.key, '', 'open') }
  if (slot.idea && slot.idea !== idea.id) bank = setBankStatus(bank, slot.idea, 'new')
  files = { ...files, [slot.file]: setSlot(files[slot.file], slot.key, `${idea.id} "${idea.hook}"`, 'picked') }
  return { files, bank: setBankStatus(bank, idea.id, `picked (${shortDate(slot.key)})`) }
}
