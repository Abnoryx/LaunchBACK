// Annotate: point at things in a scene clip, say what to change, send it to the session that built it.
// Each scene preview may carry a hit map (made by workflows/video/edit_room/hitmaps.py in the runner):
//   hit  = PNG, frames stacked top to bottom, each frame w x h, red channel = element number k (0 = nothing)
//   meta = { fps, w, h, frames, layers: [{ k, id, i, name, text?, in, out }] }   (in/out in seconds of the clip)
// With a hit map a tap outlines the exact element; without one (AI footage) the whole clip is one thing and the note is a point.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react'
import { Button, Card } from './m3'

export type Layer = { k: number; id: string; i: number; name: string; text?: string; in: number; out: number }
export type HitMeta = { fps: number; w: number; h: number; frames: number; layers: Layer[] }
export type Scene = { scene: string; url: string; dur: number; hit?: string; meta?: HitMeta }
export type Note = { id: string; n: number; scene: string; t: number; x: number; y: number; mode: 'element' | 'precise' | 'frame'
  layer?: { id: string; i: number; name: string }; lasso?: [number, number][]; bbox?: [number, number, number, number]; note: string }
type Pick = Omit<Note, 'id' | 'n' | 'note'>

const QUICK = ['Bigger', 'Smaller', 'Faster', 'Slower', 'Brighter', 'Different colour', 'Move it', 'Remove it']
export const promptOf = (notes: Note[]) => notes.map(p => `${p.n}. ${p.layer ? `${p.layer.name} (${p.layer.id})` : p.mode === 'frame' ? 'Whole frame' : `Point (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`} in ${p.scene} at ${p.t.toFixed(2)}s: "${p.note}"`).join('\n')

/** The hit map as label numbers, read once per scene. null while loading or if there is none. */
function useHits(s: Scene) {
  const [lab, setLab] = useState<Uint8ClampedArray | null>(null)
  useEffect(() => { setLab(null); if (!s.hit || !s.meta) return
    const img = new Image(); img.crossOrigin = 'anonymous'
    img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true })!
      g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, img.width, img.height).data, out = new Uint8ClampedArray(img.width * img.height)
      for (let p = 0; p < out.length; p++) out[p] = d[p * 4]; setLab(out) }
    img.src = s.hit }, [s.hit])
  return lab
}

