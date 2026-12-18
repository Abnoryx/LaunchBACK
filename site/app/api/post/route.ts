// Post tab API (Metricool). Metricool's free plan has no API, so the app never posts itself: it uploads the reel to Blob,
// records a request in jobs/post_requests.json and wakes the job runner, which schedules it through the Metricool connector.
// GET: posts (posts.json) + pending requests + runs ready to post + free slots. POST: Blob upload token / create / move / delete.
// Rules: .claude/skills/metricool/SKILL.md. The app's slide-to-confirm is the user's ask; each request is logged to the run's posted.md.
import { NextResponse } from 'next/server'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { text, commit, listDir } from '@/lib/gh'
import { parseCaption, nextSlots, label } from '@/lib/post'
import { addRequest, takenTimes, monthCount, FREE_PER_MONTH, type PostsFile, type PostReq } from '@/lib/posts'
import { fireRunner } from '@/lib/fire'
export const dynamic = 'force-dynamic'

const RUNS = 'workflows/video/gen/runs/', POSTS = 'workflows/video/posts.json', REQS = 'workflows/video/jobs/post_requests.json'
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
const today = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())

async function runs() {
  const files = await listDir(RUNS), names = (re: RegExp) => [...new Set(files.map(f => f.slice(RUNS.length).match(re)?.[1]).filter(Boolean) as string[])]
  const withCap = names(/^([^/]+)\/caption\.md$/), withLog = names(/^([^/]+)\/posted\.md$/)
  const [caps, logs] = await Promise.all([Promise.all(withCap.map(r => text(RUNS + r + '/caption.md'))), Promise.all(withLog.map(r => text(RUNS + r + '/posted.md')))])
  return { list: withCap.map((r, k) => ({ run: r, ...parseCaption(caps[k]) })), logs: Object.fromEntries(withLog.map((r, k) => [r, logs[k]])) }
}
const state = async () => { const [p, q] = await Promise.all([text(POSTS), text(REQS)]); return { posts: JSON.parse(p) as PostsFile, reqs: JSON.parse(q) as PostReq[] } }

export async function GET() {
  try {
    const [r, s] = await Promise.all([runs(), state()]), now = new Date().toISOString()
    const done = new Set(s.posts.posts.map(p => p.run).filter(Boolean)), asked = new Set(s.reqs.filter(q => q.action === 'create' && q.status !== 'failed').map(q => q.run))
    return NextResponse.json({
      synced: s.posts.synced, posts: s.posts.posts, requests: s.reqs.filter(q => q.status !== 'done').slice(-10),
      runs: r.list.map(x => ({ ...x, posted: done.has(x.run) || asked.has(x.run) })),
      slots: nextSlots(now, takenTimes(s.posts.posts, s.reqs), 6), month: monthCount(s.posts.posts, s.reqs, now), limit: FREE_PER_MONTH,
    })
  } catch (e) { return err(String(e), 502) }
}

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}))
  if (typeof b.type === 'string' && b.type.startsWith('blob.')) {   // @vercel/blob client upload: hand the phone a one-file token
    try {
      return NextResponse.json(await handleUpload({ body: b as HandleUploadBody, request: req,
        onBeforeGenerateToken: async (path: string) => {
          if (!/^posts\/[\w.-]+\.mp4$/.test(path)) throw new Error('Only .mp4 files')
          return { allowedContentTypes: ['video/mp4'], maximumSizeInBytes: 500 * 1024 * 1024, addRandomSuffix: true }
        } }))
    } catch (e) { return err(e instanceof Error ? e.message : String(e)) }
  }
  if (!['create', 'move', 'delete'].includes(b.action)) return err('unknown action')
  try {
    const [r, s] = await Promise.all([runs(), state()]), now = new Date().toISOString()
    if (b.action === 'create') { const cap = r.list.find(x => x.run === b.run); if (!cap) return err('Run has no caption.md'); if (cap.error) return err(cap.error)
      if (monthCount(s.posts.posts, s.reqs, b.at) >= FREE_PER_MONTH) return err(`That month already has ${FREE_PER_MONTH} posts (Metricool free plan)`) }
    const post = b.postId ? s.posts.posts.find(p => p.id === b.postId) : undefined
    if (b.action !== 'create' && !post) return err('Post not found')
    if (post?.source === 'postzen') return err('This post was made in PostZen: change it there')
    const run = b.action === 'create' ? String(b.run) : post!.run ?? String(b.run ?? 'post')
    const q = addRequest(s.reqs, { action: b.action, run, url: b.url, at: b.at, postId: b.postId }, now), id = q[q.length - 1].id
    const what = b.action === 'create' ? `asked to schedule ${String(b.url).split('/').pop()} for ${label(b.at)} (${b.at}) via Metricool, request ${id}.`
      : b.action === 'move' ? `asked to move post ${b.postId} to ${label(b.at)} (${b.at}), request ${id}.` : `asked to delete post ${b.postId}, request ${id}.`
    const prev = r.logs[run] ?? '', log = (prev && !prev.endsWith('\n') ? prev + '\n' : prev) + `- ${today()}: ${what} User: via Planner (slide to confirm).\n`
    await commit([{ path: REQS, content: JSON.stringify(q, null, 1) + '\n' }, ...(r.logs[run] !== undefined || b.action === 'create' ? [{ path: `${RUNS}${run}/posted.md`, content: log }] : [])],
      `planner: post request ${id}`)
    const fired = await fireRunner(`Post request ${id} (${b.action}) added from the app.`)
    return NextResponse.json({ id, status: 'queued', fired })
  } catch (e) { console.error(e); return err(e instanceof Error ? e.message : String(e), 502) }
}
