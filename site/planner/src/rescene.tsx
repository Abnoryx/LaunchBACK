// Rescene tab: start /rescene on a Drive set, follow the job, watch each round, pin notes (simple Edit Lab), answer questions, ask for full-res.
// Jobs run in an hourly Claude session (workflows/video/jobs/RUNNER.md). Function first: plain layout.
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Button, Card, createToaster } from './m3'

type Pin = { id: string; scene: string; t: number; x: number; y: number; mode: 'auto' | 'precise' | 'frame'; note: string }
type Job = { id: string; set: { id: string; name: string }; status: string; round: number; step: string; heartbeat?: string; question?: string
  previews: { scene: string; url: string; dur: number }[]; reel?: string; summary?: string; pending_notes: Pin[]; log: string[]; want: string }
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

/** One scene clip with tap-to-pin. Pins are in this clip's own time. */
function Clip({ scene, url, pins, onPin }: { scene: string; url: string; pins: Pin[]; onPin: (p: Omit<Pin, 'id' | 'note'>) => void }) {
  const v = useRef<HTMLVideoElement>(null), [broken, setBroken] = useState(false), [arm, setArm] = useState(false)
  if (broken) return <div className="grid aspect-[9/16] w-full place-items-center rounded-2xl bg-[var(--m3-c-high)] t-body-m l2">Preview missing</div>
  const tap = (e: MouseEvent<HTMLDivElement>) => { if (!arm || !v.current) return; const r = e.currentTarget.getBoundingClientRect()
    onPin({ scene, t: +v.current.currentTime.toFixed(2), x: +((e.clientX - r.left) / r.width).toFixed(3), y: +((e.clientY - r.top) / r.height).toFixed(3), mode: 'precise' }); setArm(false) }
  const whole = (mode: 'frame' | 'auto') => { v.current?.pause(); onPin({ scene, t: +(v.current?.currentTime ?? 0).toFixed(2), x: .5, y: .5, mode }) }
  return <div>
    <div className="relative" onClick={tap}>
      <video ref={v} src={url} controls={!arm} playsInline loop className="aspect-[9/16] w-full rounded-2xl bg-black object-contain" onError={() => setBroken(true)} />
      {pins.filter(p => p.mode === 'precise').map(p => <span key={p.id} className="pointer-events-none absolute size-5 -translate-1/2 rounded-full border-2 border-white bg-[var(--m3-error)]" style={{ left: p.x * 100 + '%', top: p.y * 100 + '%' }} />)}
      {arm && <div className="absolute inset-x-0 top-0 rounded-t-2xl bg-black/70 p-2 text-center t-label-l">Tap the spot to change</div>}
    </div>
    <div className="mt-2 flex flex-wrap gap-2">
      <Button size="sm" variant={arm ? 'filled' : 'tonal'} onClick={() => { v.current?.pause(); setArm(!arm) }}>{arm ? 'Cancel' : 'Tap a spot'}</Button>
      <Button size="sm" onClick={() => whole('frame')}>Whole frame</Button>
      <Button size="sm" onClick={() => whole('auto')}>Let Claude pick</Button>
    </div>
  </div>
}

