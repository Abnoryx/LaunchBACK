// Post tab API. GET: PostZen posts + runs ready to post + free slots. POST: presign / create / move / delete.
// Rules: .claude/skills/postzen/SKILL.md. The app's slide-to-confirm is the user's ask; each change is logged to the run's posted.md.
import { NextResponse } from 'next/server'
import { text, commit, listDir } from '@/lib/gh'
import { connected, pz, listPosts, igAccount } from '@/lib/postzen'
import { parseCaption, nextSlots, label, postBody } from '@/lib/post'
export const dynamic = 'force-dynamic'

const RUNS = 'workflows/video/gen/runs/'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
const today = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())

async function runs() {
  const files = await listDir(RUNS), names = (re: RegExp) => [...new Set(files.map(f => f.slice(RUNS.length).match(re)?.[1]).filter(Boolean) as string[])]
  const withCap = names(/^([^/]+)\/caption\.md$/), withLog = new Set(names(/^([^/]+)\/posted\.md$/))
  const [caps, logs] = await Promise.all([Promise.all(withCap.map(r => text(RUNS + r + '/caption.md'))), Promise.all([...withLog].map(r => text(RUNS + r + '/posted.md')))])
  const owner: Record<string, string> = {}
  ;[...withLog].forEach((r, k) => { for (const m of logs[k].matchAll(/post (\w{20,})/g)) owner[m[1]] = r })
  return { list: withCap.map((r, k) => ({ run: r, ...parseCaption(caps[k]) })), owner, logs: Object.fromEntries([...withLog].map((r, k) => [r, logs[k]])) }
}
async function log(run: string, line: string, logs: Record<string, string>) {
  const prev = logs[run] ?? '', body = (prev && !prev.endsWith('\n') ? prev + '\n' : prev) + `- ${today()}: ${line} User: via Planner (slide to confirm).\n`
  await commit([{ path: `${RUNS}${run}/posted.md`, content: body }], `planner: ${line.split(' ').slice(0, 3).join(' ')} (${run})`)
}

export async function GET() {
  try {
    const [r, list] = await Promise.all([runs(), listPosts()])
    const posts = (list ?? []).map(p => ({ id: p._id, at: p.scheduledFor, status: p.status, run: r.owner[p._id], title: (p.content ?? '').split('\n')[0].slice(0, 60) }))
    const taken = posts.filter(p => p.status === 'scheduled' || p.status === 'published').map(p => p.at)
    const done = new Set(Object.values(r.owner))
    return NextResponse.json({ connected: !!list, runs: r.list.map(x => ({ ...x, posted: done.has(x.run) })), posts, slots: nextSlots(new Date().toISOString(), taken, 6) })
  } catch (e) { return err(String(e), 502) }
}

export async function POST(req: Request) {
  if (!connected()) return err('PostZen not connected', 503)
  const b = await req.json().catch(() => ({}))
  try {
    switch (b.action) {
      case 'presign': {
        if (!/\.mp4$/i.test(b.filename ?? '')) return err('Only .mp4 files')
        return NextResponse.json(await pz('/media/presign', { method: 'POST', body: JSON.stringify({ filename: b.filename, contentType: 'video/mp4' }) }))
      }
      case 'create': {
        const r = await runs(), cap = r.list.find(x => x.run === b.run)
        if (!cap) return err('Run has no caption.md'); if (cap.error) return err(cap.error)
        if (!/^https:\/\//.test(b.url ?? '')) return err('No uploaded video')
        const mode = b.mode === 'draft' ? 'draft' : 'schedule'
        if (mode === 'schedule' && !(Date.parse(b.at) > Date.now())) return err('Pick a time in the future')
        const acc = await igAccount()
        const j = await pz('/posts', { method: 'POST', headers: { 'x-request-id': `planner-${b.run}-${b.at || 'draft'}` }, body: JSON.stringify(postBody(b.url, b.at, cap, acc, mode)) })
        const p = j.post, file = String(b.url).split('/').pop()
        await log(b.run, mode === 'draft' ? `post ${p._id} saved as draft, file ${file}.` : `post ${p._id} scheduled for ${label(b.at)} (${b.at}), file ${file} (${b.url}).`, r.logs)
        return NextResponse.json({ id: p._id, status: p.status })
      }
      case 'move': case 'delete': {
        const r = await runs(); if (!b.id || !r.owner[b.id] && !b.run) return err('Post not found')
        const run = r.owner[b.id] ?? b.run
        if (b.action === 'move') {
          if (!(Date.parse(b.at) > Date.now())) return err('Pick a time in the future')
          const j = await pz(`/posts/${b.id}`, { method: 'PUT', body: JSON.stringify({ scheduledFor: b.at }) })
          await log(run, `post ${b.id} moved to ${label(b.at)} (${b.at}).`, r.logs); return NextResponse.json({ id: b.id, status: j.post.status })
        }
        await pz(`/posts/${b.id}`, { method: 'DELETE' })
        await log(run, `post ${b.id} deleted.`, r.logs); return NextResponse.json({ id: b.id, status: 'deleted' })
      }
      default: return err('unknown action')
    }
  } catch (e) { console.error(e); return err(e instanceof Error ? e.message : String(e), 502) }
}
