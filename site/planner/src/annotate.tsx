// Annotate: point at things in a scene clip, say what to change, send it to the session that built it.
// Each scene preview may carry a hit map (made by workflows/video/edit_room/hitmaps.py in the runner):
//   hit  = PNG, frames stacked top to bottom, each frame w x h, red channel = element number k (0 = nothing)
//   meta = { fps, w, h, frames, layers: [{ k, id, i, name, text?, in, out }] }   (in/out in seconds of the clip)
// With a hit map a tap outlines the exact element; without one (AI footage) the whole clip is one thing and the note is a point.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE, type ReactNode } from 'react'
import { Button, Card } from './m3'

export type Layer = { k: number; id: string; i: number; name: string; raw?: string; text?: string; in: number; out: number }
export type HitMeta = { fps: number; w: number; h: number; frames: number; layers: Layer[] }
export type Scene = { scene: string; url: string; dur: number; hit?: string; meta?: HitMeta }
export type Note = { id: string; n: number; scene: string; t: number; x: number; y: number; mode: 'element' | 'precise' | 'frame'
  layer?: { id: string; i: number; name: string }; layers?: { id: string; i: number; name: string }[]; lasso?: [number, number][]; bbox?: [number, number, number, number]; note: string }
type Pick = Omit<Note, 'id' | 'n' | 'note'>