export function Annotate({ scenes, notes, setNotes }: { scenes: Scene[]; notes: Note[]; setNotes: (n: Note[]) => void }) {
  const [si, setSi] = useState(0), s = scenes[si], m = s.meta, lab = useHits(s)
  const v = useRef<HTMLVideoElement>(null), cv = useRef<HTMLCanvasElement>(null), path = useRef<[number, number][]>([])
  const [t, setT] = useState(0), [play, setPlay] = useState(false), [mode, setMode] = useState<'tap' | 'draw'>('tap'), [pick, setPick] = useState<Pick | null>(null), [text, setText] = useState(''), [broken, setBroken] = useState(false)
  const frame = (tt: number) => m ? Math.min(m.frames - 1, Math.max(0, Math.round(tt * m.fps))) : 0
  const at = (fr: number, x: number, y: number) => !lab || !m ? 0 : lab[(fr * m.h + Math.min(m.h - 1, Math.floor(y * m.h))) * m.w + Math.min(m.w - 1, Math.floor(x * m.w))]
  const layerOf = (k: number) => m?.layers.find(l => l.k === k)

  useEffect(() => { setPick(null); setT(0); setPlay(false); setBroken(false) }, [si])
  useEffect(() => { const el = v.current; if (!el) return; let raf = 0
    const tick = () => { setT(el.currentTime); raf = requestAnimationFrame(tick) }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf) }, [si])

  /* draw: outline of the picked element (its pixels in this frame), the lasso, numbered pins */
  useEffect(() => { const c = cv.current; if (!c) return; const r = c.getBoundingClientRect(); c.width = r.width * devicePixelRatio; c.height = r.height * devicePixelRatio
    const g = c.getContext('2d')!; g.scale(devicePixelRatio, devicePixelRatio); g.clearRect(0, 0, r.width, r.height)
    if (pick?.layer && lab && m) { const fr = frame(t), want = m.layers.find(l => l.id === pick.layer!.id)?.k ?? -1
      const sx = r.width / m.w, sy = r.height / m.h; g.fillStyle = 'rgba(179,197,255,.28)'; g.strokeStyle = '#b3c5ff'; g.lineWidth = 2
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { if (at(fr, (x + .5) / m.w, (y + .5) / m.h) !== want) continue
        g.fillRect(x * sx, y * sy, sx + .5, sy + .5)
        const edge = (dx: number, dy: number) => at(fr, (x + dx + .5) / m.w, (y + dy + .5) / m.h) !== want || x + dx < 0 || y + dy < 0 || x + dx >= m.w || y + dy >= m.h
        g.beginPath(); if (edge(-1, 0)) { g.moveTo(x * sx, y * sy); g.lineTo(x * sx, (y + 1) * sy) } if (edge(1, 0)) { g.moveTo((x + 1) * sx, y * sy); g.lineTo((x + 1) * sx, (y + 1) * sy) }
        if (edge(0, -1)) { g.moveTo(x * sx, y * sy); g.lineTo((x + 1) * sx, y * sy) } if (edge(0, 1)) { g.moveTo(x * sx, (y + 1) * sy); g.lineTo((x + 1) * sx, (y + 1) * sy) } g.stroke() } }
    const lasso = pick?.lasso ?? (path.current.length ? path.current : null)
    if (lasso) { g.strokeStyle = '#ffb870'; g.lineWidth = 2.5; g.setLineDash([6, 4]); g.beginPath(); lasso.forEach(([x, y], i) => i ? g.lineTo(x * r.width, y * r.height) : g.moveTo(x * r.width, y * r.height)); if (pick) g.closePath(); g.stroke(); g.setLineDash([]) }
    if (pick && !pick.layer && pick.mode === 'precise') { g.fillStyle = '#ffb4ab'; g.beginPath(); g.arc(pick.x * r.width, pick.y * r.height, 8, 0, 7); g.fill() }
    for (const p of notes.filter(p => p.scene === s.scene && Math.abs(p.t - t) < .6)) { const x = p.x * r.width, y = p.y * r.height
      g.fillStyle = '#ffb4ab'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = '#690005'; g.font = '700 12px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(p.n), x, y + .5) }
  }, [pick, t, lab, notes, si])

  const norm = (e: RPE): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); const c = (n: number) => +Math.min(1, Math.max(0, n)).toFixed(3); return [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)] }
  const bboxOf = (k: number, fr: number): Pick['bbox'] => { if (!m) return undefined; let x0 = 1, y0 = 1, x1 = 0, y1 = 0
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (at(fr, (x + .5) / m.w, (y + .5) / m.h) === k) { x0 = Math.min(x0, x / m.w); y0 = Math.min(y0, y / m.h); x1 = Math.max(x1, (x + 1) / m.w); y1 = Math.max(y1, (y + 1) / m.h) }
    return x1 > x0 ? [+x0.toFixed(3), +y0.toFixed(3), +x1.toFixed(3), +y1.toFixed(3)] : undefined }
  const choose = (k: number, x: number, y: number, lasso?: [number, number][]) => { const tt = +(v.current?.currentTime ?? t).toFixed(2), L = layerOf(k)
    setPick(L ? { scene: s.scene, t: tt, x: +x.toFixed(3), y: +y.toFixed(3), mode: 'element', layer: { id: L.id, i: L.i, name: L.name }, lasso, bbox: bboxOf(k, frame(tt)) }
      : { scene: s.scene, t: tt, x: +x.toFixed(3), y: +y.toFixed(3), mode: 'precise', lasso }) }
  const down = (e: RPE) => { v.current?.pause(); setPlay(false); if (mode === 'draw') { (e.target as Element).setPointerCapture(e.pointerId); path.current = [norm(e)]; setPick(null) } }
  const moveP = (e: RPE) => { if (mode === 'draw' && path.current.length) { path.current.push(norm(e)); setT(v.current?.currentTime ?? t) } }
  const up = (e: RPE) => {
    if (mode === 'tap') { const [x, y] = norm(e); return choose(at(frame(v.current?.currentTime ?? t), x, y), x, y) }
    const poly = path.current; path.current = []; if (poly.length < 3) return
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length
    if (!lab || !m) return choose(0, cx, cy, poly)
    const P = new Path2D(); poly.forEach(([x, y], i) => i ? P.lineTo(x * m.w, y * m.h) : P.moveTo(x * m.w, y * m.h)); P.closePath()
    const g = document.createElement('canvas').getContext('2d')!, fr = frame(v.current?.currentTime ?? t), count = new Map<number, number>()
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (g.isPointInPath(P, x + .5, y + .5)) { const k = at(fr, (x + .5) / m.w, (y + .5) / m.h); if (k) count.set(k, (count.get(k) ?? 0) + 1) }
    const best = [...count].sort((a, b) => b[1] - a[1])[0]; choose(best ? best[0] : 0, cx, cy, poly) }
  const fromList = (L: Layer) => { const el = v.current; if (el && (el.currentTime < L.in || el.currentTime > L.out)) { el.currentTime = Math.min(L.out, L.in + Math.min(.3, (L.out - L.in) / 2)); setT(el.currentTime) }
    el?.pause(); setPlay(false); const tt = el?.currentTime ?? t, b = bboxOf(L.k, frame(tt))
    setPick({ scene: s.scene, t: +tt.toFixed(2), x: b ? +((b[0] + b[2]) / 2).toFixed(3) : .5, y: b ? +((b[1] + b[3]) / 2).toFixed(3) : .5, mode: 'element', layer: { id: L.id, i: L.i, name: L.name }, bbox: b }) }
  const add = () => { if (!pick || !text.trim()) return; setNotes([...notes, { ...pick, id: 'n' + Date.now().toString(36), n: (notes.at(-1)?.n ?? 0) + 1, note: text.trim() }]); setPick(null); setText('') }
  const vis = useMemo(() => m?.layers.filter(l => l.out > l.in) ?? [], [m])

  return <div className="flex flex-col gap-3">
    <div className="flex flex-wrap gap-2">{scenes.map((x, i) => <button key={x.scene} onClick={() => setSi(i)} className={`m3-seg-item !rounded-full ${i === si ? 'on' : ''}`}>{x.scene}{notes.some(p => p.scene === x.scene) ? ' •' : ''}</button>)}</div>
    {broken ? <div className="grid aspect-[9/16] w-full place-items-center rounded-2xl bg-[var(--m3-c-high)] t-body-m l2">Preview missing</div>
      : <div className="relative overflow-hidden rounded-2xl bg-black">
        <video ref={v} key={s.url} src={s.url} playsInline loop className="block aspect-[9/16] w-full object-contain" onError={() => setBroken(true)} onPlay={() => setPlay(true)} onPause={() => setPlay(false)} />
        <canvas ref={cv} className="absolute inset-0 size-full touch-none" onPointerDown={down} onPointerMove={moveP} onPointerUp={up} />
      </div>}
    <div className="flex items-center gap-3">
      <Button size="sm" variant="filled" onClick={() => { const el = v.current; if (!el) return; el.paused ? (setPick(null), el.play()) : el.pause() }}>{play ? 'Pause' : 'Play'}</Button>
      <input type="range" min={0} max={s.dur || 1} step={0.01} value={t} onChange={e => { const el = v.current; if (el) { el.pause(); el.currentTime = +e.target.value; setT(+e.target.value) } }} className="flex-1" />
      <span className="t-label w-12 text-right tabular-nums">{t.toFixed(2)}s</span>
    </div>
    <div className="flex gap-2">
      <Button size="sm" variant={mode === 'tap' ? 'filled' : 'tonal'} onClick={() => setMode('tap')}>Tap</Button>
      <Button size="sm" variant={mode === 'draw' ? 'filled' : 'tonal'} onClick={() => setMode('draw')}>Draw</Button>
      <Button size="sm" onClick={() => { v.current?.pause(); setPick({ scene: s.scene, t: +(v.current?.currentTime ?? t).toFixed(2), x: .5, y: .5, mode: 'frame' }) }}>Whole frame</Button>
    </div>
    {!m && <p className="t-body-s l2">No element map for this clip: taps mark a point, and the session works out what's there.</p>}
    {m && !lab && <p className="t-body-s l2">Loading element map…</p>}

    {pick && <Card className="p-4">
      <div className="t-title-m">{pick.layer ? pick.layer.name : pick.mode === 'frame' ? 'Whole frame' : 'This spot'}</div>
      <div className="t-body-s l2">{pick.layer ? `${pick.layer.id} · ` : ''}{s.scene} at {pick.t.toFixed(2)}s{pick.lasso ? ' · circled' : ''}</div>
      <div className="mt-2 flex flex-wrap gap-1.5">{QUICK.map(q => <button key={q} onClick={() => setText(text ? `${text}, ${q.toLowerCase()}` : q)} className="m3-seg-item !h-8 !rounded-full !px-3">{q}</button>)}</div>
      <textarea autoFocus value={text} onChange={e => setText(e.target.value)} placeholder="What should change? e.g. make it glow pink" className="mt-2 block min-h-16 w-full rounded-xl bg-[var(--m3-c-highest)] p-3" />
      <div className="mt-2 flex gap-2"><Button variant="filled" disabled={!text.trim()} onClick={add}>Add note {(notes.at(-1)?.n ?? 0) + 1}</Button><Button variant="text" onClick={() => setPick(null)}>Cancel</Button></div>
    </Card>}

    {vis.length > 0 && <details open><summary className="t-title-m cursor-pointer">Elements ({vis.length})</summary>
      <div className="mt-2 flex flex-col gap-1">{vis.map(L => { const on = t >= L.in && t <= L.out, sel = pick?.layer?.id === L.id
        return <button key={L.id} onClick={() => fromList(L)} className={`cell !min-h-11 !py-1.5 ${sel ? '!bg-[var(--m3-secondary-c)]' : ''}`}>
          <div className="w-28 shrink-0 truncate t-body-s" style={{ opacity: on ? 1 : .55 }}>{L.text ? `“${L.text}”` : L.name}</div>
          <div className="relative h-2 flex-1 rounded-full bg-[var(--m3-c-highest)]">
            <div className="absolute inset-y-0 rounded-full bg-[var(--m3-primary)]" style={{ left: L.in / (s.dur || 1) * 100 + '%', width: Math.max(1, (L.out - L.in) / (s.dur || 1) * 100) + '%', opacity: on ? 1 : .5 }} />
            <div className="absolute -inset-y-1 w-0.5 bg-white" style={{ left: t / (s.dur || 1) * 100 + '%' }} />
          </div></button> })}</div></details>}
  </div>
}
