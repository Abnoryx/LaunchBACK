// Post tab: every post (posts.json, synced from Metricool), runs ready to post, and the sheet that asks for a schedule / move / delete.
// The app uploads to Blob and queues a request; the job runner does it through the Metricool connector (free plan has no API).
// Rules (metricool SKILL): Mon 2 pm / Wed 12:30 / Thu 12:30 ET slots, full-res file, sound, caption checks, a deliberate confirm.
import { useEffect, useState, type ReactNode } from 'react'
import { Button, Card, Sheet, SheetTitle, SheetDescription, SlideToConfirm, createToaster } from './m3'
import { upload as blobUpload } from '@vercel/blob/client'
import { etIso, label } from '../../lib/post'

type Run = { run: string; caption: string; firstComment: string; tags: number; error?: string; posted: boolean }
type Post = { id: string; at: string; status: string; run?: string; url?: string; source: string }
type Req = { id: string; action: string; run: string; at?: string; postId?: string; status: string; result?: string }
type Data = { synced: string | null; runs: Run[]; posts: Post[]; requests: Req[]; slots: string[]; month: number; limit: number }
type Toaster = ReturnType<typeof createToaster>

async function call<T>(body?: object): Promise<T> {
  const r = await fetch('/api/post', body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  if (r.status === 401) { location.href = '/login'; throw new Error('Log in again') }
  const j = await r.json().catch(() => ({ error: 'No answer from the server' }))
  if (!r.ok || j.error) throw new Error(j.error || 'Failed')
  return j
}
const nice = (run?: string) => run ? run.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : 'Post'
const ST: Record<string, [string, string]> = { scheduled: ['Scheduled', 'var(--green)'], published: ['Posted', 'var(--gray)'], draft: ['Draft', 'var(--orange)'], failed: ['Failed', 'var(--red)'], queued: ['Asked', 'var(--orange)'], running: ['Sending', 'var(--blue)'] }

/** Does the picked file have a sound track? 'unknown' when the browser can't tell. */
function hasSound(file: File): Promise<'yes' | 'no' | 'unknown'> {
  return new Promise(res => {
    const v = document.createElement('video'), url = URL.createObjectURL(file), done = (x: 'yes' | 'no' | 'unknown') => { URL.revokeObjectURL(url); v.remove(); res(x) }
    v.muted = true; v.playsInline = true; v.src = url
    v.onloadedmetadata = () => {
      const a = v as HTMLVideoElement & { audioTracks?: { length: number }; mozHasAudio?: boolean; webkitAudioDecodedByteCount?: number }
      if (a.audioTracks) return done(a.audioTracks.length ? 'yes' : 'no')
      if (a.mozHasAudio !== undefined) return done(a.mozHasAudio ? 'yes' : 'no')
      v.play().then(() => setTimeout(() => done(a.webkitAudioDecodedByteCount === undefined ? 'unknown' : a.webkitAudioDecodedByteCount > 0 ? 'yes' : 'no'), 1000), () => done('unknown'))
    }
    v.onerror = () => done('unknown')
  })
}
const Row = ({ title, sub, right, onClick, i }: { title: ReactNode; sub: ReactNode; right?: ReactNode; onClick?: () => void; i: number }) =>
  <button onClick={onClick} disabled={!onClick} className="cell rise" style={{ animationDelay: i * 35 + 'ms' }}>
    <div className="min-w-0 flex-1"><div className="t-title-m truncate">{title}</div><div className="t-body-m l2 truncate">{sub}</div></div>{right}
  </button>
const Pill = ({ s }: { s: string }) => { const [l, c] = ST[s] ?? [s, 'var(--gray)']
  return <span className="t-cap2 rounded-full px-2.5 py-1" style={{ color: c, background: `color-mix(in srgb, ${c} 16%, transparent)` }}>{l}</span> }
const H2 = ({ children }: { children: ReactNode }) => <h2 className="t-title-l mx-4 mt-8 mb-3">{children}</h2>

/** Time picker: the free slots as chips, or a custom ET time the user types. */
function When({ slots, at, setAt }: { slots: string[]; at: string; setAt: (s: string) => void }) {
  const [own, setOwn] = useState('')
  return <div>
    <div className="flex flex-wrap gap-2">{slots.map(s => <button key={s} onClick={() => { setOwn(''); setAt(s) }} className={`m3-seg-item press !rounded-full ${at === s ? 'on' : ''}`}>{label(s).replace(' ET', '')}</button>)}</div>
    <label className="t-body-m l2 mt-3 block">Other time (ET, only if you want one)
      <input type="datetime-local" value={own} onChange={e => { setOwn(e.target.value); const [d, t] = e.target.value.split('T'); if (d && t) setAt(etIso(d, t)) }}
        className="mt-1 block h-12 w-full rounded-2xl bg-[var(--m3-c-highest)] px-4 text-[var(--m3-on-surface)]" /></label>
  </div>
}

function NewPost({ run, data, toaster, done }: { run: Run; data: Data; toaster: Toaster; done: () => void }) {
  const [file, setFile] = useState<File | null>(null), [sound, setSound] = useState<'yes' | 'no' | 'unknown' | ''>(''), [at, setAt] = useState(data.slots[0] ?? ''), [pct, setPct] = useState(-1)
  const fullRes = !!file && /(_1080p?|_final)\.mp4$/i.test(file.name)
  const block = run.error ?? (!file ? 'Pick the video' : !at ? 'Pick a time' : sound === '' ? 'Checking sound…' : null)
  const send = async () => {
    setPct(0)
    const b = await blobUpload(`posts/${file!.name.replace(/[^\w.-]/g, '_')}`, file!, { access: 'public', handleUploadUrl: '/api/post', contentType: 'video/mp4', multipart: file!.size > 50e6, onUploadProgress: e => setPct(Math.round(e.percentage)) })
    const r = await call<{ id: string; fired: string }>({ action: 'create', run: run.run, url: b.url, at })
    toaster('Asked', { description: `${nice(run.run)} · ${label(at)} · Claude schedules it in Metricool${r.fired === 'fired' ? ' now' : ' on its next run'}` }); done()
  }
  return <div className="flex flex-col gap-5">
    <label className="m3-btn m3-tonal h-14 w-full cursor-pointer">
      <input type="file" accept="video/mp4" className="hidden" onChange={e => { const f = e.target.files?.[0] ?? null; setFile(f); setSound(''); if (f) hasSound(f).then(setSound) }} />
      {file ? file.name : 'Pick video (.mp4)'}
    </label>
    {file && !fullRes && <p className="t-body-m" style={{ color: 'var(--orange)' }}>This doesn't look like the full-res file (name should end in _1080p.mp4 or _final.mp4).</p>}
    {sound === 'no' && <p className="t-body-m" style={{ color: 'var(--red)' }}>No sound in this video. Slide only if that's on purpose.</p>}
    {sound === 'unknown' && <p className="t-body-m l2">This browser can't check the sound. Make sure it has some.</p>}
    <div><div className="t-label l2 mb-2">WHEN</div><When slots={data.slots} at={at} setAt={setAt} /></div>
    <Card className="p-4">
      <div className="t-label l2">CAPTION · {run.tags} hashtags</div>
      <p className="t-body-m mt-2 max-h-40 overflow-auto whitespace-pre-wrap">{run.caption || '—'}</p>
      <div className="t-label l2 mt-3">FIRST COMMENT</div><p className="t-body-m mt-1">{run.firstComment || '—'}</p>
    </Card>
    <Card className="p-4 t-body-m"><b>@launch.back</b> · Instagram reel<br />{file?.name ?? 'no file yet'}<br /><b>{at ? label(at) : 'no time yet'}</b></Card>
    {pct >= 0 && pct < 100 && <div className="h-2 overflow-hidden rounded-full bg-[var(--m3-c-highest)]"><div className="h-full rounded-full bg-[var(--m3-primary)] transition-[width]" style={{ width: pct + '%' }} /></div>}
    {block ? <Button size="lg" disabled className="w-full">{block}</Button>
      : <SlideToConfirm key={at + file!.name} onConfirm={() => send().catch(e => { setPct(-1); toaster('Not sent', { description: e.message, error: true }); throw e })} pendingLabel={pct >= 0 && pct < 100 ? `Uploading ${pct}%` : 'Sending…'} successLabel="Askeduled">Slide to schedule</SlideToConfirm>}
  </div>
}

function Manage({ post, data, toaster, done }: { post: Post; data: Data; toaster: Toaster; done: () => void }) {
  const [at, setAt] = useState(''), [del, setDel] = useState(false)
  const go = (body: object, msg: string) => call(body).then(() => { toaster(msg, { description: nice(post.run) }); done() }, e => { toaster('Not changed', { description: e.message, error: true }); throw e })
  if (post.status !== 'scheduled' && post.status !== 'draft') return <p className="t-body-m l2">Posted posts can't be changed here.</p>
  if (post.source === 'postzen') return <p className="t-body-m l2">Made in PostZen before the switch to Metricool: change it in PostZen.</p>
  return <div className="flex flex-col gap-5">
    <div><div className="t-label l2 mb-2">MOVE TO</div><When slots={data.slots} at={at} setAt={setAt} /></div>
    {at && <SlideToConfirm key={at} onConfirm={() => go({ action: 'move', postId: post.id, run: post.run, at }, `Asked to move to ${label(at)}`)} successLabel="Asked">{`Slide to move to ${label(at).replace(' ET', '')}`}</SlideToConfirm>}
    {!del ? <Button variant="text" className="self-center" onClick={() => setDel(true)}>Delete this post…</Button>
      : <SlideToConfirm onConfirm={() => go({ action: 'delete', postId: post.id, run: post.run }, 'Asked to delete')} successLabel="Asked">Slide to delete</SlideToConfirm>}
  </div>
}

export function PostTab({ toaster }: { toaster: Toaster }) {
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(''), [open, setOpen] = useState<null | { run?: Run; post?: Post }>(null)
  const load = () => call<Data>().then(setD, e => setErr(e.message))
  useEffect(() => { load() }, [])
  if (err) return <Card className="mx-4 mt-6 p-5"><div className="t-title-m">Couldn't load posts</div><p className="t-body-m l2 mt-1">{err}</p><Button className="mt-4" onClick={() => { setErr(''); load() }}>Try again</Button></Card>
  if (!d) return <p className="t-body-m l2 mx-4 mt-6">Reading posts…</p>
  const now = Date.now(), up = d.posts.filter(p => p.status !== 'published' && Date.parse(p.at) > now - 864e5).sort((a, b) => a.at.localeCompare(b.at))
  const past = d.posts.filter(p => p.status === 'published').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8), ready = d.runs.filter(r => !r.posted)
  const done = () => { setOpen(null); load() }
  return <>
    <p className="t-body-m l2 mx-4 mt-4">Metricool · {d.month} of {d.limit} posts this month{d.synced ? ` · synced ${new Date(d.synced).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : ''}</p>
    {d.requests.length > 0 && <><H2>Asked</H2><div className="group mx-4">{d.requests.map((q, i) => <Row key={q.id} i={i} title={`${nice(q.run)} · ${q.action}`} sub={q.status === 'failed' ? q.result ?? 'Failed' : q.at ? label(q.at) : 'waiting for Claude'} right={<Pill s={q.status} />} />)}</div></>}
    <H2>Ready to post</H2>
    {ready.length ? <div className="group mx-4">{ready.map((r, i) => <Row key={r.run} i={i} title={nice(r.run)} sub={r.error ?? r.caption.split('\n')[0]} onClick={() => setOpen({ run: r })}
      right={<span className="t-label" style={{ color: r.error ? 'var(--red)' : 'var(--m3-primary)' }}>{r.error ? 'Fix' : 'Post'}</span>} />)}</div>
      : <p className="t-body-m l2 mx-4">Nothing waiting. A /gen run with a caption.md shows up here.</p>}
    <H2>Coming up</H2>
    {up.length ? <div className="group mx-4">{up.map((p, i) => <Row key={p.id} i={i} title={nice(p.run)} sub={label(p.at)} right={<Pill s={p.status} />} onClick={() => setOpen({ post: p })} />)}</div>
      : <p className="t-body-m l2 mx-4">Nothing scheduled.</p>}
    {past.length > 0 && <><H2>Posted</H2><div className="group mx-4">{past.map((p, i) => <Row key={p.id} i={i} title={nice(p.run)} sub={label(p.at)} right={<Pill s={p.status} />} />)}</div></>}
    <Sheet open={!!open} onOpenChange={o => { if (!o) setOpen(null) }}>
      {open?.run && <><SheetTitle>{nice(open.run.run)}</SheetTitle><SheetDescription>Ask Claude to schedule this reel in Metricool</SheetDescription>
        <div className="mt-5 px-6"><NewPost run={open.run} data={d} toaster={toaster} done={done} /></div></>}
      {open?.post && <><SheetTitle>{nice(open.post.run)}</SheetTitle><SheetDescription>{label(open.post.at)} · {ST[open.post.status]?.[0] ?? open.post.status}</SheetDescription>
        <div className="mt-5 px-6"><Manage post={open.post} data={d} toaster={toaster} done={done} /></div></>}
    </Sheet>
  </>
}