const QUICK = ['Bigger', 'Smaller', 'Faster', 'Slower', 'Brighter', 'Different colour', 'Move it', 'Remove it']
const who = (p: Pick) => (p.layers ?? (p.layer ? [p.layer] : [])).map(l => `${l.name} (${l.id})`).join(' + ')
export const promptOf = (notes: Note[]) => notes.map(p => `${p.n}. ${p.layer ? who(p) : p.mode === 'frame' ? 'Whole frame' : `Point (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`} in ${p.scene} at ${p.t.toFixed(2)}s: "${p.note}"`).join('\n')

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

/** Plain names for elements: AE layer names ("Shape Layer 2", "astronaut-space-...png") are not readable.
 *  Text -> its words in quotes; a shape behind a text -> Box behind "TEXT"; files -> 2 words + (image/GIF/clip); solids -> Background. */
export function friendly(m: HitMeta, lab: Uint8ClampedArray): Layer[] {
  const n = m.w * m.h, K = Math.max(0, ...m.layers.map(l => l.k)) + 1, bb = new Float32Array(m.frames * K * 4).fill(-1), px = new Float64Array(K)
  for (let f = 0; f < m.frames; f++) for (let p = 0; p < n; p++) { const k = lab[f * n + p]; if (!k) continue; px[k]++
    const x = p % m.w, y = (p / m.w) | 0, o = (f * K + k) * 4
    if (bb[o] < 0) { bb[o] = x; bb[o + 1] = y; bb[o + 2] = x; bb[o + 3] = y } else { bb[o] = Math.min(bb[o], x); bb[o + 1] = Math.min(bb[o + 1], y); bb[o + 2] = Math.max(bb[o + 2], x); bb[o + 3] = Math.max(bb[o + 3], y) } }
  const quote = (t: string) => `“${t.length > 22 ? t.slice(0, 21) + '…' : t}”`, cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
  const texts = m.layers.filter(l => l.text)
  const behind = (k: number) => { let best = '', most = 0   // the text whose middle sits inside this shape in the most frames
    for (const T of texts) { let c = 0; for (let f = 0; f < m.frames; f++) { const a = (f * K + k) * 4, b = (f * K + T.k) * 4
      if (bb[a] < 0 || bb[b] < 0) continue; const cx = (bb[b] + bb[b + 2]) / 2, cy = (bb[b + 1] + bb[b + 3]) / 2
      if (cx >= bb[a] && cx <= bb[a + 2] && cy >= bb[a + 1] && cy <= bb[a + 3]) c++ }
      if (c > most) { most = c; best = T.text! } }
    return best }
  const name = (l: Layer & { cover?: number }) => {
    if (l.text) return quote(l.text.replace(/\s+/g, ' ').trim())
    const raw = l.name.trim(), file = raw.match(/^(.*)\.(png|jpe?g|webp|psd|ai|tiff?|gif|mp4|mov|webm|m4v)$/i)
    if (file) { const words = file[1].split(/[-_.\s]+/).filter(w => w && !/^\d+$/.test(w) && !/^(x|large|small|img|image|vecteezy|final|copy)$/i.test(w)).slice(0, 2).join(' ') || 'Picture'
      const ext = file[2].toLowerCase(); return `${cap(words)} (${ext === 'gif' ? 'GIF' : /mp4|mov|webm|m4v/.test(ext) ? 'clip' : 'image'})` }
    if (/solid/i.test(raw)) return (l.cover ?? px[l.k] / (n * m.frames)) > .6 ? 'Background' : 'Colour block'
    if (/^(shape layer|rectangle|ellipse|polygon|shape)\b/i.test(raw)) { const t = behind(l.k); return t ? `Box behind ${quote(t)}` : 'Shape' }
    if (/adjustment|^null/i.test(raw)) return 'Effect layer'
    return cap(raw.replace(/[-_]+/g, ' ').replace(/\s+copy\s*\d*$/i, '').replace(/\s+/g, ' '))
  }
  const seen = new Map<string, number>()
  return m.layers.map(l => { let nm = name(l); const c = (seen.get(nm) ?? 0) + 1; seen.set(nm, c); if (c > 1) nm += ` ${c}`; return { ...l, raw: l.name, name: nm } })
}

/** Smooth spotlight of the selected elements: dim the rest of the frame, bright white outline edged in black (shows on any colour).
 *  The hit map is low-res, so the mask is upscaled with smoothing + a light blur, then cut at 50% for clean curved edges. */
function spotlight(g: CanvasRenderingContext2D, W: number, H: number, lab: Uint8ClampedArray, m: HitMeta, fr: number, ks: Set<number>) {
  const small = new ImageData(m.w, m.h), base = fr * m.w * m.h
  for (let p = 0; p < m.w * m.h; p++) if (ks.has(lab[base + p])) { small.data[p * 4 + 3] = 255 }
  const a = document.createElement('canvas'); a.width = m.w; a.height = m.h; a.getContext('2d')!.putImageData(small, 0, 0)
  const dpr = devicePixelRatio, bw = Math.round(W * dpr), bh = Math.round(H * dpr)
  const M = document.createElement('canvas'); M.width = bw; M.height = bh; const mg = M.getContext('2d', { willReadFrequently: true })!
  mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality = 'high'; mg.filter = `blur(${(bw / m.w) * .45}px)`; mg.drawImage(a, 0, 0, bw, bh); mg.filter = 'none'
  const d = mg.getImageData(0, 0, bw, bh); for (let p = 3; p < d.data.length; p += 4) d.data[p] = d.data[p] > 110 ? 255 : 0; mg.putImageData(d, 0, 0)
  const ring = (r: number, color: string) => { const R = document.createElement('canvas'); R.width = bw; R.height = bh; const rg = R.getContext('2d')!
    for (let k = 0; k < 16; k++) { const an = k / 16 * Math.PI * 2; rg.drawImage(M, Math.cos(an) * r * dpr, Math.sin(an) * r * dpr) }
    rg.globalCompositeOperation = 'source-in'; rg.fillStyle = color; rg.fillRect(0, 0, bw, bh); rg.globalCompositeOperation = 'destination-out'; rg.drawImage(M, 0, 0); return R }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0)
  const dim = document.createElement('canvas'); dim.width = bw; dim.height = bh; const dg = dim.getContext('2d')!
  dg.fillStyle = 'rgba(0,0,0,.65)'; dg.fillRect(0, 0, bw, bh); dg.globalCompositeOperation = 'destination-out'; dg.drawImage(M, 0, 0)
  g.drawImage(dim, 0, 0); g.drawImage(ring(6, '#000'), 0, 0); g.drawImage(ring(4.5, '#fff'), 0, 0); g.drawImage(ring(1.5, '#000'), 0, 0); g.restore()
}

