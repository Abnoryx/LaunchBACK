// Audio tab (Phase 3): per /gen run, copy the script, upload your own take (ElevenLabs free plan: no API voices), pick music and SFX.
// Saved in gen/runs/<run>/audio.json (+ takeN.mp3); /gen reads it at the voice and audio steps.
import { useEffect, useRef, useState } from 'react'
import { Button, Card, Sheet, SheetTitle, SheetDescription, createToaster } from './m3'

type Audio = { take?: string; music?: 'off' | 'subtle' | 'upbeat' | 'dark'; music_note?: string; sfx?: 'auto' | 'off'; sfx_note?: string; sfx_like?: string[] }
type Run = { run: string; idea: string; script: string; takes: string[]; audio: Audio; posted: boolean }
type Toaster = ReturnType<typeof createToaster>
const RUNS = 'workflows/video/gen/runs/', SFX = 'workflows/video/library/sfx/'
const play = (path: string) => `/api/audio?f=${encodeURIComponent(path)}`
const MUSIC: [Audio['music'] & string, string][] = [['off', 'Off'], ['subtle', 'Subtle'], ['upbeat', 'Upbeat'], ['dark', 'Dark / tense']]

async function call(body?: object, q = ''): Promise<any> {
  const r = await fetch('/api/audio' + q, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  if (r.status === 401) { location.href = '/login'; throw new Error('Log in again') }
  const j = await r.json().catch(() => ({ error: r.status === 413 ? 'File too big' : 'No answer from the server' }))
  if (!r.ok || j.error) throw new Error(j.error || 'Failed'); return j
}
const b64 = (f: File) => new Promise<string>((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1]); fr.onerror = () => no(new Error('Could not read the file')); fr.readAsDataURL(f) })

function RunSheet({ r, sfx, toaster, reload, close }: { r: Run; sfx: string[]; toaster: Toaster; reload: () => Promise<void>; close: () => void }) {
  const [script, setScript] = useState<string | null>(null), [busy, setBusy] = useState(''), [a, setA] = useState<Audio>(r.audio), [open, setOpen] = useState('')
  const [mn, setMn] = useState(r.audio.music_note ?? ''), [sn, setSn] = useState(r.audio.sfx_note ?? ''), file = useRef<HTMLInputElement>(null), au = useRef<HTMLAudioElement | null>(null)
  useEffect(() => { call(undefined, `?run=${r.run}`).then(j => setScript(j.script), () => setScript('')) }, [r.run])
  useEffect(() => () => au.current?.pause(), [])
  const set = (change: object, msg: string) => { setBusy('set'); return call({ action: 'set', run: r.run, change }).then(j => { setA(j.audio); toaster(msg); reload() }, e => toaster('Not saved', { description: e.message, error: true })).finally(() => setBusy('')) }
  const upload = async (f?: File) => { if (!f) return; if (f.size > 3.2e6) return toaster('Too big', { description: 'Export the take as mp3 (under 3 MB).', error: true })
    setBusy('take'); try { const j = await call({ action: 'take', run: r.run, name: f.name, data: await b64(f) }); setA({ ...a, take: j.take }); toaster(`${j.take} saved`, { description: 'Set as the take to use' }); await reload() }
    catch (e) { toaster('Not uploaded', { description: (e as Error).message, error: true }) } finally { setBusy(''); if (file.current) file.current.value = '' } }
  const hear = (path: string) => { au.current?.pause(); au.current = new Audio(play(path)); au.current.play() }
  const folders = [...new Set(sfx.map(f => f.split('/').slice(0, -1).join('/')))]
  const liked = new Set(a.sfx_like ?? [])
  return <Sheet open onOpenChange={o => !o && close()}>
    <SheetTitle>{r.run}</SheetTitle>{r.idea && <SheetDescription>{r.idea}</SheetDescription>}
    <div className="flex flex-col gap-4 px-6 pb-8 pt-4">
      <Card className="p-4"><div className="flex items-center justify-between"><div className="t-title-m">Script</div>
        <Button size="sm" disabled={!script} onClick={() => navigator.clipboard.writeText(script!).then(() => toaster('Script copied', { description: 'Paste it into ElevenLabs' }))}>Copy</Button></div>
        <pre className="t-body-s mt-2 max-h-56 overflow-auto whitespace-pre-wrap font-[inherit]">{script ?? 'Loading…'}</pre></Card>

      <Card className="p-4"><div className="t-title-m">Voice take</div><p className="t-body-s l2">Record it in ElevenLabs, export mp3, upload here. The newest upload is used unless you pick another.</p>
        <div className="mt-2 flex flex-col gap-2">{r.takes.map(t => <div key={t} className="flex items-center gap-2">
          <audio controls preload="none" src={play(RUNS + r.run + '/' + t)} className="h-9 min-w-0 flex-1" />
          {a.take === t ? <span className="t-label w-16 text-center">Using ✓</span> : <Button size="sm" disabled={!!busy} onClick={() => set({ take: t }, `Using ${t}`)}>Use</Button>}</div>)}
          {!r.takes.length && <p className="t-body-s l2">No take yet.</p>}</div>
        <input ref={file} type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,.mp3,.m4a,.wav" className="hidden" onChange={e => upload(e.target.files?.[0])} />
        <Button variant="filled" className="mt-3 w-full" disabled={!!busy} onClick={() => file.current?.click()}>{busy === 'take' ? 'Uploading…' : 'Upload a take'}</Button></Card>

      <Card className="p-4"><div className="t-title-m">Music</div>
        <div className="mt-2 flex flex-wrap gap-2">{MUSIC.map(([v, l]) => <button key={v} disabled={!!busy} onClick={() => set({ music: v }, `Music: ${l}`)} className={`m3-seg-item !h-9 !rounded-full !px-4 ${(a.music ?? 'subtle') === v ? 'on' : ''}`}>{l}</button>)}</div>
        <textarea value={mn} onChange={e => setMn(e.target.value)} onBlur={() => mn !== (a.music_note ?? '') && set({ music_note: mn }, 'Music note saved')} placeholder="Notes, e.g. soft piano, no drums" className="mt-2 block min-h-14 w-full rounded-xl bg-[var(--m3-c-highest)] p-3" /></Card>

      <Card className="p-4"><div className="t-title-m">Sound effects</div>
        <div className="mt-2 flex gap-2">{([['auto', 'EarnEdits pack'], ['off', 'None']] as const).map(([v, l]) => <button key={v} disabled={!!busy} onClick={() => set({ sfx: v }, `SFX: ${l}`)} className={`m3-seg-item !h-9 !rounded-full !px-4 ${(a.sfx ?? 'auto') === v ? 'on' : ''}`}>{l}</button>)}</div>
        <textarea value={sn} onChange={e => setSn(e.target.value)} onBlur={() => sn !== (a.sfx_note ?? '') && set({ sfx_note: sn }, 'SFX note saved')} placeholder="Notes, e.g. fewer whooshes, cash sound on the price" className="mt-2 block min-h-14 w-full rounded-xl bg-[var(--m3-c-highest)] p-3" />
        <p className="t-body-s l2 mt-2">Star sounds you want used first ({liked.size} starred).</p>
        {folders.map(fo => <details key={fo} open={open === fo} onToggle={e => (e.target as HTMLDetailsElement).open && setOpen(fo)} className="mt-1">
          <summary className="t-body-m cursor-pointer py-1">{fo.split('/').pop()} <span className="l2">({sfx.filter(f => f.startsWith(fo + '/')).length})</span></summary>
          {open === fo && <div className="flex flex-col">{sfx.filter(f => f.startsWith(fo + '/')).map(f => <div key={f} className="flex items-center gap-2 py-0.5">
            <Button size="sm" variant="text" onClick={() => hear(SFX + f)}>▶</Button><span className="t-body-s min-w-0 flex-1 truncate">{f.split('/').pop()!.replace(/\.(mp3|wav)$/i, '')}</span>
            <Button size="sm" variant="text" disabled={!!busy} onClick={() => set({ like: f }, liked.has(f) ? 'Unstarred' : 'Starred')}>{liked.has(f) ? '★' : '☆'}</Button></div>)}</div>}
        </details>)}</Card>
    </div>
  </Sheet>
}

