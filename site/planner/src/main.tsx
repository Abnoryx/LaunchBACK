import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import './index.css'
import { AudioTab } from './audio'
import { PostTab } from './post'
import { ReScenePane } from './rescene'
import { Button, Card, Tabs, SlideToConfirm, Sheet, SheetTitle, SheetDescription, createToaster, Toaster } from './m3'

/* ---------- live data: GET /api/planner (repo state, read from main) ---------- */
let TODAY = new Date()
const COOL = 30
type Stage = 'TOFU' | 'MOFU' | 'BOFU'
type Video = { id: string; name: string; used: string; run: string; preview: string; early: boolean }
type Set = { id: string; name: string; state: 'progress' | 'broken' | 'done' | 'todo'; note: string; next?: boolean }
type Idea = { id: string; stage: Stage; type: string; hook: string; status: 'new' | 'picked' | 'used' | 'parked' | 'dropped'; message?: string; cta?: string; evidence?: string; proposed?: string }
type Slot = { i: number; key: string; file: string; at: string; stage: Stage; type: string; idea: string; run: string; text: string; status: 'posted' | 'scheduled' | 'building' | 'planned' | 'open' }
type Data = { videos: Video[]; drive: Set[]; ideas: Idea[]; slots: Slot[] }
type Payload = Omit<Data, 'slots'> & { today: string; slots: Omit<Slot, 'i'>[]; scores: Record<string, Record<string, number>>; runTpl: Record<string, string>; postzen: boolean }
let PREVIEW: Record<string, string> = {}, RUN_TPL: Record<string, string> = {}, SCORES: Payload['scores'] = {}
/** Takes a payload in: the module lookups first, then the data React keeps. */
function adopt(p: Payload): Data {
  TODAY = new Date(p.today + 'T12:00:00'); RUN_TPL = p.runTpl; SCORES = p.scores
  PREVIEW = Object.fromEntries(p.videos.filter(v => v.preview).map(v => [v.id, v.preview]))
  return { videos: p.videos, drive: p.drive, ideas: p.ideas, slots: p.slots.map((s, i) => ({ ...s, i })) }
}
async function api(body?: object): Promise<Payload> {
  const r = await fetch('/api/planner', body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' })
  if (r.status === 401) { location.href = '/login'; throw new Error('Log in again') }
  const j = await r.json().catch(() => ({ error: 'No answer from the server' }))
  if (!r.ok || j.error) throw new Error(j.error || 'Save failed')
  return j
}

/* ---------- helpers ---------- */
const D = (s: string) => new Date(s.length > 10 ? s : s + 'T12:00:00')
const fmt = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const time = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const rest = (v: Video) => { const r = v.early ? COOL : Math.round((+TODAY - +D(v.used)) / 864e5); return { r: Math.min(r, COOL), left: Math.max(COOL - r, 0), free: new Date(+D(v.used) + COOL * 864e5) } }
/* match score: written by /gen sessions into planner_status.json. No score = no fit shown; templates then go soonest-free first */
const score = (idea: Idea, v: Video): number | undefined => SCORES[idea.id]?.[v.id]
const ranked = (idea: Idea, vs: Video[]) => vs.map(v => ({ v, s: score(idea, v), rs: rest(v) })).sort((a, b) => (b.s ?? -1) - (a.s ?? -1) || +a.rs.free - +b.rs.free)
const toaster = createToaster()

const ST: Record<Slot['status'], { c: string; label: string }> = { posted: { c: 'var(--gray)', label: 'Posted' }, scheduled: { c: 'var(--green)', label: 'Scheduled' }, building: { c: 'var(--orange)', label: 'Being made' }, planned: { c: 'var(--blue)', label: 'Idea picked' }, open: { c: 'var(--red)', label: 'Needs idea' } }

/* ---------- plain words + HIG system colours (dark) ---------- */
const GOAL: Record<Stage, { name: string; c: string; icon: string }> = {
  TOFU: { name: 'Reach', c: 'var(--teal)', icon: 'M3 12h4l3-8 4 16 3-8h4' },
  MOFU: { name: 'Trust', c: 'var(--orange)', icon: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z' },
  BOFU: { name: 'Sell', c: 'var(--indigo)', icon: 'M4 5h16v11H8l-4 4z' },
}
const fit = (n: number): 1 | 2 | 3 => (n >= 90 ? 3 : n >= 75 ? 2 : 1)
const until = (d: Date) => { const n = Math.round((+d - +TODAY) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `in ${n} days` }

/* ---------- pieces ---------- */
const I = ({ d, s = 20, w = 1.9, c }: { d: string; s?: number; w?: number; c?: string }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c ?? 'currentColor'} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
const IC = { check: 'M5 12.5l4.5 4.5L19 7', hammer: 'M14 4l6 6-3 3-6-6zM11 7l-8 8 3 3 8-8', plus: 'M12 5v14M5 12h14', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z', clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', warn: 'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', play: 'M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM10 9.5v5l4-2.5z', chev: 'M9 6l6 6-6 6' }
const GoalPill = ({ s }: { s: Stage }) => <span className="t-cap2 inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold" style={{ color: GOAL[s].c, background: `color-mix(in srgb, ${GOAL[s].c} 18%, transparent)` }}><I d={GOAL[s].icon} s={12} w={2.4} />{s} · {GOAL[s].name}</span>
/** Where a post is: Idea → Template → Made → Scheduled (labels on big cards) */
const STEP = { open: 0, planned: 2, building: 3, scheduled: 4, posted: 4 } as const
const Steps = ({ s, labels }: { s: Slot; labels?: boolean }) => { const n = STEP[s.status], c = ST[s.status].c
  return <div className="flex gap-1" aria-label={`${n} of 4 steps done`}>{['Idea', 'Template', 'Made', 'Scheduled'].map((l, k) => <div key={l} className="flex-1">
    <div className="h-1 rounded-full" style={{ background: k < n ? c : 'var(--fill)' }} />{labels && <div className={`t-cap2 mt-1 ${k < n ? '' : 'l3'}`}>{l}</div>}</div>)}</div> }
const fitWord = (n?: number) => n == null ? 'Soonest free' : ['', 'OK fit', 'Good fit', 'Great fit'][fit(n)]
const Fit = ({ n }: { n?: number }) => n == null ? null : <span className="inline-flex gap-0.5" aria-label={['', 'OK', 'Good', 'Great'][fit(n)] + ' fit'}>{[1, 2, 3].map(k => <span key={k} className="h-2.5 w-1 rounded-full" style={{ background: k <= fit(n) ? 'var(--green)' : 'var(--fill)' }} />)}</span>

/** A 9:16 preview. Paused on a frame until it is on screen and `play` is set. */
function Preview({ tpl, w, r, play, label, hero, vt }: { tpl?: string; w: number; r: number; play?: boolean; label?: ReactNode; hero?: boolean; vt?: [string, string] }) {
  const v = useRef<HTMLVideoElement>(null), src = tpl && PREVIEW[tpl]
  useEffect(() => { const el = v.current; if (!el || !play) return
    const io = new IntersectionObserver(([e]) => { e.isIntersecting ? el.play().catch(() => {}) : el.pause() }, { threshold: .6 }); io.observe(el); return () => io.disconnect() }, [play, src])
  return <div data-pv data-hero={hero || undefined} className={`relative shrink-0 overflow-hidden ${vt ? vt[0] : ''}`} style={{ width: w, height: w * 16 / 9, borderRadius: r, background: 'var(--bg3)', ...(vt && { '--vt': vt[1] }) } as CSSProperties}>
    {src ? <video ref={v} className="thumb size-full" src={src + '#t=3'} muted loop playsInline preload="metadata" /> : <div className="grid size-full place-items-center l3"><I d={IC.plus} s={w / 3} /></div>}
    {label && <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2 pt-6">{label}</div>}
  </div>
}
const StatusIcon = ({ s }: { s: Slot }) => ({
  posted: <span className="grid size-7 place-items-center rounded-full" style={{ background: 'var(--fill)' }}><I d={IC.check} s={15} w={2.8} /></span>,
  scheduled: <span className="grid size-7 place-items-center rounded-full" style={{ background: 'var(--green)' }}><I d={IC.check} s={15} w={2.8} c="#000" /></span>,
  building: <span className="grid size-7 place-items-center rounded-full" style={{ background: 'var(--orange)' }}><I d={IC.hammer} s={14} w={2.4} c="#000" /></span>,
  planned: <span className="grid size-7 place-items-center rounded-full" style={{ background: 'var(--fill)' }}><I d={IC.bulb} s={15} w={2.2} /></span>,
  open: <span className="grid size-7 place-items-center rounded-full border-[1.5px] border-dashed" style={{ borderColor: 'var(--red)', color: 'var(--red)' }}><I d={IC.plus} s={14} w={2.6} /></span>,
})[s.status]
const Section = ({ children }: { children: ReactNode }) => <h2 className="t-title3 mx-4 mt-8 mb-3">{children}</h2>

const TABS = [
  { value: 'next', label: 'Up next', short: 'Next', icon: 'M12 2v2M12 20v2M2 12h2M20 12h2M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { value: 'cal', label: 'Calendar', short: 'Plan', icon: IC.cal },
  { value: 'templates', label: 'Templates', short: 'Library', icon: IC.play },
  { value: 'ideas', label: 'Ideas', icon: IC.bulb },
  { value: 'rescene', label: 'Rescene', icon: 'M4 4h16v16H4zM4 9h16M9 4v16' },
  { value: 'audio', label: 'Audio', icon: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z' },
  { value: 'post', label: 'Post', icon: 'M22 2 11 13M22 2l-7 20-4-9-9-4z' },
] as const
type Tab = (typeof TABS)[number]['value']
const SUB: Record<Tab, string> = { next: 'What to do next, and what is coming', cal: 'Posts go out Mon 2 PM, Wed and Thu 12:30 PM', templates: 'Videos /gen can copy. Each rests 30 days after use.', ideas: 'Every idea from /content-plan, by funnel level. Accept, save or reject.', post: 'Schedule, move or delete reels on @launch.back', audio: 'Your voice take, music and sound effects for each reel', rescene: 'Queue a Drive set, review each round, send notes' }

/* ---------- motion ---------- */
let vtId = 0
/** A change morphs: named things fly from where they were to where they are (View Transitions). `kind` picks which names are on (index.css). */
function morph(kind: string, fn: () => void, ready?: () => boolean) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { flushSync(fn); return null }
  const html = document.documentElement, id = ++vtId; html.dataset.vt = kind
  const vt = document.startViewTransition(async () => { flushSync(fn); if (ready) for (let k = 0; k < 12 && !ready(); k++) await new Promise(r => setTimeout(r, 16)) })
  vt.finished.finally(() => { if (vtId === id) delete html.dataset.vt })
  return vt
}

/* ---------- app ---------- */
function Root() {
  const [d, setD] = useState<Data | null>(null), [err, setErr] = useState('')
  const load = () => { setErr(''); api().then((p: Payload) => { setD(adopt(p)); if (!p.postzen) setTimeout(() => toaster('PostZen not connected', { description: 'Posted and scheduled come from the calendar file, which can be out of date.' }), 600) }, e => setErr(e.message)) }
  useEffect(load, [])
  if (d) return <App init={d} />
  return <main className="grid min-h-dvh place-items-center p-8 text-center"><div>
    <div className="t-large">Planner</div>
    {err ? <><p className="t-sub l2 mt-2">Couldn't load: {err}</p><Button size="lg" className="mt-4" onClick={load}>Try again</Button></> : <p className="t-sub l2 mt-2">Reading the repo…</p>}
  </div></main>
}
function App({ init }: { init: Data }) {
  const [S, setS] = useState<Data>(init)
  const [tab, setTabRaw] = useState<Tab>('next')
  const [goal, setGoal] = useState<'All' | Stage>('All')
  const [month, setMonth] = useState(() => TODAY.toISOString().slice(0, 7))
  const [day, setDay] = useState(() => S.slots.find(s => D(s.at) > TODAY)?.i ?? -1)
  const heroSrc = useRef<HTMLElement | null>(null)
  const [sheet, setSheet] = useState<null | { kind: 'post' | 'idea' | 'video' | 'drive'; id: string | number }>(null)
  const idea = (id: string) => S.ideas.find(x => x.id === id)
  const hookOf = (s: Slot) => idea(s.idea)?.hook ?? (s.run ? s.run.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : s.type === 'Carousel' ? 'Carousel · needs an idea' : 'Needs an idea')
  const tplOf = (s: Slot) => RUN_TPL[s.run] ?? (idea(s.idea) ? ranked(idea(s.idea)!, S.videos)[0].v.id : undefined)
  const ready = S.videos.filter(v => !rest(v).left), resting = S.videos.filter(v => rest(v).left).sort((a, b) => +rest(a).free - +rest(b).free)
  const future = S.slots.filter(s => D(s.at) > TODAY)

  /* page change: View Transition, sliding the way the tab moved */
  const setTab = (t: Tab) => { if (t === tab) return
    const order = TABS.map(x => x.value), dir = order.indexOf(t) > order.indexOf(tab) ? 1 : -1
    document.documentElement.dataset.dir = String(dir)
    morph('tab', () => { setTabRaw(t); document.querySelector('main')?.scrollTo(0, 0) }) }
  /* a sheet grows out of the preview that was tapped, and shrinks back into it */
  const openSheet = (next: NonNullable<typeof sheet>, from?: Element | null) => {
    const src = from?.matches('[data-pv]') ? from as HTMLElement : from?.querySelector<HTMLElement>('[data-pv]') ?? null
    heroSrc.current = src
    if (!src) return setSheet(next)
    src.style.viewTransitionName = 'hero'
    const vt = morph('hero', () => { src.style.viewTransitionName = ''; setSheet(next) }, () => !!document.querySelector('[data-hero]'))
    if (!vt) src.style.viewTransitionName = '' }
  const closeSheet = () => { const src = heroSrc.current; heroSrc.current = null
    if (!src?.isConnected || !document.querySelector('[data-hero]')) return setSheet(null)
    const vt = morph('hero', () => { setSheet(null); src.style.viewTransitionName = 'hero' })
    const clear = () => { src.style.viewTransitionName = '' }; vt ? vt.finished.finally(clear) : clear() }
  const pickDay = (i: number) => { const vt = morph('day', () => setDay(i)), go = () => document.getElementById('daycard')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    if (i >= 0) vt ? vt.finished.then(go) : go() }
  /* every save: a toast. Big saves turn the page with the kit's full wave (the reference site's own landing turn);
     small ones morph the list in place */
  const commit = (body: object, msg: string, sub: string, el?: Element | null) => {
    heroSrc.current = null
    const saved = api(body).then(adopt), fail = (e: Error) => toaster('Not saved', { description: e.message, error: true })
    const say = () => toaster(msg, { description: sub })
    const r = saved.then(d => { morph('list', () => { setS(d); setSheet(null) }); say() }, e => { fail(e); throw e }); r.catch(() => {}); return r }
  const at = (s: Slot) => ({ file: s.file, key: s.key })
  const schedule = (slot: number, id: string, e: { currentTarget: Element }) => commit({ action: 'schedule', ...at(S.slots[slot]), idea: id },
    'Scheduled', `${fmt(D(S.slots[slot].at))} · ${idea(id)!.hook}`, e.currentTarget)
  /** The open post the idea skill suggested this idea for ("Mon 21 Dec"), if it is still free. */
  const slotFor = (i: Idea) => i.proposed ? S.slots.find(s => s.status === 'open' && fmt(D(s.at)) === i.proposed && D(s.at) > TODAY) : undefined

  const screens: Record<Tab, () => ReactNode> = {
    post: () => <PostTab toaster={toaster} />,
    audio: () => <AudioTab toaster={toaster} />,
    rescene: () => <ReScenePane toaster={toaster} />,
    next: () => { const todo = future.filter(s => s.status === 'planned' || s.status === 'open'), next = todo.find(s => s.type === 'Reel') ?? todo[0]
      const ni = next && idea(next.idea), nt = next && tplOf(next), needIdea = future.filter(s => s.status === 'open' && s.type === 'Reel').length, broken = S.drive.filter(d => d.state === 'broken').length
      const alerts = [
        needIdea && { k: 'idea', icon: IC.bulb, c: 'var(--red)', n: needIdea, l: 'posts need an idea', go: () => setTab('ideas') },
        !ready.length && { k: 'tpl', icon: IC.clock, c: 'var(--orange)', n: fmt(rest(resting[0]).free).split(' ').slice(1).join(' '), l: 'next template free', go: () => setTab('templates') },
        broken && { k: 'zip', icon: IC.warn, c: 'var(--red)', n: broken, l: 'Drive set broken', go: () => setTab('templates') },
      ].filter(Boolean) as { k: string; icon: string; c: string; n: ReactNode; l: string; go: () => void }[]
      return <>
        {alerts.length > 0 && <div className="mx-4 mt-2 grid gap-2" style={{ gridTemplateColumns: `repeat(${alerts.length},1fr)` }}>{alerts.map((a, i) =>
          <button key={a.k} onClick={a.go} className="press rise rounded-[22px] p-3 text-left" style={{ background: 'var(--bg2)', animationDelay: i * 50 + 'ms' }}>
            <span className="grid size-8 place-items-center rounded-full" style={{ background: `color-mix(in srgb, ${a.c} 22%, transparent)`, color: a.c }}><I d={a.icon} s={17} w={2.2} /></span>
            <div className="t-title2 mt-2">{a.n}</div><div className="t-foot l2">{a.l}</div></button>)}</div>}
        {next && <><Section>Next to make</Section>
          <div className="press rise mx-4 flex gap-3 rounded-[26px] p-3" style={{ background: 'var(--bg2)' }} role="button" tabIndex={0} onClick={e => openSheet({ kind: 'post', id: next.i }, e.currentTarget)}>
            <Preview tpl={nt} w={112} r={14} play />
            <div className="flex min-w-0 flex-1 flex-col py-1">
              <div className="flex items-center justify-between"><span className="t-foot l2">{fmt(D(next.at))} · {until(D(next.at))}</span><GoalPill s={next.stage} /></div>
              <div className="t-head mt-1">{ni ? ni.hook : 'Needs an idea'}</div>
              {nt && <div className="t-foot l2 mt-1">Template: {S.videos.find(v => v.id === nt)?.name}</div>}
              <div className="flex-1" />
              <div className="my-2"><Steps s={next} labels /></div>
              <div className="t-foot mb-2">{ni ? <>Next: run <b>/gen</b> to make it</> : 'Next: pick an idea'}</div>
              <Button variant="filled" size="md" className="w-full" onClick={e => { e.stopPropagation(); openSheet({ kind: 'post', id: next.i }, e.currentTarget.closest('[role=button]')) }}>{ni ? 'Open post' : 'Pick idea'}</Button>
            </div></div></>}
        <Section>Coming up</Section>
        <div className="hscroll pb-1">{future.filter(s => s !== next).map((s, i) => { const t = tplOf(s), d = D(s.at)
          return <button key={s.i} onClick={e => openSheet({ kind: 'post', id: s.i }, e.currentTarget)} className="press rise vt-list w-[104px] text-left" style={{ animationDelay: i * 35 + 'ms', '--vt': 's-' + s.i } as CSSProperties}>
            <Preview tpl={s.type === 'Reel' ? t : undefined} w={104} r={18} label={<div className="flex items-end justify-between"><span className="t-cap font-semibold">{d.toLocaleDateString('en-GB', { weekday: 'short' })}<br /><span className="t-title3">{d.getDate()}</span></span><StatusIcon s={s} /></div>} />
            <div className="mt-1.5 flex items-center gap-1"><span className="size-1.5 rounded-full" style={{ background: GOAL[s.stage].c }} /><span className="t-cap l2 truncate">{hookOf(s)}</span></div>
            <div className="mt-1.5"><Steps s={s} /></div>
          </button> })}</div>
      </> },
    cal: () => Calendar(),
    templates: () => <>
      <Section>Ready</Section>
      {ready.length ? <div className="mx-4 grid grid-cols-2 gap-3">{ready.map(v => <div key={v.id}>{TplCard({ v })}</div>)}</div>
        : <div className="mx-4 flex items-center gap-3 rounded-[22px] p-4" style={{ background: 'var(--bg2)' }}><I d={IC.clock} s={22} c="var(--orange)" /><span className="t-sub">None free · first back <b>{fmt(rest(resting[0]).free)}</b></span></div>}
      <Section>Resting</Section>
      <div className="mx-4 grid grid-cols-2 gap-3">{resting.map((v, i) => <div key={v.id}>{TplCard({ v, i })}</div>)}</div>
      <Section>To build</Section>
      <div className="group mx-4" style={{ ['--inset' as string]: '60px' }}>{S.drive.map(d => { const c = { progress: 'var(--blue)', broken: 'var(--red)', done: 'var(--green)', todo: 'var(--gray)' }[d.state]
        return <button key={d.id} className="cell vt-list" style={{ '--vt': 'd-' + d.id } as CSSProperties} onClick={() => setSheet({ kind: 'drive', id: d.id })}>
          <span className="grid size-8 place-items-center rounded-[9px]" style={{ background: `color-mix(in srgb, ${c} 22%, transparent)`, color: c }}><I d={d.state === 'broken' ? IC.warn : d.state === 'done' ? IC.check : IC.folder} s={17} w={2.1} /></span>
          <span className="min-w-0 flex-1"><span className="t-body block truncate">{d.name}</span><span className="t-foot l2 block truncate">{d.next ? 'Up next for /rescene' : d.note}</span></span><I d={IC.chev} s={16} c="var(--label3)" /></button> })}</div>
    </>,
    ideas: () => { const inGoal = (i: Idea) => goal === 'All' || i.stage === goal
      const sugg = S.ideas.filter(i => i.status === 'new' && i.proposed && inGoal(i)), spare = S.ideas.filter(i => i.status === 'new' && !i.proposed && inGoal(i)), parked = S.ideas.filter(i => i.status === 'parked' && inGoal(i))
      const card = (i: Idea, k: number) => { const b = ranked(i, S.videos)[0]
        return <button key={i.id} onClick={e => openSheet({ kind: 'idea', id: i.id }, e.currentTarget)} className="press rise vt-list flex items-center gap-3 rounded-[22px] p-2.5 pr-4 text-left" style={{ background: 'var(--bg2)', animationDelay: k * 30 + 'ms', '--vt': 'i-' + i.id } as CSSProperties}>
          <Preview tpl={b.v.id} w={44} r={12} />
          <span className="min-w-0 flex-1"><span className="t-head block">{i.hook}</span>{i.message && <span className="t-foot l2 mt-0.5 block line-clamp-2">{i.message}</span>}
            <span className="mt-1 flex flex-wrap items-center gap-2"><GoalPill s={i.stage} /><Fit n={b.s} /><span className="t-cap l2">{fitWord(b.s)}: {b.v.name}</span></span></span></button> }
      return <>
        <div className="mx-4 mt-2 flex justify-center"><Tabs aria-label="Funnel level" value={goal} onValueChange={v => morph('list', () => setGoal(v))} options={[{ value: 'All', label: `All ${S.ideas.filter(i => i.status === 'new').length}` }, ...(['TOFU', 'MOFU', 'BOFU'] as const).map(v => ({ value: v, label: `${v} ${S.ideas.filter(i => i.status === 'new' && i.stage === v).length}` }))]} /></div>
        {sugg.length > 0 && <><Section>Suggested for a post</Section><div className="mx-4 flex flex-col gap-2">{sugg.map((i, k) => { const slot = slotFor(i)
          return <div key={i.id} className="rounded-[22px] p-3" style={{ background: 'var(--bg2)' }}>
            <button className="block w-full text-left" onClick={e => openSheet({ kind: 'idea', id: i.id }, e.currentTarget)}><span className="t-head block">{i.hook}</span>{i.message && <span className="t-foot l2 mt-0.5 block line-clamp-2">{i.message}</span>}
              <span className="mt-1.5 flex flex-wrap items-center gap-2"><GoalPill s={i.stage} /><span className="t-cap l2">for {i.proposed}{slot ? '' : ' (slot taken)'}</span></span></button>
            <div className="mt-2.5 flex gap-2">
              <Button variant="filled" size="sm" className="flex-1" onClick={e => slot ? schedule(slot.i, i.id, e) : openSheet({ kind: 'idea', id: i.id }, e.currentTarget)}>Accept</Button>
              <Button size="sm" className="flex-1" onClick={() => commit({ action: 'park', idea: i.id }, 'Saved for later', i.hook)}>Save</Button>
              <Button variant="danger" size="sm" className="flex-1" onClick={() => commit({ action: 'drop', idea: i.id }, 'Rejected', i.hook)}>Reject</Button>
            </div></div> })}</div></>}
        {spare.length > 0 && <><Section>All ideas</Section><div className="mx-4 flex flex-col gap-2">{spare.map(card)}</div></>}
        {parked.length > 0 && <><Section>Saved for later</Section><div className="group mx-4">{parked.map(i => <button key={i.id} className="cell vt-list" style={{ '--vt': 'i-' + i.id } as CSSProperties} onClick={() => setSheet({ kind: 'idea', id: i.id })}><span className="t-body min-w-0 flex-1 truncate">{i.hook}</span><GoalPill s={i.stage} /><I d={IC.chev} s={16} c="var(--label3)" /></button>)}</div></>}
      </> },
  }
  function Calendar() {
    const months = [...new Set(S.slots.map(s => s.at.slice(0, 7)))].sort().map(v => ({ value: v, label: new Date(v + '-15').toLocaleDateString('en-GB', { month: 'short' }) }))
    const [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1), lead = (first.getDay() + 6) % 7, n = new Date(y, m, 0).getDate()
    const byDay: Record<number, Slot> = {}; S.slots.forEach(s => { const d = D(s.at); if (d.getFullYear() === y && d.getMonth() === m - 1) byDay[d.getDate()] = s })
    const sel = S.slots.find(s => s.i === day) ?? null, st = sel && ST[sel.status], t = sel && sel.type === 'Reel' ? tplOf(sel) : undefined, si = sel && idea(sel.idea)
    return <>
      <div className="mx-4 mt-1 flex justify-center"><Tabs aria-label="Month" value={month} onValueChange={v => { document.documentElement.dataset.dir = v > month ? '1' : '-1'; morph('month', () => { setMonth(v); setDay(-1) }) }} options={months} /></div>
      <div className="mx-4 mt-4 grid grid-cols-7 text-center t-cap2 font-semibold l3">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="vt-month mx-4 mt-1 grid grid-cols-7 gap-y-0.5">
        {Array.from({ length: lead }, (_, i) => <span key={'x' + i} />)}
        {Array.from({ length: n }, (_, k) => { const d = k + 1, s = byDay[d], isToday = y === TODAY.getFullYear() && m - 1 === TODAY.getMonth() && d === TODAY.getDate(), on = s && s.i === day
          const tp = s && s.type === 'Reel' ? tplOf(s) : undefined, c = s && ST[s.status].c
          return <button key={d} disabled={!s} onClick={() => pickDay(on ? -1 : s!.i)} className="press relative flex h-[58px] flex-col items-center justify-start gap-1 rounded-[16px] pt-1 transition-colors" style={{ background: on ? 'var(--bg3)' : undefined }}>
            <span className={`t-foot grid size-6 place-items-center rounded-full ${s ? 'font-semibold' : 'l3'}`} style={isToday ? { background: 'var(--blue)', color: '#fff' } : undefined}>{d}</span>
            {s && <span className="vt-day relative grid size-[30px] place-items-center rounded-full" style={{ boxShadow: `0 0 0 2px ${c}`, border: s.status === 'open' ? `1.5px dashed ${c}` : undefined, '--vt': on ? 'none' : 'cover-' + s.i } as CSSProperties}>
              {tp && PREVIEW[tp] ? <video className="thumb size-[26px] rounded-full" src={PREVIEW[tp] + '#t=3'} muted playsInline preload="metadata" />
                : <span style={{ color: c }}><I d={s.type === 'Carousel' ? 'M4 6h12v12H4zM8 3h12v12' : IC.plus} s={14} w={2.4} /></span>}
              {(s.status === 'scheduled' || s.status === 'posted') && <span className="absolute -right-1 -bottom-1 grid size-3.5 place-items-center rounded-full" style={{ background: c }}><I d={IC.check} s={9} w={3.5} c="#000" /></span>}
            </span>}
          </button> })}
      </div>
      <div className="mx-4 mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1">{(['posted', 'scheduled', 'building', 'planned', 'open'] as const).map(k => <span key={k} className="t-cap2 l2 flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: ST[k].c }} />{ST[k].label}</span>)}</div>
      {sel && <div id="daycard" className="rise vt-day relative mx-4 mt-5 overflow-hidden rounded-[30px]" style={{ '--vt': 'daycard' } as CSSProperties}>
        {t && <video aria-hidden className="absolute inset-0 size-full scale-110 object-cover opacity-30" src={PREVIEW[t] + '#t=3'} muted playsInline preload="metadata" />}
        <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, ${GOAL[sel.stage].c} 45%, transparent), transparent 60%)` }} />
        <div className="relative p-3"><Card className="flex gap-3 p-3">
          <Preview tpl={t} w={96} r={14} play vt={['vt-day', 'cover-' + sel.i]} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="t-foot font-semibold" style={{ color: st!.c }}>{st!.label}</span>
            <span className="t-title3 mt-0.5">{fmt(D(sel.at))}</span><span className="t-cap l2">{D(sel.at) > TODAY ? until(D(sel.at)) : 'Done'}</span><span className="t-foot l2">{time(D(sel.at))} · <GoalPill s={sel.stage} /></span>
            <span className="t-sub mt-2 line-clamp-3">{hookOf(sel)}</span>
            <div className="mt-2"><Steps s={sel} labels /></div>
            <span className="flex-1" />
            {(sel.status === 'open' || sel.status === 'planned') && sel.type === 'Reel' && <Button variant="filled" size="sm" className="mt-2 self-start" onClick={e => openSheet({ kind: 'post', id: sel.i }, e.currentTarget.closest('.flex.gap-3'))}>{si ? 'Swap idea' : 'Pick idea'}</Button>}
          </div></Card></div></div>}
      {!sel && <p className="t-sub l3 mt-6 text-center">Tap a day with a circle to see its post</p>}
    </> }
  function TplCard({ v, i = 0 }: { v: Video; i?: number }) { const r = rest(v), C = 2 * Math.PI * 9
    return <button onClick={e => openSheet({ kind: 'video', id: v.id }, e.currentTarget)} className="press rise vt-list text-left" style={{ animationDelay: i * 40 + 'ms', '--vt': 't-' + v.id } as CSSProperties}>
      <Preview tpl={v.id} w={(Math.min(innerWidth, 440) - 44) / 2} r={22} play={!r.left} label={<div className="flex items-end justify-between gap-2"><span className="t-head truncate">{v.name}</span>
        {r.left ? <span className="flex items-center gap-1 t-cap2 font-semibold"><svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="9" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="3" /><circle cx="11" cy="11" r="9" fill="none" stroke="var(--orange)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${C * r.r / COOL} ${C}`} transform="rotate(-90 11 11)" /></svg>{r.left}d</span>
          : <span className="grid size-6 place-items-center rounded-full" style={{ background: 'var(--green)' }}><I d={IC.check} s={14} w={2.8} c="#000" /></span>}</div>} />
    </button> }

  const sheetBody = useMemo(() => {
    if (!sheet) return null
    const Sub = ({ children }: { children: ReactNode }) => <div className="t-foot l2 mt-4 mb-2 font-semibold uppercase">{children}</div>
    if (sheet.kind === 'post') { const s = S.slots[sheet.id as number], cur = idea(s.idea), d = D(s.at), t = tplOf(s)
      const head = <span className="flex items-center gap-2">{fmt(d)} · {time(d)} <GoalPill s={s.stage} /></span>
      if (s.status === 'scheduled' || s.status === 'building') return { t: head, d: s.status === 'building' ? 'Being made now' : 'Scheduled ✓', body: <div className="flex justify-center"><Preview tpl={t} w={150} r={22} play hero /></div> }
      if (s.type === 'Carousel') return { t: head, d: 'Carousel · made in Canva', body: null }
      const pool = S.ideas.filter(x => x.stage === s.stage && x.status === 'new').slice(0, 4)
      return { t: head, d: cur ? cur.hook : 'Pick an idea', body: <>
        {cur && t && <div className="flex justify-center"><Preview tpl={t} w={110} r={18} play hero label={<span className="t-foot font-semibold">{S.videos.find(v => v.id === t)?.name}</span>} /></div>}
        <Sub>{cur ? 'Swap for' : 'Ideas'}</Sub>
        <div className="group" style={{ ['--inset' as string]: '68px' }}>{pool.map(x => { const b = ranked(x, S.videos)[0]
          return <button key={x.id} className="cell" onClick={e => schedule(s.i, x.id, e)}><Preview tpl={b.v.id} w={40} r={10} /><span className="min-w-0 flex-1"><span className="t-sub block">{x.hook}</span><span className="mt-1 flex items-center gap-2"><Fit n={b.s} /><span className="t-cap l2">{fitWord(b.s)}: {b.v.name}</span></span></span></button> })}</div>
        {cur && <Button variant="danger" size="lg" className="mt-4 w-full" onClick={e => commit({ action: 'unschedule', ...at(s) }, 'Idea removed', fmt(D(s.at)), e.currentTarget)}>Remove idea</Button>}</> } }
    if (sheet.kind === 'idea') { const x = idea(sheet.id as string)!, open = S.slots.filter(s => s.stage === x.stage && s.status === 'open' && s.type === 'Reel' && D(s.at) > TODAY), top = ranked(x, S.videos).slice(0, 3)
      return { t: x.hook, d: <span className="flex flex-wrap items-center gap-2"><GoalPill s={x.stage} />{x.proposed && <span className="t-cap l2">suggested for {x.proposed}</span>}</span>, body: <>
        {(x.message || x.evidence) && <div className="t-sub flex flex-col gap-1.5">{x.message && <p>{x.message}</p>}{x.cta && <p className="l2">CTA: {x.cta}</p>}{x.evidence && <p className="l2">Why: {x.evidence}</p>}</div>}
        <Sub>Best templates</Sub>
        <div className="flex gap-3">{top.map((m, k) => <div key={m.v.id} className="w-[84px]"><Preview tpl={m.v.id} w={84} r={14} play={k === 0} hero={k === 0} /><div className="mt-1.5 flex items-center gap-1.5"><Fit n={m.s} /><span className="t-cap truncate">{m.v.name}</span></div><div className="t-cap2 l2">{m.rs.left ? 'free ' + fmt(m.rs.free) : 'ready now'}</div></div>)}</div>
        <Sub>Put it in a post</Sub>
        {open.length ? <div className="flex flex-wrap gap-2">{open.map(s => <Button key={s.i} variant="filled" size="md" onClick={e => schedule(s.i, x.id, e)}>{fmt(D(s.at))}</Button>)}</div> : <span className="t-sub l2">Every {GOAL[x.stage].name} post already has an idea. Save this one for later.</span>}
        <div className="mt-4 flex gap-2">
          <Button size="lg" className="flex-1" onClick={() => commit({ action: x.status === 'parked' ? 'unpark' : 'park', idea: x.id }, x.status === 'parked' ? 'Back in the list' : 'Saved for later', x.hook)}>{x.status === 'parked' ? 'Back to list' : 'Save'}</Button>
          <Button variant="danger" size="lg" className="flex-1" onClick={() => commit({ action: 'drop', idea: x.id }, 'Rejected', x.hook)}>Reject</Button>
        </div></> } }
    if (sheet.kind === 'video') { const v = S.videos.find(x => x.id === sheet.id)!, r = rest(v)
      return { t: v.name, d: r.left ? `Back ${fmt(r.free)} · last used ${fmt(D(v.used))}` : 'Ready', body: <>
        <div className="flex justify-center"><Preview tpl={v.id} w={150} r={22} play hero /></div>
        {r.left > 0 && <div className="mt-3 p-2"><SlideToConfirm onConfirm={() => commit({ action: 'early', group: v.id }, 'Template free', `${v.name} · /gen may use it now`, document.querySelector('[role=dialog] [role=slider]'))} pendingLabel="Saving…" successLabel="Free">Slide to use early</SlideToConfirm></div>}</> } }
    const d = S.drive.find(x => x.id === sheet.id)!
    return { t: d.name, d: d.note, body: d.state === 'done' ? null : d.next ? <p className="t-sub l2">Up next for /rescene</p>
      : <Button variant="filled" size="lg" className="w-full" onClick={e => commit({ action: 'drive-next', id: d.id }, 'Up next for /rescene', d.name, e.currentTarget)}>Rescene this next</Button> }
  }, [sheet, S])

  return <>
    <main className="scroll fixed inset-0 overflow-y-auto pt-[calc(env(safe-area-inset-top)+8px)] pb-36">
      <div className="mx-auto max-w-[440px]">
        <div className="mx-4"><h1 className="t-large">{TABS.find(t => t.value === tab)!.label}</h1><p className="t-sub l2">{SUB[tab]}</p></div>
        {screens[tab]()}
      </div>
    </main>
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-[560px]">
      <Tabs kind="nav" aria-label="Sections" value={tab} onValueChange={setTab} options={TABS.map(t => ({ value: t.value, 'aria-label': t.label, label: <><span className="ind"><I d={t.icon} s={22} /></span>{'short' in t ? t.short : t.label}</> }))} />
    </nav>
    <Sheet open={!!sheet} onOpenChange={o => { if (!o) closeSheet() }}>
        {sheetBody && <><SheetTitle>{sheetBody.t}</SheetTitle><SheetDescription>{sheetBody.d}</SheetDescription>
          {sheetBody.body && <div className="mt-4 px-6">{sheetBody.body}</div>}</>}
    </Sheet>
    <Toaster toaster={toaster} />
  </>
}
createRoot(document.getElementById('root')!).render(<Root />)