export function Annotate({ scenes, notes, setNotes, children }: { scenes: Scene[]; notes: Note[]; setNotes: (n: Note[]) => void; children?: ReactNode }) {
  const [si, setSi] = useState(0), s = scenes[si], lab = useHits(s)
  const m = useMemo(() => s.meta && lab ? { ...s.meta, layers: friendly(s.meta, lab) } : s.meta, [s.meta, lab])
  const v = useRef<HTMLVideoElement>(null), cv = useRef<HTMLCanvasElement>(null), path = useRef<[number, number][]>([])
  const [draw, bump] = useState(0), [t, setT] = useState(0), [play, setPlay] = useState(false), [mode, setMode] = useState<'tap' | 'draw'>('tap'), [pick, setPick] = useState<Pick | null>(null), [text, setText] = useState(''), [broken, setBroken] = useState(false)
  const frame = (tt: number) => m ? Math.min(m.frames - 1, Math.max(0, Math.round(tt * m.fps))) : 0
  const at = (fr: number, x: number, y: number) => !lab || !m ? 0 : lab[(fr * m.h + Math.min(m.h - 1, Math.floor(y * m.h))) * m.w + Math.min(m.w - 1, Math.floor(x * m.w))]
  const layerOf = (k: number) => m?.layers.find(l => l.k === k)
  const sel = (p: Pick | null) => p?.layers ?? (p?.layer ? [p.layer] : [])

  useEffect(() => { setPick(null); setT(0); setPlay(false); setBroken(false) }, [si])
  useEffect(() => { const el = v.current; if (!el) return; let raf = 0
    const tick = () => { setT(el.currentTime); raf = requestAnimationFrame(tick) }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf) }, [si])

  /* draw: spotlight on the picked elements, the lasso, numbered pins */
  const fr = frame(t)
  useEffect(() => { const c = cv.current; if (!c) return; const r = c.getBoundingClientRect(); c.width = r.width * devicePixelRatio; c.height = r.height * devicePixelRatio
    const g = c.getContext('2d')!; g.scale(devicePixelRatio, devicePixelRatio); g.clearRect(0, 0, r.width, r.height)
    const ids = sel(pick).map(l => l.id), ks = new Set(m?.layers.filter(l => ids.includes(l.id)).map(l => l.k) ?? [])
    if (ks.size && lab && m) spotlight(g, r.width, r.height, lab, m, fr, ks)
    const lasso = path.current.length ? path.current : pick?.lasso
    if (lasso) { g.strokeStyle = '#ffb870'; g.lineWidth = 2.5; g.setLineDash([6, 4]); g.beginPath(); lasso.forEach(([x, y], i) => i ? g.lineTo(x * r.width, y * r.height) : g.moveTo(x * r.width, y * r.height)); if (!path.current.length) g.closePath(); g.stroke(); g.setLineDash([]) }
    if (pick && !pick.layer && pick.mode === 'precise') { g.fillStyle = '#ffe14d'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.arc(pick.x * r.width, pick.y * r.height, 9, 0, 7); g.fill(); g.stroke() }
    for (const p of notes.filter(p => p.scene === s.scene && Math.abs(p.t - t) < .6)) { const x = p.x * r.width, y = p.y * r.height
      g.fillStyle = '#ffb4ab'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = '#690005'; g.font = '700 12px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(p.n), x, y + .5) }
  }, [pick, fr, lab, notes, si, mode, play, draw])

  const norm = (e: RPE): [number, number] => { const r = e.currentTarget.getBoundingClientRect(); const c = (n: number) => +Math.min(1, Math.max(0, n)).toFixed(3); return [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)] }
  const bboxOf = (ks: number[], f: number): Pick['bbox'] => { if (!m || !lab) return undefined; let x0 = 1, y0 = 1, x1 = 0, y1 = 0; const want = new Set(ks)
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (want.has(lab[(f * m.h + y) * m.w + x])) { x0 = Math.min(x0, x / m.w); y0 = Math.min(y0, y / m.h); x1 = Math.max(x1, (x + 1) / m.w); y1 = Math.max(y1, (y + 1) / m.h) }
    return x1 > x0 ? [+x0.toFixed(3), +y0.toFixed(3), +x1.toFixed(3), +y1.toFixed(3)] : undefined }
  const now = () => +(v.current?.currentTime ?? t).toFixed(2)
  /** Add elements to the open note (tap an added one again to take it out); a new note if none is open. */
  const toggle = (ks: number[], x: number, y: number, lasso?: [number, number][]) => {
    const add = ks.map(layerOf).filter(Boolean) as Layer[]
    if (!add.length) { if (!pick) setPick({ scene: s.scene, t: now(), x, y, mode: 'precise', lasso }); return }
    const cur = pick?.layer ? sel(pick) : [], ids = new Set(cur.map(l => l.id)), one = add.length === 1 && ids.has(add[0].id)
    const next = one ? cur.filter(l => l.id !== add[0].id) : [...cur, ...add.filter(L => !ids.has(L.id)).map(L => ({ id: L.id, i: L.i, name: L.name }))]
    if (!next.length) return setPick(null)
    const tt = pick?.layer ? pick.t : now(), ksAll = next.map(l => m!.layers.find(L => L.id === l.id)!.k), b = bboxOf(ksAll, frame(tt))
    setPick({ scene: s.scene, t: tt, x: pick?.layer ? pick.x : x, y: pick?.layer ? pick.y : y, mode: 'element', layer: next[0], layers: next, bbox: b, lasso: lasso ?? pick?.lasso }) }
  const down = (e: RPE) => { v.current?.pause(); setPlay(false); if (mode === 'draw') { (e.target as Element).setPointerCapture(e.pointerId); path.current = [norm(e)] } }
  const moveP = (e: RPE) => { if (mode === 'draw' && path.current.length) { path.current.push(norm(e)); bump(n => n + 1) } }
  const up = (e: RPE) => {
    if (mode === 'tap') { const [x, y] = norm(e); const k = at(frame(v.current?.currentTime ?? t), x, y); return toggle(k ? [k] : [], x, y) }
    const poly = path.current; path.current = []; if (poly.length < 3) return
    const cx = poly.reduce((a, p) => a + p[0], 0) / poly.length, cy = poly.reduce((a, p) => a + p[1], 0) / poly.length
    if (!lab || !m) return toggle([], cx, cy, poly)
    const P = new Path2D(); poly.forEach(([x, y], i) => i ? P.lineTo(x * m.w, y * m.h) : P.moveTo(x * m.w, y * m.h)); P.closePath()
    const g = document.createElement('canvas').getContext('2d')!, f = frame(v.current?.currentTime ?? t), inside = new Map<number, number>(), all = new Map<number, number>()
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const k = lab[(f * m.h + y) * m.w + x]; if (!k) continue
      all.set(k, (all.get(k) ?? 0) + 1); if (g.isPointInPath(P, x + .5, y + .5)) inside.set(k, (inside.get(k) ?? 0) + 1) }
    // everything mostly inside the circle; else the one it covers most
    let ks = [...inside].filter(([k, n]) => n / all.get(k)! >= .35).map(([k]) => k)
    if (!ks.length) { const best = [...inside].sort((a, b) => b[1] - a[1])[0]; ks = best ? [best[0]] : [] }
    toggle(ks, cx, cy, poly) }
  const fromList = (L: Layer) => { const el = v.current; if (!pick && el && (el.currentTime < L.in || el.currentTime > L.out)) { el.currentTime = Math.min(L.out, L.in + Math.min(.3, (L.out - L.in) / 2)); setT(el.currentTime) }
    el?.pause(); setPlay(false); const b = bboxOf([L.k], frame(el?.currentTime ?? t)); toggle([L.k], b ? +((b[0] + b[2]) / 2).toFixed(3) : .5, b ? +((b[1] + b[3]) / 2).toFixed(3) : .5) }
  const add = () => { if (!pick || !text.trim()) return; setNotes([...notes, { ...pick, id: 'n' + Date.now().toString(36), n: (notes.at(-1)?.n ?? 0) + 1, note: text.trim() }]); setPick(null); setText('') }
  const vis = useMemo(() => m?.layers.filter(l => l.out > l.in) ?? [], [m])
  const picked = sel(pick)

  return <>
    <div className="flex flex-none flex-col items-center gap-2 bg-black px-3 pb-2">
      {scenes.length > 1 && <div className="flex w-full flex-wrap gap-2">{scenes.map((x, i) => <button key={x.scene} onClick={() => setSi(i)} className={`m3-seg-item !h-8 !rounded-full ${i === si ? 'on' : ''}`}>{x.scene}{notes.some(p => p.scene === x.scene) ? ' •' : ''}</button>)}</div>}
      {broken ? <div className="grid aspect-[9/16] h-[min(58dvh,150vw)] place-items-center rounded-2xl bg-[var(--m3-c-high)] t-body-m l2">Preview missing</div>
        : <div className="relative aspect-[9/16] h-[min(58dvh,150vw)] overflow-hidden rounded-2xl bg-black">
          <video ref={v} key={s.url} src={s.url} playsInline loop className="block size-full object-contain" onError={() => setBroken(true)} onPlay={() => { setPlay(true); setPick(null) }} onPause={() => setPlay(false)} />
          <canvas ref={cv} className="absolute inset-0 size-full touch-none" onPointerDown={down} onPointerMove={moveP} onPointerUp={up} />
        </div>}
      <div className="flex w-full items-center gap-3">
        <Button size="sm" variant="filled" onClick={() => { const el = v.current; if (!el) return; el.paused ? el.play() : el.pause() }}>{play ? 'Pause' : 'Play'}</Button>
        <input type="range" min={0} max={s.dur || 1} step={0.01} value={t} onChange={e => { const el = v.current; if (el) { el.pause(); el.currentTime = +e.target.value; setT(+e.target.value) } }} className="flex-1" />
        <span className="t-label w-12 text-right tabular-nums">{t.toFixed(2)}s</span>
      </div>
      <div className="flex w-full gap-2">
        <Button size="sm" variant={mode === 'tap' ? 'filled' : 'tonal'} onClick={() => setMode('tap')}>Tap</Button>
        <Button size="sm" variant={mode === 'draw' ? 'filled' : 'tonal'} onClick={() => setMode('draw')}>Draw</Button>
        <Button size="sm" onClick={() => { v.current?.pause(); setPick({ scene: s.scene, t: now(), x: .5, y: .5, mode: 'frame' }) }}>Whole frame</Button>
      </div>
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pb-8 pt-2">
      {!m && <p className="t-body-s l2">No element map for this clip: taps mark a point, and the session works out what's there.</p>}
      {m && !lab && <p className="t-body-s l2">Loading element map…</p>}
      {!pick && m && lab && <p className="t-body-s l2">Tap an element, or Draw a circle around one or more. Tap more while the note is open to group them under one change.</p>}

      {pick && <Card className="p-4">
        <div className="t-title-m">{pick.layer ? `${picked.length} selected` : pick.mode === 'frame' ? 'Whole frame' : 'This spot'}</div>
        {pick.layer && <div className="mt-2 flex flex-wrap gap-1.5">{picked.map(l => <button key={l.id} onClick={() => toggle([m!.layers.find(L => L.id === l.id)!.k], pick.x, pick.y)} className="m3-seg-item on !h-8 !rounded-full !px-3">{l.name} ✕</button>)}</div>}
        <div className="t-body-s l2 mt-1">{s.scene} at {pick.t.toFixed(2)}s{pick.lasso ? ' · circled' : ''}{pick.layer ? ' · tap more to add them to this change' : ''}</div>
        <div className="mt-2 flex flex-wrap gap-1.5">{QUICK.map(q => <button key={q} onClick={() => setText(text ? `${text}, ${q.toLowerCase()}` : q)} className="m3-seg-item !h-8 !rounded-full !px-3">{q}</button>)}</div>
        <textarea value={text} onChange={e => setText(e.target.value)} placeholder="What should change? e.g. make it glow pink" className="mt-2 block min-h-16 w-full rounded-xl bg-[var(--m3-c-highest)] p-3" />
        <div className="mt-2 flex gap-2"><Button variant="filled" disabled={!text.trim()} onClick={add}>Add note {(notes.at(-1)?.n ?? 0) + 1}</Button><Button variant="text" onClick={() => setPick(null)}>Cancel</Button></div>
      </Card>}

      {vis.length > 0 && <details><summary className="t-title-m cursor-pointer">Elements ({vis.length})</summary>
        <div className="mt-2 flex flex-col gap-1">{vis.map(L => { const on = t >= L.in && t <= L.out, chosen = picked.some(l => l.id === L.id)
          return <button key={L.id} onClick={() => fromList(L)} className={`cell !min-h-11 !py-1.5 ${chosen ? '!bg-[var(--m3-secondary-c)]' : ''}`}>
            <div className="w-28 shrink-0 truncate t-body-s" style={{ opacity: on ? 1 : .55 }}>{L.name}</div>
            <div className="relative h-2 flex-1 rounded-full bg-[var(--m3-c-highest)]">
              <div className="absolute inset-y-0 rounded-full bg-[var(--m3-primary)]" style={{ left: L.in / (s.dur || 1) * 100 + '%', width: Math.max(1, (L.out - L.in) / (s.dur || 1) * 100) + '%', opacity: on ? 1 : .5 }} />
              <div className="absolute -inset-y-1 w-0.5 bg-white" style={{ left: t / (s.dur || 1) * 100 + '%' }} />
            </div></button> })}</div></details>}
      {children}
    </div>
  </>
}