export function AudioTab({ toaster }: { toaster: Toaster }) {
  const [d, setD] = useState<{ runs: Run[]; sfx: string[] } | null>(null), [err, setErr] = useState(''), [open, setOpen] = useState('')
  const load = () => call().then(setD, e => setErr(e.message))
  useEffect(() => { load() }, [])
  if (err) return <Card className="mx-4 mt-6 p-5"><div className="t-title-m">Couldn't load</div><p className="t-body-m l2 mt-1">{err}</p><Button className="mt-3" onClick={() => { setErr(''); load() }}>Try again</Button></Card>
  if (!d) return <p className="t-body-m l2 mx-4 mt-6">Reading the runs…</p>
  const cur = d.runs.find(r => r.run === open)
  const line = (r: Run) => [r.takes.length ? `${r.takes.length} take${r.takes.length > 1 ? 's' : ''}${r.audio.take ? `, using ${r.audio.take}` : ''}` : 'no take yet', `music ${r.audio.music ?? 'subtle'}`, r.audio.sfx === 'off' ? 'no SFX' : 'SFX on'].join(' · ')
  return <div className="mx-4 flex flex-col gap-2">
    {d.runs.map(r => <button key={r.run} onClick={() => setOpen(r.run)} className="press rounded-[22px] p-3.5 text-left" style={{ background: 'var(--bg2)', opacity: r.posted ? .6 : 1 }}>
      <div className="t-head">{r.run}{r.posted ? ' · posted' : ''}</div>{r.idea && <div className="t-foot l2 mt-0.5 line-clamp-2">{r.idea}</div>}<div className="t-cap l2 mt-1">{line(r)}</div></button>)}
    {cur && <RunSheet r={cur} sfx={d.sfx} toaster={toaster} reload={load} close={() => setOpen('')} />}
  </div>
}
