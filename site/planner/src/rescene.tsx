// Rescene tab: start /rescene on a Drive set, follow the job, watch each round, pin notes (simple Edit Lab), answer questions, ask for full-res.
// Jobs run in a Claude session the app wakes when a job lands (workflows/video/jobs/RUNNER.md). Function first: plain layout.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button, Card, createToaster } from './m3'
import { Annotate, promptOf, type Note, type Scene } from './annotate'

type Job = { id: string; set: { id: string; name: string }; status: string; round: number; step: string; heartbeat?: string; question?: string
  previews: Scene[]; reel?: string; summary?: string; pending_notes: Note[]; log: string[]; want: string; demo?: boolean; prompt?: string }
type DSet = { id: string; name: string; state: string; note: string }
type Toaster = ReturnType<typeof createToaster>

async function call(body?: object): Promise<{ jobs: Job[]; drive?: DSet[] }> {
  const r = await fetch('/api/jobs', body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  if (r.status === 401) { location.href = '/login'; throw new Error('Log in again') }
  const j = await r.json().catch(() => ({ error: 'No answer from the server' }))
  if (!r.ok || j.error) throw new Error(j.error || 'Failed'); return j
}
const ago = (iso?: string) => { if (!iso) return ''; const m = Math.round((Date.now() - Date.parse(iso)) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago` }
const WORD: Record<string, string> = { queued: 'Waiting for the runner (checks every hour)', running: 'Working', review: 'Ready for you to review', needs_you: 'Needs your answer', done: 'Done', failed: 'Failed' }

/** Review a round, full screen: Annotate (tap / draw / group elements), numbered notes, send; or ask for full-res. */
function Review({ job, toaster, reload, close }: { job: Job; toaster: Toaster; reload: (j: Job[]) => void; close: () => void }) {
  const [notes, setNotes] = useState<Note[]>([]), [sure, setSure] = useState(false), [busy, setBusy] = useState(false)
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o } }, [])
  const go = (body: object, msg: string) => { setBusy(true); call(body).then(r => { toaster(msg); setNotes([]); reload(r.jobs) }, e => toaster('Not sent', { description: e.message, error: true })).finally(() => setBusy(false)) }
  const send = () => go({ action: 'notes', id: job.id, pins: notes, prompt: promptOf(notes) }, job.demo ? `Test: ${notes.length} note(s) received. Nothing gets re-rendered.` : `${notes.length} note(s) sent, next round queued`)
  return createPortal(<div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-label="Edit Lab">
    <div className="flex flex-none items-center gap-2 px-3 py-2">
      <Button size="sm" variant="text" onClick={() => (!notes.length || confirm('Close and drop your notes?')) && close()}>✕ Close</Button>
      <div className="min-w-0 flex-1 truncate t-title-m">{job.set.name} · round {job.round}</div>
      <Button size="sm" variant="filled" disabled={!notes.length || busy} onClick={send}>Send {notes.length || ''}</Button>
    </div>
    <Annotate scenes={job.previews} notes={notes} setNotes={setNotes}>
      {notes.length > 0 && <Card className="p-4"><div className="t-label l2 mb-2">NOTES · what gets sent</div>
        {notes.map(n => <div key={n.id} className="flex items-start gap-2 py-1"><pre className="t-body-s flex-1 whitespace-pre-wrap font-[inherit]">{promptOf([n])}</pre>
          <Button size="sm" variant="text" onClick={() => setNotes(notes.filter(x => x !== n))}>Remove</Button></div>)}</Card>}
      {job.summary && <details><summary className="t-title-m cursor-pointer">Round {job.round} summary</summary><pre className="t-body-s mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-[inherit]">{job.summary}</pre></details>}
      {job.reel && <details><summary className="t-title-m cursor-pointer">Whole reel</summary><video src={job.reel} controls playsInline className="mt-2 aspect-[9/16] w-full rounded-2xl bg-black" /></details>}
      {!sure ? <Button size="lg" disabled={busy || notes.length > 0} onClick={() => setSure(true)}>Looks right, make full-res</Button>
        : <Card className="p-4"><p className="t-body-m">Full-res render of every scene, then it saves to the library. No more notes after this.</p>
          <div className="mt-3 flex gap-2"><Button variant="filled" onClick={() => go({ action: 'final', id: job.id }, 'Full-res queued')}>Yes, make full-res</Button><Button variant="text" onClick={() => setSure(false)}>Not yet</Button></div></Card>}
    </Annotate>
  </div>, document.body)
}

export function ReScenePane({ toaster }: { toaster: Toaster }) {
  const [jobs, setJobs] = useState<Job[] | null>(null), [drive, setDrive] = useState<DSet[]>([]), [err, setErr] = useState(''), [ans, setAns] = useState(''), [open, setOpen] = useState('')
  const load = () => call().then(r => { setJobs(r.jobs); setDrive(r.drive ?? []) }, e => setErr(e.message))
  useEffect(() => { load(); const t = setInterval(load, 60e3); return () => clearInterval(t) }, [])
  if (err) return <Card className="mx-4 mt-6 p-5"><div className="t-title-m">Couldn't load jobs</div><p className="t-body-m l2 mt-1">{err}</p><Button className="mt-3" onClick={() => { setErr(''); load() }}>Try again</Button></Card>
  if (!jobs) return <p className="t-body-m l2 mx-4 mt-6">Reading the queue…</p>
  const live = jobs.filter(j => j.status !== 'done' && j.status !== 'failed').reverse(), past = jobs.filter(j => j.status === 'done' || j.status === 'failed').reverse().slice(0, 5)
  const busySet = new Set(live.map(j => j.set.id))
  const post = (body: object, msg: string) => call(body).then(r => { setJobs(r.jobs); toaster(msg) }, e => toaster('Not sent', { description: e.message, error: true }))
  return <div className="mx-4 flex flex-col gap-4">
    {live.map(j => <Card key={j.id} className="p-4">
      <div className="t-title-m">{j.set.name}{j.demo ? ' · TEST' : ''}</div>
      {j.demo && <p className="t-body-s l2 mt-1">Test job to try the Edit Lab. Notes you send are only recorded: no render, no runner.</p>}
      <div className="t-body-m mt-1">{WORD[j.status] ?? j.status}{j.want === 'final' && j.status !== 'review' ? ' · full-res' : j.round ? ` · round ${j.round}` : ''}</div>
      <div className="t-body-s l2 mt-1">{j.step}{j.heartbeat ? ` · last update ${ago(j.heartbeat)}` : ''}{j.pending_notes.length ? ` · ${j.pending_notes.length} note(s) waiting` : ''}</div>
      {j.status === 'needs_you' && <div className="mt-3"><p className="t-body-m">{j.question}</p>
        <textarea value={ans} onChange={e => setAns(e.target.value)} className="mt-2 block min-h-20 w-full rounded-xl bg-[var(--m3-c-highest)] p-3" placeholder="Your answer" />
        <Button variant="filled" className="mt-2" disabled={!ans.trim()} onClick={() => post({ action: 'answer', id: j.id, text: ans }, 'Answer sent').then(() => setAns(''))}>Send answer</Button></div>}
      {j.status === 'review' && <Button variant="filled" className="mt-3" onClick={() => setOpen(j.id)}>Review round {j.round}</Button>}
      {open === j.id && j.status === 'review' && <Review job={j} toaster={toaster} reload={js => { setJobs(js); setOpen('') }} close={() => setOpen('')} />}
      {j.demo && j.prompt && <details className="mt-3"><summary className="t-label l2 cursor-pointer">What the session would get</summary><pre className="t-body-s mt-1 whitespace-pre-wrap font-[inherit]">{j.prompt}</pre></details>}
      {j.demo && <Button size="sm" variant="text" className="mt-2" onClick={() => post({ action: 'remove', id: j.id }, 'Test job removed')}>Remove test job</Button>}
      <details className="mt-3"><summary className="t-label l2 cursor-pointer">Log</summary><pre className="t-body-s l2 mt-1 whitespace-pre-wrap font-[inherit]">{j.log.slice(-8).join('\n')}</pre></details>
    </Card>)}
    <h2 className="t-title-l mt-4">Drive sets</h2>
    <div className="group">{drive.map(d => <div key={d.id} className="cell"><div className="min-w-0 flex-1"><div className="t-title-m">{d.name}</div><div className="t-body-s l2">{d.state}{d.note ? ` · ${d.note}` : ''}</div></div>
      {busySet.has(d.id) ? <span className="t-label l2">In queue</span> : <Button size="sm" variant="filled" onClick={() => post({ action: 'rescene', set: d.id }, `${d.name} queued`)}>Rescene</Button>}</div>)}</div>
    {past.length > 0 && <><h2 className="t-title-l mt-4">Finished</h2><div className="group">{past.map(j => <div key={j.id} className="cell"><div><div className="t-title-m">{j.set.name}</div><div className="t-body-s l2">{j.status} · {j.step}</div></div></div>)}</div></>}
  </div>
}
