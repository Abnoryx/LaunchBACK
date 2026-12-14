// GitHub access for the LaunchBack app: reads main live, writes one atomic commit per action (Git Data API).
const REPO = process.env.REPO || 'abnoryx/launchback', BRANCH = process.env.BRANCH || 'main'
const API = `${process.env.GITHUB_API || 'https://api.github.com'}/repos/${REPO}`
const H = () => ({ Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' })

async function gh(path: string, init: RequestInit = {}) {
  const r = await fetch(API + path, { ...init, headers: { ...H(), ...(init.headers || {}) }, cache: 'no-store' })
  if (!r.ok) throw new Error(`GitHub ${r.status} ${path}: ${(await r.text()).slice(0, 200)}`)
  return r
}

export async function listDir(prefix: string): Promise<string[]> {
  const j = await (await gh(`/git/trees/${BRANCH}?recursive=1`)).json()
  return j.tree.filter((t: any) => t.type === 'blob' && t.path.startsWith(prefix)).map((t: any) => t.path)
}
export async function raw(path: string): Promise<Response> {
  return gh(`/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${BRANCH}`, { headers: { Accept: 'application/vnd.github.raw+json' } })
}
export async function text(path: string) { return (await raw(path)).text() }

export type Change = { path: string; content: string | null; base64?: boolean }   // content null = delete
export async function commit(changes: Change[], message: string) {
  const ref = await (await gh(`/git/ref/heads/${BRANCH}`)).json(); const head = ref.object.sha
  const base = (await (await gh(`/git/commits/${head}`)).json()).tree.sha
  const entries = []
  for (const c of changes) {
    if (c.content === null) { entries.push({ path: c.path, mode: '100644', type: 'blob', sha: null }); continue }
    const b = await (await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: c.content, encoding: c.base64 ? 'base64' : 'utf-8' }) })).json()
    entries.push({ path: c.path, mode: '100644', type: 'blob', sha: b.sha })
  }
  const t = await (await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base, tree: entries }) })).json()
  const c = await (await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: t.sha, parents: [head] }) })).json()
  await gh(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) })
  return c.sha as string
}
