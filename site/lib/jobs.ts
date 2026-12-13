// The app's job queue (workflows/video/jobs/queue.json). Pure functions: each returns a new queue.
// A scheduled Claude session runs the jobs (workflows/video/jobs/RUNNER.md); its helper jobs/q.py ports `claimable`.
export type Pin = { id: string; n?: number; scene: string; t: number; x: number; y: number; mode: 'element' | 'auto' | 'precise' | 'frame'; note: string
  layer?: { id: string; i: number; name: string }; layers?: { id: string; i: number; name: string }[]; lasso?: [number, number][]; bbox?: [number, number, number, number] }
export type Preview = { scene: string; url: string; dur: number; hit?: string; meta?: unknown }
export type Job = {
  id: string; kind: 'rescene'; set: { id: string; name: string }
  status: 'queued' | 'running' | 'review' | 'needs_you' | 'final' | 'done' | 'failed'
  round: number; step: string; heartbeat?: string; created: string; question?: string; answer?: string
  previews: Preview[]; reel?: string; summary?: string; pending_notes: Pin[]; prompt?: string; rounds: { round: number; notes: Pin[]; summary: string }[]; log: string[]; want: 'round' | 'final'
  demo?: boolean   // test job: notes are recorded, nothing is queued for the runner
}
export const STALE_MS = 3 * 3600e3
const open = (j: Job) => j.status !== 'done' && j.status !== 'failed'
const edit = (q: Job[], id: string, f: (j: Job) => Job) => { if (!q.some(j => j.id === id)) throw new Error('job not found'); return q.map(j => j.id === id ? f(j) : j) }

export function addRescene(q: Job[], set: { id: string; name: string }, now: string): Job[] {
  if (q.some(j => j.set.id === set.id && open(j))) throw new Error(`${set.name} is already queued`)
  const id = `rs-${set.id}-${now.slice(0, 10).replace(/-/g, '')}`
  return [...q, { id, kind: 'rescene', set, status: 'queued', round: 0, step: 'waiting for the runner', created: now, previews: [], pending_notes: [], rounds: [], log: [`${now} queued from the app`], want: 'round' }]
}
export function addNotes(q: Job[], id: string, pins: Pin[], now: string, prompt?: string): Job[] {
  return edit(q, id, j => {
    const pending = [...j.pending_notes, ...pins], pr = [j.prompt, prompt].filter(Boolean).join('\n') || undefined, log = [...j.log, `${now} ${pins.length} note(s) from the app`]
    if (j.demo) return { ...j, prompt: pr, rounds: [...j.rounds, { round: j.round, notes: pins, summary: 'test notes, not sent to the runner' }], log: [...j.log, `${now} TEST: ${pins.length} note(s) received, not sent to the runner`] }
    if (j.status === 'review') return { ...j, status: 'queued', want: 'round', step: 'waiting for the runner', pending_notes: pending, prompt: pr, log }
    if (j.status === 'running' || j.status === 'queued') return { ...j, pending_notes: pending, prompt: pr, log }
    throw new Error(`Can't add notes while the job is ${j.status}`)
  })
}
export function answer(q: Job[], id: string, text: string, now: string): Job[] {
  return edit(q, id, j => { if (j.status !== 'needs_you') throw new Error('No question is waiting')
    return { ...j, status: 'queued', answer: text, step: 'waiting for the runner', log: [...j.log, `${now} answered: ${text}`] } })
}
export function approveFinal(q: Job[], id: string, now: string): Job[] {
  return edit(q, id, j => { if (j.demo) throw new Error('Test job: full-res is off'); if (j.status !== 'review') throw new Error('Only a finished round can go full-res')
    return { ...j, status: 'queued', want: 'final', step: 'waiting for the runner', log: [...j.log, `${now} full-res asked from the app`] } })
}
/** The job a runner should take: null while another runs with a fresh heartbeat; a stale running job first; else the oldest queued. */
export function claimable(q: Job[], now: string): Job | null {
  const running = q.filter(j => j.status === 'running'), t = Date.parse(now)
  if (running.some(j => t - Date.parse(j.heartbeat ?? '1970-01-01') < STALE_MS)) return null
  return running[0] ?? q.filter(j => j.status === 'queued').sort((a, b) => a.created.localeCompare(b.created))[0] ?? null
}
export function removeDemo(q: Job[], id: string): Job[] {
  if (!q.find(j => j.id === id)?.demo) throw new Error('Only a test job can be removed'); return q.filter(j => j.id !== id)
}
