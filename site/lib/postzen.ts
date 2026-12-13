// PostZen REST (https://api.postzen.dev/v1). Key: env POSTZEN_API_KEY (Bearer), server side only.
export const IG = 'j97c875mefv7strge0xgxfnpbx8gyg3c'   // @launch.back, re-checked on every create
export const connected = () => !!process.env.POSTZEN_API_KEY
export async function pz(path: string, init: RequestInit = {}) {
  const r = await fetch('https://api.postzen.dev/v1' + path, { ...init, cache: 'no-store',
    headers: { Authorization: `Bearer ${process.env.POSTZEN_API_KEY}`, 'content-type': 'application/json', ...(init.headers || {}) } })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`PostZen ${r.status}: ${j.error?.message ?? j.message ?? j.error ?? 'refused'}`)
  return j
}
export type PzPost = { _id: string; status: string; scheduledFor: string; content?: string; platforms: { platform: string }[]; mediaItems?: { url: string }[] }
/** Instagram posts, newest PostZen page (100). null when not connected or unreachable. */
export async function listPosts(): Promise<PzPost[] | null> {
  if (!connected()) return null
  try { const j: { posts: PzPost[] } = await pz('/posts?limit=100'); return j.posts.filter(p => p.platforms.some(x => x.platform === 'instagram')) } catch { return null }
}
/** The Instagram account id from GET /accounts (throws if @launch.back is gone). */
export async function igAccount(): Promise<string> {
  const j: { accounts: { _id: string; platform: string; status: string }[] } = await pz('/accounts')
  const a = j.accounts.find(x => x.platform === 'instagram' && x._id === IG && x.status === 'connected')
  if (!a) throw new Error('Instagram @launch.back is not connected in PostZen')
  return IG
}
