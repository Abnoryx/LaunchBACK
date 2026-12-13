// Material 3 Expressive pieces for the Planner (replaces the liquid-glass kit).
// Motion: M3E spring tokens (index.css --m3-spatial / --m3-effects). Shapes morph on press (radius shrinks, width squishes).
// Everything here animates only transform, opacity and border-radius, so it stays on the compositor.
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type MouseEvent, type PointerEvent as RPE } from 'react'

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ')

/* ---------- Button: filled / tonal / text. Round at rest, squarer while pressed (M3E shape morph). ---------- */
type BtnProps = { children: ReactNode; onClick?: (e: MouseEvent<HTMLButtonElement>) => void; variant?: 'filled' | 'tonal' | 'text' | 'danger'; size?: 'sm' | 'md' | 'lg'; className?: string; disabled?: boolean }
const H = { sm: 'h-9 px-4 t-label', md: 'h-11 px-5 t-label-l', lg: 'h-14 px-6 t-title-m' }
export function Button({ children, onClick, variant = 'tonal', size = 'md', className, disabled }: BtnProps) {
  return <button type="button" disabled={disabled} onClick={onClick} className={cx('m3-btn', `m3-${variant}`, H[size], className)}>{children}</button>
}

/* ---------- Card ---------- */
export const Card = ({ children, className }: { children: ReactNode; className?: string }) => <div className={cx('m3-card', className)}>{children}</div>

/* ---------- Tabs: 'nav' = bottom navigation bar with a pill indicator; 'seg' = connected button group. ---------- */
type Opt<V> = { value: V; label: ReactNode; 'aria-label'?: string }
export function Tabs<V extends string>({ value, onValueChange, options, kind = 'seg', 'aria-label': al }: { value: V; onValueChange: (v: V) => void; options: Opt<V>[]; kind?: 'nav' | 'seg'; 'aria-label'?: string }) {
  return <div role="tablist" aria-label={al} className={kind === 'nav' ? 'm3-nav' : 'm3-seg'}>
    {options.map(o => { const on = o.value === value
      return <button key={o.value} role="tab" aria-selected={on} aria-label={o['aria-label']} onClick={() => onValueChange(o.value)} className={cx(kind === 'nav' ? 'm3-nav-item' : 'm3-seg-item', on && 'on')}>
        {kind === 'nav' ? o.label : <span>{o.label}</span>}
      </button> })}
  </div>
}

/* ---------- Slide to confirm (kept: a deliberate gesture for things that can't be undone). ---------- */
export function SlideToConfirm({ children, onConfirm, pendingLabel = 'Saving…', successLabel = 'Done' }: { children: ReactNode; onConfirm: () => unknown; pendingLabel?: string; successLabel?: string }) {
  const track = useRef<HTMLDivElement>(null), knob = useRef<HTMLDivElement>(null), x0 = useRef(0)
  const [x, setX] = useState(0), [drag, setDrag] = useState(false), [st, setSt] = useState<'idle' | 'busy' | 'done'>('idle')
  const max = () => (track.current?.clientWidth ?? 0) - (knob.current?.clientWidth ?? 0) - 8
  const down = (e: RPE) => { if (st !== 'idle') return; (e.target as Element).setPointerCapture(e.pointerId); x0.current = e.clientX - x; setDrag(true) }
  const move = (e: RPE) => { if (drag) setX(Math.max(0, Math.min(max(), e.clientX - x0.current))) }
  const up = async () => { if (!drag) return; setDrag(false)
    if (x < max() * 0.9) return setX(0)
    setX(max()); setSt('busy')
    try { await onConfirm(); setSt('done') } catch { setSt('idle'); setX(0) } }
  return <div ref={track} role="slider" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(x / (max() || 1) * 100)} aria-label={String(children)} className="m3-slide"
    onKeyDown={e => { if (e.key === 'Enter' && st === 'idle') { setX(max()); setSt('busy'); Promise.resolve(onConfirm()).then(() => setSt('done'), () => { setSt('idle'); setX(0) }) } }} tabIndex={0}>
    <span className="m3-slide-label t-label-l" style={{ opacity: 1 - x / (max() || 1) }}>{st === 'busy' ? pendingLabel : st === 'done' ? successLabel : children}</span>
    <div ref={knob} className={cx('m3-slide-knob', drag && 'drag', st !== 'idle' && 'busy')} style={{ transform: `translateX(${x}px)` }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={st === 'done' ? 'M5 12.5l4.5 4.5L19 7' : 'M9 6l6 6-6 6'} /></svg>
    </div>
  </div>
}

/* ---------- Bottom sheet (modal). Springs up; scrim fades. Esc / scrim tap closes. ---------- */
export function Sheet({ open, onOpenChange, children }: { open: boolean; onOpenChange: (o: boolean) => void; children: ReactNode }) {
  const [shown, setShown] = useState(open), [leaving, setLeaving] = useState(false)
  useEffect(() => { if (open) { setShown(true); setLeaving(false) } else if (shown) { setLeaving(true); const t = setTimeout(() => { setShown(false); setLeaving(false) }, 260); return () => clearTimeout(t) } }, [open])
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onOpenChange(false) }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [open])
  if (!shown) return null
  return createPortal(<div className={cx('m3-sheet-wrap', leaving && 'leaving')}>
    <div className="m3-scrim" onClick={() => onOpenChange(false)} />
    <div role="dialog" aria-modal="true" className="m3-sheet"><div className="m3-handle" />{children}</div>
  </div>, document.body)
}
export const SheetTitle = ({ children }: { children: ReactNode }) => <h2 className="t-headline-s px-6">{children}</h2>
export const SheetDescription = ({ children }: { children: ReactNode }) => <p className="t-body-m l2 mt-1 px-6">{children}</p>

/* ---------- Snackbar toasts (M3): bottom, above the nav bar, one at a time, 4 s. ---------- */
type Toast = { id: number; title: string; description?: string; error?: boolean }
export function createToaster() {
  let list: Toast[] = [], n = 0; const subs = new Set<() => void>(), emit = () => subs.forEach(f => f())
  const drop = (id: number) => { list = list.map(t => t.id === id ? { ...t, leaving: true } as Toast : t); emit(); setTimeout(() => { list = list.filter(t => t.id !== id); emit() }, 220) }
  const toast = (title: string, o: { description?: string; error?: boolean } = {}) => { const id = ++n; list = [...list.slice(-2), { id, title, ...o }]; emit(); setTimeout(() => drop(id), 4000); return id }
  toast.promise = <T,>(p: Promise<T>, m: { loading: string; success: string; error: (e: Error) => string }) => {
    const id = toast(m.loading); p.then(() => { drop(id); toast(m.success) }, e => { drop(id); toast('Not sent', { description: m.error(e), error: true }) }); return p }
  toast.subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
  toast.get = () => list
  toast.drop = drop
  return toast
}
export function Toaster({ toaster }: { toaster: ReturnType<typeof createToaster> }) {
  const list = useSyncExternalStore(toaster.subscribe, toaster.get)
  return <div className="m3-snacks" aria-live="polite">{list.map(t => <div key={t.id} className={cx('m3-snack', (t as Toast & { leaving?: boolean }).leaving && 'leaving', t.error && 'err')} onClick={() => toaster.drop(t.id)}>
    <div className="t-body-m font-medium">{t.title}</div>{t.description && <div className="t-body-s opacity-80">{t.description}</div>}
  </div>)}</div>
}
