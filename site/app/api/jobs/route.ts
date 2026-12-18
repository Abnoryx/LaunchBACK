// App job queue: GET jobs + Drive sets; POST rescene / notes / answer / final. One action = one commit.
import { NextResponse } from 'next/server'
import { text, commit } from '@/lib/gh'
import { addRescene, addNotes, answer, approveFinal, removeDemo, type Job } from '@/lib/jobs'
import { fireRunner } from '@/lib/fire'
export const dynamic = 'force-dynamic'

const Q = 'workflows/video/jobs/queue.json', STATUS = 'workflows/video/planner_status.json'
const read = async (): Promise<Job[]> => JSON.parse(await text(Q))
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })

export async function GET() {
  try { const [jobs, st] = await Promise.all([read(), text(STATUS).then(JSON.parse)]); return NextResponse.json({ jobs, drive: st.drive }) }
  catch (e) { return err(String(e), 502) }
}
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})), now = new Date().toISOString()
  const apply = async (q: Job[]): Promise<{ q: Job[]; id: string }> => {
    switch (b.action) {
      case 'rescene': { const st = JSON.parse(await text(STATUS)), set = st.drive.find((d: { id: string }) => d.id === b.set)
        if (!set) throw new Error('Drive set not found'); const n = addRescene(q, { id: set.id, name: set.name }, now); return { q: n, id: n[n.length - 1].id } }
      case 'notes': if (!Array.isArray(b.pins) || !b.pins.length) throw new Error('No notes'); return { q: addNotes(q, b.id, b.pins, now, typeof b.prompt === 'string' ? b.prompt : undefined), id: b.id }
      case 'answer': if (!String(b.text ?? '').trim()) throw new Error('Empty answer'); return { q: answer(q, b.id, String(b.text).trim(), now), id: b.id }
      case 'final': return { q: approveFinal(q, b.id, now), id: b.id }
      case 'remove': return { q: removeDemo(q, b.id), id: b.id }
      default: throw new Error('unknown action')
    }
  }
  for (let k = 0; k < 2; k++) {
    let r: { q: Job[]; id: string }
    try { r = await apply(await read()) } catch (e) { return err(e instanceof Error ? e.message : String(e)) }
    try { await commit([{ path: Q, content: JSON.stringify(r.q, null, 1) + '\n' }], `jobs: ${r.id} ${b.action}`)
      const j = r.q.find(x => x.id === r.id), fired = j && j.status === 'queued' && !j.demo ? await fireRunner(`Job ${r.id} (${b.action}) queued from the app.`) : 'not needed'
      return NextResponse.json({ jobs: r.q, fired }) }
    catch (e) { console.error(e) }   // someone else moved main: read fresh and try once more
  }
  return err('Someone saved at the same time, try again', 502)
}
