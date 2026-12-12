// Planner API. GET: everything the Planner shows, read live from main. POST: one action = one commit.
import { NextResponse } from 'next/server'
import { text, commit, listDir, type Change } from '@/lib/gh'
import { parseBank, parseCalendar, applyPosts, schedule, unschedule, setBankStatus, shortDate, type Post } from '@/lib/planner'
export const dynamic = 'force-dynamic'

const BANK = 'content/ideas/bank.md', CAL = 'content/calendar/', USAGE = 'workflows/video/gen/usage.json', STATUS = 'workflows/video/planner_status.json'
type Status = { templates: Record<string, { name: string; preview?: string }>; drive: { id: string; name: string; state: string; note: string; next?: boolean }[]; early: string[]; scores: Record<string, Record<string, number>> }
type Texts = { bank: string; usage: string; status: string; cal: Record<string, string> }

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date())
async function load(): Promise<Texts> {
  const files = (await listDir(CAL)).filter(f => f.endsWith('.md')).sort()
  const [bank, usage, status, ...cals] = await Promise.all([text(BANK), text(USAGE), text(STATUS), ...files.map(f => text(f))])
  return { bank, usage, status, cal: Object.fromEntries(files.map((f, k) => [f, cals[k]])) }
}
const ET = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const et = (iso: string) => { const p = Object.fromEntries(ET.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}` }
/** Instagram posts from PostZen (POSTZEN_API_KEY on Vercel). null if not set or unreachable: the Planner then shows the calendar file. */
async function posts(): Promise<Post[] | null> {
  if (!process.env.POSTZEN_API_KEY) return null
  try {
    const r = await fetch('https://api.postzen.dev/v1/posts?limit=100', { headers: { Authorization: `Bearer ${process.env.POSTZEN_API_KEY}` }, cache: 'no-store' })
    if (!r.ok) return null
    const j: { posts: { status: string; scheduledFor: string; platforms: { platform: string }[] }[] } = await r.json()
    return j.posts.filter(p => p.platforms.some(x => x.platform === 'instagram') && (p.status === 'published' || p.status === 'scheduled'))
      .map(p => ({ at: et(p.scheduledFor), status: p.status === 'published' ? 'posted' : 'scheduled' }))
  } catch { return null }
}
function view(t: Texts, pz: Post[] | null) {
  const st: Status = JSON.parse(t.status), use: { group: string; run: string; date: string }[] = JSON.parse(t.usage), d = today()
  const ideas = parseBank(t.bank), runs = use.map(u => u.run)
  const slots = applyPosts(Object.entries(t.cal).flatMap(([f, md]) => parseCalendar(md, f, runs, ideas, d)), pz)
  const videos = Object.entries(st.templates).map(([id, v]) => { const last = use.filter(u => u.group === id).sort((a, b) => a.date.localeCompare(b.date)).pop()
    return { id, name: v.name, preview: v.preview ?? '', used: last?.date ?? '2000-01-01', run: last?.run ?? '', early: st.early.includes(id) } })
  return { today: d, postzen: !!pz, videos, drive: st.drive, ideas: ideas.map(({ raw, ...i }) => i), slots, scores: st.scores, runTpl: Object.fromEntries(use.map(u => [u.run, u.group])) }
}
export async function GET() {
  try { const [t, pz] = await Promise.all([load(), posts()]); return NextResponse.json(view(t, pz)) } catch (e) { return NextResponse.json({ error: String(e) }, { status: 502 }) }
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})), [t, pz] = await Promise.all([load(), posts()]), v = view(t, pz), next: Texts = { ...t, cal: { ...t.cal } }
  const slot = v.slots.find(s => s.file === b.file && s.key === b.key), idea = parseBank(t.bank).find(i => i.id === b.idea)
  const bad = (m: string) => NextResponse.json({ error: m }, { status: 400 })
  let msg: string
  switch (b.action) {
    case 'schedule': { if (!slot || !idea) return bad('slot or idea not found')
      const r = schedule(t.cal, t.bank, slot, idea, v.slots); next.cal = r.files; next.bank = r.bank; msg = `schedule ${idea.id} on ${shortDate(slot.key)}`; break }
    case 'unschedule': { if (!slot || !slot.idea) return bad('slot has no idea')
      const r = unschedule(t.cal, t.bank, slot); next.cal = r.files; next.bank = r.bank; msg = `clear ${shortDate(slot.key)}`; break }
    case 'park': case 'unpark': case 'drop': { if (!idea) return bad('idea not found')
      next.bank = setBankStatus(t.bank, idea.id, { park: 'saved', unpark: 'new', drop: 'dropped' }[b.action as 'park']); msg = `${b.action} ${idea.id}`; break }
    case 'early': case 'drive-next': { const st: Status = JSON.parse(t.status)
      if (b.action === 'early') { if (!st.templates[b.group]) return bad('template not found'); st.early = [...new Set([...st.early, b.group])]; msg = `use ${b.group} early` }
      else { if (!st.drive.some(x => x.id === b.id)) return bad('Drive set not found'); st.drive = st.drive.map(x => ({ ...x, next: x.id === b.id || undefined })); msg = `rescene ${b.id} next` }
      next.status = JSON.stringify(st, null, 1) + '\n'; break }
    default: return bad('unknown action')
  }
  const changes: Change[] = [
    ...(next.bank !== t.bank ? [{ path: BANK, content: next.bank }] : []),
    ...(next.status !== t.status ? [{ path: STATUS, content: next.status }] : []),
    ...Object.keys(next.cal).filter(f => next.cal[f] !== t.cal[f]).map(f => ({ path: f, content: next.cal[f] })),
  ]
  try { await commit(changes, `planner: ${msg}`) } catch (e) { console.error(e); return NextResponse.json({ error: 'GitHub refused the save (someone may have saved at the same time). Reopen the Planner and try again.' }, { status: 502 }) }
  return NextResponse.json(view(next, pz))
}
