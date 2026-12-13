// Post tab: every PostZen post, runs ready to post, and the sheet that schedules / moves / deletes one.
// Rules (postzen SKILL): Mon 2 pm / Wed 12:30 / Thu 12:30 ET slots, full-res file, sound, caption checks, a deliberate confirm.
import { useEffect, useState, type ReactNode } from 'react'
import { Button, Card, Sheet, SheetTitle, SheetDescription, SlideToConfirm, createToaster } from './m3'
import { etIso, label } from '../../lib/post'

type Run = { run: string; caption: string; firstComment: string; tags: number; error?: string; posted: boolean }
type Post = { id: string; at: string; status: string; run?: string; title?: string }
type Data = { connected: boolean; runs: Run[]; posts: Post[]; slots: string[] }
type Toaster = ReturnType<typeof createToaster>

async function call<T>(body?: object): Promise<T> {
  const r = await fetch('/api/post', body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  if (r.status === 401) { location.href = '/login'; throw new Error('Log in again') }
  const j = await r.json().catch(() => ({ error: 'No answer from the server' }))
  if (!r.ok || j.error) throw new Error(j.error || 'Failed')
  return j
}
const nice = (run?: string) => run ? run.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : 'Post'
const ST: Record<string, [string, string]> = { scheduled: ['Scheduled', 'var(--green)'], published: ['Posted', 'var(--gray)'], draft: ['Draft', 'var(--orange)'], failed: ['Failed', 'var(--red)'] }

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
/** PUT to PostZen's presigned URL straight from the phone (no size limit from Vercel). */
function upload(url: string, file: File, onPct: (n: number) => void) {
  return new Promise<void>((ok, no) => {
    const x = new XMLHttpRequest(); x.open('PUT', url); x.setRequestHeader('Content-Type', 'video/mp4')
    x.upload.onprogress = e => e.lengthComputable && onPct(Math.round(e.loaded / e.total * 100))
    x.onload = () => x.status < 300 ? ok() : no(new Error(`Upload failed (${x.status})`)); x.onerror = () => no(new Error('Upload failed (network)')); x.send(file)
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
    const { uploadUrl, publicUrl } = await call<{ uploadUrl: string; publicUrl: string }>({ action: 'presign', filename: file!.name })
    setPct(0); await upload(uploadUrl, file!, setPct)
    const r = await call<{ id: string }>({ action: 'create', run: run.run, url: publicUrl, at, mode: 'schedule' })
    toaster('Scheduled', { description: `${nice(run.run)} · ${label(at)} · ${r.id}` }); done()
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
      : <SlideToConfirm key={at + file!.name} onConfirm={() => send().catch(e => { setPct(-1); toaster('Not sent', { description: e.message, error: true }); throw e })} pendingLabel={pct >= 0 && pct < 100 ? `Uploading ${pct}%` : 'Sending…'} successLabel="Scheduled">Slide to schedule</SlideToConfirm>}
  </div>
}

function Manage({ post, data, toaster, done }: { post: Post; data: Data; toaster: Toaster; done: () => void }) {
  const [at, setAt] = useState(''), [del, setDel] = useState(false)
  const go = (body: object, msg: string) => call(body).then(() => { toaster(msg, { description: nice(post.run) }); done() }, e => { toaster('Not changed', { description: e.message, error: true }); throw e })
  if (post.status !== 'scheduled' && post.status !== 'draft') return <p className="t-body-m l2">Posted posts can't be changed here.</p>
  return <div className="flex flex-col gap-5">
    <div><div className="t-label l2 mb-2">MOVE TO</div><When slots={data.slots} at={at} setAt={setAt} /></div>
    {at && <SlideToConfirm key={at} onConfirm={() => go({ action: 'move', id: post.id, run: post.run, at }, `Moved to ${label(at)}`)} successLabel="Moved">{`Slide to move to ${label(at).replace(' ET', '')}`}</SlideToConfirm>}
    {!del ? <Button variant="text" className="self-center" onClick={() => setDel(true)}>Delete this post…</Button>
      : <SlideToConfirm onConfirm={() => go({ action: 'delete', id: post.id, run: post.run }, 'Deleted')} successLabel="Deleted">Slide to delete</SlideToConfirm>}
  </div>
}

export function PostTab({ toaster }: { toaster: Toaster }) {
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState(''), [open, setOpen] = useState<null | { run?: Run; post?: Post }>(null)
  const load = () => call<Data>().then(setD, e => setErr(e.message))
  useEffect(() => { load() }, [])
  if (err) return <Card className="mx-4 mt-6 p-5"><div className="t-title-m">Couldn't load posts</div><p className="t-body-m l2 mt-1">{err}</p><Button className="mt-4" onClick={() => { setErr(''); load() }}>Try again</Button></Card>
  if (!d) return <p className="t-body-m l2 mx-4 mt-6">Reading PostZen…</p>
  const now = Date.now(), up = d.posts.filter(p => p.status !== 'published' && Date.parse(p.at) > now - 864e5).sort((a, b) => a.at.localeCompare(b.at))
  const past = d.posts.filter(p => p.status === 'published').sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8), ready = d.runs.filter(r => !r.posted)
  const done = () => { setOpen(null); load() }
  return <>
    {!d.connected && <Card className="mx-4 mt-6 p-5"><div className="t-title-m">PostZen not connected</div><p className="t-body-m l2 mt-1">Add POSTZEN_API_KEY on Vercel (Production + Preview). Until then nothing can be posted from here.</p></Card>}
    <H2>Ready to post</H2>
    {ready.length ? <div className="group mx-4">{ready.map((r, i) => <Row key={r.run} i={i} title={nice(r.run)} sub={r.error ?? r.caption.split('\n')[0]} onClick={d.connected ? () => setOpen({ run: r }) : undefined}
      right={<span className="t-label" style={{ color: r.error ? 'var(--red)' : 'var(--m3-primary)' }}>{r.error ? 'Fix' : 'Post'}</span>} />)}</div>
      : <p className="t-body-m l2 mx-4">Nothing waiting. A /gen run with a caption.md shows up here.</p>}
    <H2>Coming up</H2>
    {up.length ? <div className="group mx-4">{up.map((p, i) => <Row key={p.id} i={i} title={p.run ? nice(p.run) : p.title || 'Post'} sub={label(p.at)} right={<Pill s={p.status} />} onClick={d.connected ? () => setOpen({ post: p }) : undefined} />)}</div>
      : <p className="t-body-m l2 mx-4">Nothing scheduled.</p>}
    {past.length > 0 && <><H2>Posted</H2><div className="group mx-4">{past.map((p, i) => <Row key={p.id} i={i} title={p.run ? nice(p.run) : p.title || 'Post'} sub={label(p.at)} right={<Pill s={p.status} />} />)}</div></>}
    <Sheet open={!!open} onOpenChange={o => { if (!o) setOpen(null) }}>
      {open?.run && <><SheetTitle>{nice(open.run.run)}</SheetTitle><SheetDescription>Schedule this reel on Instagram</SheetDescription>
        <div className="mt-5 px-6"><NewPost run={open.run} data={d} toaster={toaster} done={done} /></div></>}
      {open?.post && <><SheetTitle>{open.post.run ? nice(open.post.run) : open.post.title || 'Post'}</SheetTitle><SheetDescription>{label(open.post.at)} · {ST[open.post.status]?.[0] ?? open.post.status}</SheetDescription>
        <div className="mt-5 px-6"><Manage post={open.post} data={d} toaster={toaster} done={done} /></div></>}
    </Sheet>
  </>
}