/** Simple Edit Lab: scenes, pins with notes, send. */
function Review({ job, toaster, reload }: { job: Job; toaster: Toaster; reload: (j: Job[]) => void }) {
  const [scene, setScene] = useState(job.previews[0]?.scene ?? ''), [pins, setPins] = useState<Pin[]>([]), [draft, setDraft] = useState<Omit<Pin, 'id' | 'note'> | null>(null), [note, setNote] = useState(''), [sure, setSure] = useState(false), [busy, setBusy] = useState(false)
  const cur = job.previews.find(p => p.scene === scene)
  const add = () => { if (!draft || !note.trim()) return; setPins([...pins, { ...draft, id: 'p' + Date.now().toString(36), note: note.trim() }]); setDraft(null); setNote('') }
  const go = (body: object, msg: string) => { setBusy(true); call(body).then(r => { toaster(msg); setPins([]); reload(r.jobs) }, e => toaster('Not sent', { description: e.message, error: true })).finally(() => setBusy(false)) }
  return <div className="flex flex-col gap-4">
    {job.summary && <Card className="p-4"><div className="t-label l2 mb-1">ROUND {job.round} SUMMARY</div><pre className="t-body-s max-h-48 overflow-auto whitespace-pre-wrap font-[inherit]">{job.summary}</pre></Card>}
    {job.reel && <details><summary className="t-title-m cursor-pointer">Whole reel</summary><video src={job.reel} controls playsInline className="mt-2 aspect-[9/16] w-full rounded-2xl bg-black" /></details>}
    <div className="flex flex-wrap gap-2">{job.previews.map(p => <button key={p.scene} onClick={() => setScene(p.scene)} className={`m3-seg-item !rounded-full ${p.scene === scene ? 'on' : ''}`}>
      {p.scene}{pins.some(x => x.scene === p.scene) ? ' •' : ''}</button>)}</div>
    {cur && <Clip key={cur.scene} scene={cur.scene} url={cur.url} pins={pins.filter(p => p.scene === cur.scene)} onPin={setDraft} />}
    {draft && <Card className="p-4"><div className="t-label l2">{draft.scene} at {draft.t}s · {draft.mode === 'precise' ? 'this spot' : draft.mode === 'frame' ? 'whole frame' : 'Claude picks what is there'}</div>
      <textarea autoFocus value={note} onChange={e => setNote(e.target.value)} placeholder="What should change?" className="mt-2 block min-h-20 w-full rounded-xl bg-[var(--m3-c-highest)] p-3" />
      <div className="mt-2 flex gap-2"><Button variant="filled" onClick={add} disabled={!note.trim()}>Add note</Button><Button variant="text" onClick={() => setDraft(null)}>Cancel</Button></div></Card>}
    {pins.length > 0 && <div className="group">{pins.map(p => <div key={p.id} className="cell"><div className="min-w-0 flex-1"><div className="t-label l2">{p.scene} · {p.t}s · {p.mode}</div><div className="t-body-m">{p.note}</div></div>
      <Button size="sm" variant="text" onClick={() => setPins(pins.filter(x => x !== p))}>Remove</Button></div>)}</div>}
    <Button size="lg" variant="filled" disabled={!pins.length || busy} onClick={() => go({ action: 'notes', id: job.id, pins }, `${pins.length} note(s) sent, next round queued`)}>Send {pins.length || ''} note{pins.length === 1 ? '' : 's'}</Button>
    {!sure ? <Button size="lg" disabled={busy || pins.length > 0} onClick={() => setSure(true)}>Looks right, make full-res</Button>
      : <Card className="p-4"><p className="t-body-m">Full-res render of every scene, then it saves to the library. No more notes after this.</p>
        <div className="mt-3 flex gap-2"><Button variant="filled" onClick={() => go({ action: 'final', id: job.id }, 'Full-res queued')}>Yes, make full-res</Button><Button variant="text" onClick={() => setSure(false)}>Not yet</Button></div></Card>}
  </div>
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
      <div className="t-title-m">{j.set.name}</div>
      <div className="t-body-m mt-1">{WORD[j.status] ?? j.status}{j.want === 'final' && j.status !== 'review' ? ' · full-res' : j.round ? ` · round ${j.round}` : ''}</div>
      <div className="t-body-s l2 mt-1">{j.step}{j.heartbeat ? ` · last update ${ago(j.heartbeat)}` : ''}{j.pending_notes.length ? ` · ${j.pending_notes.length} note(s) waiting` : ''}</div>
      {j.status === 'needs_you' && <div className="mt-3"><p className="t-body-m">{j.question}</p>
        <textarea value={ans} onChange={e => setAns(e.target.value)} className="mt-2 block min-h-20 w-full rounded-xl bg-[var(--m3-c-highest)] p-3" placeholder="Your answer" />
        <Button variant="filled" className="mt-2" disabled={!ans.trim()} onClick={() => post({ action: 'answer', id: j.id, text: ans }, 'Answer sent').then(() => setAns(''))}>Send answer</Button></div>}
      {j.status === 'review' && (open === j.id ? <div className="mt-4"><Review job={j} toaster={toaster} reload={js => { setJobs(js); setOpen('') }} /></div>
        : <Button variant="filled" className="mt-3" onClick={() => setOpen(j.id)}>Review round {j.round}</Button>)}
      <details className="mt-3"><summary className="t-label l2 cursor-pointer">Log</summary><pre className="t-body-s l2 mt-1 whitespace-pre-wrap font-[inherit]">{j.log.slice(-8).join('\n')}</pre></details>
    </Card>)}
    <h2 className="t-title-l mt-4">Drive sets</h2>
    <div className="group">{drive.map(d => <div key={d.id} className="cell"><div className="min-w-0 flex-1"><div className="t-title-m">{d.name}</div><div className="t-body-s l2">{d.state}{d.note ? ` · ${d.note}` : ''}</div></div>
      {busySet.has(d.id) ? <span className="t-label l2">In queue</span> : <Button size="sm" variant="filled" onClick={() => post({ action: 'rescene', set: d.id }, `${d.name} queued`)}>Rescene</Button>}</div>)}</div>
    {past.length > 0 && <><h2 className="t-title-l mt-4">Finished</h2><div className="group">{past.map(j => <div key={j.id} className="cell"><div><div className="t-title-m">{j.set.name}</div><div className="t-body-s l2">{j.status} · {j.step}</div></div></div>)}</div></>}
  </div>
}
