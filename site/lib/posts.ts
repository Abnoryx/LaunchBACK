// Instagram posts, kept in git because Metricool's free plan has no API (only its MCP connector, used by Claude sessions).
// workflows/video/posts.json = what is posted/scheduled (written by sessions after each Metricool action and on every sync).
// workflows/video/jobs/post_requests.json = what the app asked for (create / move / delete); the job runner does it via Metricool.
export type PostRec = { id: string; run?: string; at: string; status: 'scheduled' | 'published' | 'draft' | 'failed'; url?: string; network: 'instagram'; source: 'metricool' | 'postzen' }
export type PostsFile = { synced: string | null; posts: PostRec[] }
export type ReqAction = 'create' | 'move' | 'delete'
export type PostReq = { id: string; action: ReqAction; run: string; url?: string; at?: string; postId?: string
  status: 'queued' | 'running' | 'done' | 'failed'; created: string; result?: string; log: string[] }

export const FREE_PER_MONTH = 20   // Metricool free plan
const openReq = (r: PostReq) => r.status === 'queued' || r.status === 'running'

/** Add one request from the app. Throws on a bad or duplicate request. */
export function addRequest(reqs: PostReq[], b: { action: ReqAction; run: string; url?: string; at?: string; postId?: string }, now: string): PostReq[] {
  if (!b.run) throw new Error('No run')
  if (b.action === 'create' && !/^https:\/\//.test(b.url ?? '')) throw new Error('No uploaded video')
  if (b.action !== 'delete' && !(Date.parse(b.at ?? '') > Date.parse(now))) throw new Error('Pick a time in the future')
  if (b.action !== 'create' && !b.postId) throw new Error('Post not found')
  if (reqs.some(r => openReq(r) && (b.action === 'create' ? r.action === 'create' && r.run === b.run : r.postId === b.postId)))
    throw new Error('Already asked, waiting for the runner')
  const id = `post-${b.run}-${b.action}-${now.replace(/\D/g, '').slice(0, 14)}`
  return [...reqs, { id, action: b.action, run: b.run, ...(b.url ? { url: b.url } : {}), ...(b.at ? { at: b.at } : {}), ...(b.postId ? { postId: b.postId } : {}),
    status: 'queued', created: now, log: [`${now} asked from the app`] }]
}
/** Times already used: live posts plus pending creates and moves. */
export function takenTimes(posts: PostRec[], reqs: PostReq[]): string[] {
  const moved = new Set(reqs.filter(r => openReq(r) && r.action !== 'create').map(r => r.postId))
  return [...posts.filter(p => (p.status === 'scheduled' || p.status === 'published') && !moved.has(p.id)).map(p => p.at),
    ...reqs.filter(r => openReq(r) && r.action !== 'delete' && r.at).map(r => r.at!)]
}
/** Posts in the month of `iso` (ET calendar month), counting pending creates: Metricool's free plan allows 20. */
export function monthCount(posts: PostRec[], reqs: PostReq[], iso: string): number {
  const m = (s: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit' }).format(new Date(s))
  const k = m(iso)
  return posts.filter(p => p.status !== 'failed' && m(p.at) === k).length + reqs.filter(r => openReq(r) && r.action === 'create' && r.at && m(r.at) === k).length
}
