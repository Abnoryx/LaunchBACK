import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import './index.css'
import { GlassButton, GlassCard, GlassTabs, GlassSlideToConfirm } from '@/components/liquid-glass'
import { sweepPage, sweepFrom, pullPage, SWEEP } from '@/components/liquid-glass/glass-sweep'
import { GlassDialog, GlassDialogContent, GlassDialogTitle, GlassDialogDescription } from '@/components/liquid-glass/glass-dialog'
import { createToaster, GlassToaster } from '@/components/liquid-glass/glass-toast'

/* ---------- demo data: real repo state, Fri 11 Dec 2026 ---------- */
const TODAY = new Date('2026-12-11T12:00:00'), COOL = 30
type Stage = 'TOFU' | 'MOFU' | 'BOFU'
type Video = { id: string; name: string; used: string; run: string }
type Set = { id: string; name: string; state: 'progress' | 'broken' | 'done' | 'todo'; note: string }
type Idea = { id: string; stage: Stage; hook: string; status: 'new' | 'picked' | 'used' | 'parked' | 'dropped' }
type Slot = { i: number; at: string; stage: Stage; type: string; idea: string; status: 'posted' | 'scheduled' | 'building' | 'planned' | 'open' }
type Data = { videos: Video[]; drive: Set[]; ideas: Idea[]; slots: Slot[] }
const SEED: Data = {
  videos: [
    { id: 'gen', name: 'Gen', used: '2026-11-25', run: 'michelin_gen' },
    { id: 'sells', name: 'Sells', used: '2026-11-30', run: 'forty_hours_sells' },
    { id: 'hormozi', name: 'Hormozi', used: '2026-12-01', run: 'monkey_jar' },
    { id: 'psych', name: 'Psychology Trick', used: '2026-12-07', run: 'wrong_views' },
    { id: 'stop', name: 'Stop', used: '2026-12-08', run: 'free_value' },
  ],
  drive: [
    { id: 'brands', name: 'Brands Are Beliefs', state: 'progress', note: 'Being built · step 2 of 5' },
    { id: 'biz', name: "Your Business Doesn't Need You", state: 'broken', note: 'Zip is broken: only 48 of 108 files came through. Re-upload it to Drive.' },
    { id: 'noupfront', name: 'No Upfront Payment = No Project', state: 'done', note: 'Built. Add it so /gen can use it.' },
  ],
  ideas: ([
    ['I-010', 'BOFU', 'What happens when you DM BUILD', 'picked'], ['I-011', 'TOFU', 'Why your most-saved post sold nothing', 'picked'],
    ['I-012', 'BOFU', "Who we build with, and who we don't", 'picked'], ['I-014', 'BOFU', 'Why your first product should be small', 'picked'],
    ['I-015', 'TOFU', 'Your 2027 product is already in your comments', 'picked'], ['I-016', 'MOFU', 'Validate before you build: 3 tests in 48 hours', 'picked'],
    ['I-023', 'TOFU', "Free value built your audience. It won't pay you.", 'used'], ['I-004', 'MOFU', "Praise doesn't pay. Questions do.", 'new'],
    ['I-005', 'TOFU', 'Stop reading your likes. Read your questions.', 'new'], ['I-006', 'TOFU', 'Your most-asked question is a course outline', 'new'],
    ['I-009', 'MOFU', 'Reading one comment section in 60 seconds', 'new'], ['I-018', 'TOFU', "You already wrote your course. It's in your DMs.", 'new'],
    ['I-024', 'TOFU', 'Your comments are demand. You have no supply.', 'new'], ['I-025', 'MOFU', "One comment says 'fire'. One asks 'how?'", 'new'],
    ['I-027', 'MOFU', "Count your questions for 7 days. Here's how.", 'new'], ['I-030', 'BOFU', "You teach. We build. Here's the split.", 'new'],
    ['I-032', 'BOFU', 'You have the audience. Not the time to build.', 'new'], ['I-035', 'TOFU', 'Broad teaching gets views. A narrow skill gets buyers.', 'new'],
  ] as const).map(([id, stage, hook, status]) => ({ id, stage, hook, status })) as Idea[],
  slots: ([
    ['2026-12-07T18:00', 'TOFU', 'Reel', 'michelin_gen', 'posted'], ['2026-12-09T12:30', 'MOFU', 'Reel', 'forty_hours_sells', 'posted'], ['2026-12-10T12:30', 'TOFU', 'Reel', 'monkey_jar', 'posted'],
    ['2026-12-14T14:00', 'TOFU', 'Reel', 'wrong_views', 'scheduled'], ['2026-12-16T12:30', 'TOFU', 'Reel', 'I-023', 'building'],
    ['2026-12-17T12:30', 'MOFU', 'Carousel', '', 'open'], ['2026-12-21T14:00', 'BOFU', 'Reel', 'I-010', 'planned'],
    ['2026-12-23T12:30', 'TOFU', 'Reel', 'I-011', 'planned'], ['2026-12-24T12:30', 'BOFU', 'Reel', 'I-012', 'planned'],
    ['2026-12-28T14:00', 'MOFU', 'Carousel', '', 'open'], ['2026-12-30T12:30', 'BOFU', 'Reel', 'I-014', 'planned'],
    ['2026-12-31T12:30', 'TOFU', 'Reel', 'I-015', 'planned'], ['2027-01-04T14:00', 'MOFU', 'Reel', 'I-016', 'planned'],
    ['2027-01-06T12:30', 'TOFU', 'Reel', '', 'open'], ['2027-01-07T12:30', 'BOFU', 'Reel', '', 'open'],
    ['2027-01-13T12:30', 'TOFU', 'Reel', '', 'open'], ['2027-01-14T12:30', 'TOFU', 'Reel', '', 'open'],
  ] as const).map(([at, stage, type, idea, status], i) => ({ i, at, stage, type, idea, status })) as Slot[],
}

/* ---------- helpers ---------- */
const D = (s: string) => new Date(s.length > 10 ? s : s + 'T12:00:00')
const fmt = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const time = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const rest = (v: Video) => { const r = Math.round((+TODAY - +D(v.used)) / 864e5); return { r: Math.min(r, COOL), left: Math.max(COOL - r, 0), free: new Date(+D(v.used) + COOL * 864e5) } }
/* demo match score (the real one = gen.groups fit + stage mood, written by each session) */
const score = (idea: Idea, v: Video) => { let h = 7; for (const c of idea.id + v.id) h = (h * 31 + c.charCodeAt(0)) % 997; return 58 + (h % 40) }
const ranked = (idea: Idea, vs: Video[]) => vs.map(v => ({ v, s: score(idea, v), rs: rest(v) })).sort((a, b) => b.s - a.s)
const toaster = createToaster()

/* ---------- real previews: the reel each template last made (PostZen, loaded at runtime, never in git) ---------- */
const M = 'https://media.postzen.dev/users/m979w2caq2gxmy1a516cdvxht18gy03s/media/'
const PREVIEW: Record<string, string> = {
  gen: M + '98d6ff26-70cc-450c-a0bb-da7dba67766a/michelin_newvoice_1080p.mp4', sells: M + '12db4350-5faa-48b0-9f5b-6e4d1ca67383/forty_hours_newvoice_1080p.mp4',
  hormozi: M + 'aa821f72-d3a1-4c28-8e13-c2e0dbb1edee/monkey_jar_deepvoice_1080p.mp4', psych: M + '2f991a14-7c4f-4551-8f64-af21ff513ce5/wrong_views_newvoice_1080p.mp4',
  stop: M + '9fc1631b-f0e3-4f15-9ec1-786774de2a13/free_value_1080p.mp4',
}
const RUN_TPL: Record<string, string> = { wrong_views: 'psych', 'I-023': 'stop', michelin_gen: 'gen', forty_hours_sells: 'sells', monkey_jar: 'hormozi' }
const ST: Record<Slot['status'], { c: string; label: string }> = { posted: { c: 'var(--gray)', label: 'Posted' }, scheduled: { c: 'var(--green)', label: 'Scheduled' }, building: { c: 'var(--orange)', label: 'Being made' }, planned: { c: 'var(--blue)', label: 'Idea picked' }, open: { c: 'var(--red)', label: 'Needs idea' } }

/* ---------- plain words + HIG system colours (dark) ---------- */
const GOAL: Record<Stage, { name: string; c: string; icon: string }> = {
  TOFU: { name: 'Reach', c: 'var(--teal)', icon: 'M3 12h4l3-8 4 16 3-8h4' },
  MOFU: { name: 'Trust', c: 'var(--orange)', icon: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z' },
  BOFU: { name: 'Sell', c: 'var(--indigo)', icon: 'M4 5h16v11H8l-4 4z' },
}
const fit = (n: number) => (n >= 90 ? 3 : n >= 75 ? 2 : 1)
const until = (d: Date) => { const n = Math.round((+d - +TODAY) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `in ${n} days` }

/* ---------- pieces ---------- */
const I = ({ d, s = 20, w = 1.9, c }: { d: string; s?: number; w?: number; c?: string }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c ?? 'currentColor'} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={d} /></svg>
const IC = { check: 'M5 12.5l4.5 4.5L19 7', hammer: 'M14 4l6 6-3 3-6-6zM11 7l-8 8 3 3 8-8', plus: 'M12 5v14M5 12h14', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z', clock: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', warn: 'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', play: 'M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM10 9.5v5l4-2.5z', chev: 'M9 6l6 6-6 6' }
const GoalPill = ({ s }: { s: Stage }) => <span className="t-cap2 inline-flex items-center gap-1 rounded-full px-2 py-1 font-semibold" style={{ color: GOAL[s].c, background: `color-mix(in srgb, ${GOAL[s].c} 18%, transparent)` }}><I d={GOAL[s].icon} s={12} w={2.4} />{GOAL[s].name}</span>
/** Where a post is: Idea → Template → Made → Scheduled (labels on big cards) */
const STEP = { open: 0, planned: 2, building: 3, scheduled: 4, posted: 4 } as const
const Steps = ({ s, labels }: { s: Slot; labels?: boolean }) => { const n = STEP[s.status], c = ST[s.status].c
  return <div className="flex gap-1" aria-label={`${n} of 4 steps done`}>{['Idea', 'Template', 'Made', 'Scheduled'].map((l, k) => <div key={l} className="flex-1">
    <div className="h-1 rounded-full" style={{ background: k < n ? c : 'var(--fill)' }} />{labels && <div className={`t-cap2 mt-1 ${k < n ? '' : 'l3'}`}>{l}</div>}</div>)}</div> }
const fitWord = (n: number) => ['', 'OK fit', 'Good fit', 'Great fit'][fit(n)]
const Fit = ({ n }: { n: number }) => <span className="inline-flex gap-0.5" aria-label={['', 'OK', 'Good', 'Great'][fit(n)] + ' fit'}>{[1, 2, 3].map(k => <span key={k} className="h-2.5 w-1 rounded-full" style={{ background: k <= fit(n) ? 'var(--green)' : 'var(--fill)' }} />)}</span>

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
  { value: 'next', label: 'Up next', icon: 'M12 2v2M12 20v2M2 12h2M20 12h2M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { value: 'cal', label: 'Calendar', icon: IC.cal },
  { value: 'templates', label: 'Templates', icon: IC.play },
  { value: 'ideas', label: 'Ideas', icon: IC.bulb },
] as const
type Tab = (typeof TABS)[number]['value']
const SUB: Record<Tab, string> = { next: 'What to do next, and what is coming', cal: 'Posts go out Mon 2 PM, Wed and Thu 12:30 PM', templates: 'Videos /gen can copy. Each rests 30 days after use.', ideas: 'Spare ideas, each with the template that fits it best' }

/* ---------- motion ---------- */
/** The reference site's own landing turn: a ring from what was pressed, the kit's palette, colour left on the edges. */
const TURN = { from: 'center' as const, colors: null, tune: { edge: 30, tones: 0.15, linger: 0.3, sink: 1, beat: 380 } }
let vtId = 0
/** A change morphs: named things fly from where they were to where they are (View Transitions). `kind` picks which names are on (index.css). */
function morph(kind: string, fn: () => void, ready?: () => boolean) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-sweep')) { flushSync(fn); return null }
  const html = document.documentElement, id = ++vtId; html.dataset.vt = kind
  const vt = document.startViewTransition(async () => { flushSync(fn); if (ready) for (let k = 0; k < 12 && !ready(); k++) await new Promise(r => setTimeout(r, 16)) })
  vt.finished.finally(() => { if (vtId === id) delete html.dataset.vt })
  return vt
}

/* ---------- app ---------- */
function App() {
  const [S, setS] = useState<Data>(() => JSON.parse(localStorage.getItem('lbplan6') || 'null') || structuredClone(SEED))
  const [tab, setTabRaw] = useState<Tab>('next')
  const [goal, setGoal] = useState<'All' | Stage>('All')
  const [month, setMonth] = useState('2026-12')
  const [day, setDay] = useState(() => S.slots.find(s => D(s.at) > TODAY)?.i ?? -1)
  const heroSrc = useRef<HTMLElement | null>(null)
  const [sheet, setSheet] = useState<null | { kind: 'post' | 'idea' | 'video' | 'drive'; id: string | number }>(null)
  /* the page leans in as the slide is pulled, before its wave (the kit's pullPage) */
  useEffect(() => { if (sheet?.kind !== 'video') return; let stop: (() => void) | undefined
    const t = setTimeout(() => { const el = document.querySelector('[role=dialog] [role=slider]'); if (el) stop = pullPage(el, TURN.from) }, 400)
    return () => { clearTimeout(t); stop?.() } }, [sheet])
  const idea = (id: string) => S.ideas.find(x => x.id === id)
  const hookOf = (s: Slot) => s.type === 'Carousel' ? 'Carousel · made in Canva' : idea(s.idea)?.hook ?? (s.idea ? s.idea.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()) : 'Needs an idea')
  const tplOf = (s: Slot) => RUN_TPL[s.idea] ?? (idea(s.idea) ? ranked(idea(s.idea)!, S.videos)[0].v.id : undefined)
  const ready = S.videos.filter(v => !rest(v).left), resting = S.videos.filter(v => rest(v).left).sort((a, b) => +rest(a).free - +rest(b).free)
  const future = S.slots.filter(s => D(s.at) > TODAY)

  /* page change: View Transition, sliding the way the tab moved */
  const setTab = (t: Tab) => { if (t === tab) return
    const order = TABS.map(x => x.value), dir = order.indexOf(t) > order.indexOf(tab) ? 1 : -1
    document.documentElement.style.setProperty('--dir', String(dir))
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
  const commit = (fn: (d: Data) => void, msg: string, sub: string, el?: Element | null) => {
    const d = structuredClone(S); fn(d); localStorage.setItem('lbplan6', JSON.stringify(d)); heroSrc.current = null
    const apply = () => flushSync(() => { setS(d); setSheet(null) }), say = () => toaster(msg, { description: sub })
    const work = new Promise<void>(r => setTimeout(r, SWEEP.gather))
    if (el && sweepPage({ ...sweepFrom(el, TURN.from), under: null, colors: TURN.colors, tune: TURN.tune, work, change: apply })) { work.then(() => setTimeout(say, 1100)); return work }
    morph('list', () => { setS(d); setSheet(null) }); say(); return Promise.resolve() }
  const schedule = (slot: number, id: string, e: { currentTarget: Element }) => commit(d => { const s = d.slots[slot], old = d.ideas.find(x => x.id === s.idea); if (old?.status === 'picked') old.status = 'new'
    d.slots.forEach(x => { if (x.idea === id) { x.idea = ''; x.status = 'open' } }); s.idea = id; s.status = 'planned'; d.ideas.find(x => x.id === id)!.status = 'picked' },
    'Scheduled', `${fmt(D(S.slots[slot].at))} · ${idea(id)!.hook}`, e.currentTarget)

  const screens: Record<Tab, () => ReactNode> = {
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
              <GlassButton material="tinted" size="md" className="w-full bg-[var(--blue)] text-white" onClick={e => { e.stopPropagation(); openSheet({ kind: 'post', id: next.i }, e.currentTarget.closest('[role=button]')) }}>{ni ? 'Open post' : 'Pick idea'}</GlassButton>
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
          <span className="min-w-0 flex-1"><span className="t-body block truncate">{d.name}</span><span className="t-foot l2 block">{{ progress: 'Being built · step 2 of 5', broken: 'Broken zip · re-upload', done: 'Built · tap to add', todo: 'Waiting' }[d.state]}</span></span><I d={IC.chev} s={16} c="var(--label3)" /></button> })}</div>
    </>,
    ideas: () => { const spare = S.ideas.filter(i => i.status === 'new' && (goal === 'All' || i.stage === goal)), parked = S.ideas.filter(i => i.status === 'parked')
      return <>
        <div className="mx-4 mt-2 flex justify-center"><GlassTabs aria-label="Goal" size="sm" value={goal} onValueChange={v => morph('list', () => setGoal(v))} options={[{ value: 'All', label: `All ${S.ideas.filter(i => i.status === 'new').length}` }, ...(['TOFU', 'MOFU', 'BOFU'] as const).map(v => ({ value: v, label: GOAL[v].name }))]} /></div>
        <div className="mx-4 mt-4 flex flex-col gap-2">{spare.map((i, k) => { const b = ranked(i, S.videos)[0]
          return <button key={i.id} onClick={e => openSheet({ kind: 'idea', id: i.id }, e.currentTarget)} className="press rise vt-list flex items-center gap-3 rounded-[22px] p-2.5 pr-4 text-left" style={{ background: 'var(--bg2)', animationDelay: k * 30 + 'ms', '--vt': 'i-' + i.id } as CSSProperties}>
            <Preview tpl={b.v.id} w={44} r={12} />
            <span className="min-w-0 flex-1"><span className="t-head block">{i.hook}</span><span className="mt-1 flex items-center gap-2"><GoalPill s={i.stage} /><Fit n={b.s} /><span className="t-cap l2">{fitWord(b.s)}: {b.v.name}</span></span></span></button> })}</div>
        {parked.length > 0 && <><Section>Parked</Section><div className="group mx-4">{parked.map(i => <button key={i.id} className="cell vt-list" style={{ '--vt': 'i-' + i.id } as CSSProperties} onClick={() => setSheet({ kind: 'idea', id: i.id })}><span className="t-body min-w-0 flex-1 truncate">{i.hook}</span><I d={IC.chev} s={16} c="var(--label3)" /></button>)}</div></>}
      </> },
  }
  function Calendar() {
    const months = [{ value: '2026-12', label: 'December' }, { value: '2027-01', label: 'January' }]
    const [y, m] = month.split('-').map(Number), first = new Date(y, m - 1, 1), lead = (first.getDay() + 6) % 7, n = new Date(y, m, 0).getDate()
    const byDay: Record<number, Slot> = {}; S.slots.forEach(s => { const d = D(s.at); if (d.getFullYear() === y && d.getMonth() === m - 1) byDay[d.getDate()] = s })
    const sel = S.slots.find(s => s.i === day) ?? null, st = sel && ST[sel.status], t = sel && sel.type === 'Reel' ? tplOf(sel) : undefined, si = sel && idea(sel.idea)
    return <>
      <div className="mx-4 mt-1 flex justify-center"><GlassTabs aria-label="Month" size="sm" value={month} onValueChange={v => { document.documentElement.style.setProperty('--dir', v > month ? '1' : '-1'); morph('month', () => { setMonth(v); setDay(-1) }) }} options={months} /></div>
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
        {t && <video aria-hidden className="absolute inset-0 size-full scale-150 object-cover opacity-70 blur-2xl" src={PREVIEW[t] + '#t=3'} muted playsInline preload="metadata" />}
        <div aria-hidden className="absolute inset-0" style={{ background: `radial-gradient(120% 90% at 0% 0%, color-mix(in srgb, ${GOAL[sel.stage].c} 45%, transparent), transparent 60%)` }} />
        <div className="relative p-3"><GlassCard className="flex gap-3 rounded-[26px] p-3" tint={0.35} blur={14}>
          <Preview tpl={t} w={96} r={14} play vt={['vt-day', 'cover-' + sel.i]} />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="t-foot font-semibold" style={{ color: st!.c }}>{st!.label}</span>
            <span className="t-title3 mt-0.5">{fmt(D(sel.at))}</span><span className="t-cap l2">{D(sel.at) > TODAY ? until(D(sel.at)) : 'Done'}</span><span className="t-foot l2">{time(D(sel.at))} · <GoalPill s={sel.stage} /></span>
            <span className="t-sub mt-2 line-clamp-3">{hookOf(sel)}</span>
            <div className="mt-2"><Steps s={sel} labels /></div>
            <span className="flex-1" />
            {(sel.status === 'open' || sel.status === 'planned') && sel.type === 'Reel' && <GlassButton material="tinted" size="sm" className="mt-2 self-start bg-[var(--blue)] text-white" onClick={e => openSheet({ kind: 'post', id: sel.i }, e.currentTarget.closest('.flex.gap-3'))}>{si ? 'Swap idea' : 'Pick idea'}</GlassButton>}
          </div></GlassCard></div></div>}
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
        {cur && <GlassButton size="lg" className="mt-4 w-full text-[var(--red)]" onClick={e => commit(d => { const o = d.ideas.find(x => x.id === s.idea); if (o) o.status = 'new'; d.slots[s.i].idea = ''; d.slots[s.i].status = 'open' }, 'Idea removed', fmt(D(s.at)), e.currentTarget)}>Remove idea</GlassButton>}</> } }
    if (sheet.kind === 'idea') { const x = idea(sheet.id as string)!, open = S.slots.filter(s => s.stage === x.stage && s.status === 'open' && s.type === 'Reel' && D(s.at) > TODAY), top = ranked(x, S.videos).slice(0, 3)
      return { t: x.hook, d: <GoalPill s={x.stage} />, body: <>
        <Sub>Best templates</Sub>
        <div className="flex gap-3">{top.map((m, k) => <div key={m.v.id} className="w-[84px]"><Preview tpl={m.v.id} w={84} r={14} play={k === 0} hero={k === 0} /><div className="mt-1.5 flex items-center gap-1.5"><Fit n={m.s} /><span className="t-cap truncate">{m.v.name}</span></div><div className="t-cap2 l2">{m.rs.left ? 'free ' + fmt(m.rs.free) : 'ready now'}</div></div>)}</div>
        <Sub>Put it in a post</Sub>
        {open.length ? <div className="flex flex-wrap gap-2">{open.map(s => <GlassButton key={s.i} material="tinted" size="md" className="bg-[var(--blue)] text-white" onClick={e => schedule(s.i, x.id, e)}>{fmt(D(s.at))}</GlassButton>)}</div> : <span className="t-sub l2">Every {GOAL[x.stage].name} post already has an idea. Park this one for later.</span>}
        <div className="mt-4 flex gap-2">
          <GlassButton size="lg" className="flex-1" onClick={() => commit(d => { const o = d.ideas.find(y => y.id === x.id)!; o.status = o.status === 'parked' ? 'new' : 'parked' }, x.status === 'parked' ? 'Unparked' : 'Parked', x.hook)}>{x.status === 'parked' ? 'Unpark' : 'Park'}</GlassButton>
          <GlassButton size="lg" className="flex-1 text-[var(--red)]" onClick={() => commit(d => { d.ideas.find(y => y.id === x.id)!.status = 'dropped' }, 'Deleted', x.hook)}>Delete</GlassButton>
        </div></> } }
    if (sheet.kind === 'video') { const v = S.videos.find(x => x.id === sheet.id)!, r = rest(v)
      return { t: v.name, d: r.left ? `Back ${fmt(r.free)} · last used ${fmt(D(v.used))}` : 'Ready', body: <>
        <div className="flex justify-center"><Preview tpl={v.id} w={150} r={22} play hero /></div>
        {r.left > 0 && <div data-sweep-keep className="mt-3 p-2"><GlassSlideToConfirm onConfirm={() => commit(d => { d.videos.find(x => x.id === v.id)!.used = '2026-10-01' }, 'Template free', v.name, document.querySelector('[role=dialog] [role=slider]'))} pendingLabel="Saving…" successLabel="Free">Slide to use early</GlassSlideToConfirm></div>}</> } }
    const d = S.drive.find(x => x.id === sheet.id)!, a = { progress: ['Mark built', 'built'], broken: ['Re-uploaded', 'todo'], done: ['Add to templates', 'pub'], todo: ['Build next', 'next'] }[d.state]
    return { t: d.name, d: d.note, body: <GlassButton material="tinted" size="lg" className="w-full bg-[var(--blue)] text-white" onClick={e => commit(x => { const s = x.drive.find(y => y.id === d.id)!
      if (a[1] === 'built') { s.state = 'done'; s.note = 'Built' } if (a[1] === 'todo') { s.state = 'todo'; s.note = 'Re-uploaded, waiting' }
      if (a[1] === 'next') s.note = 'Up first'
      if (a[1] === 'pub') { x.drive = x.drive.filter(y => y.id !== d.id); x.videos.push({ id: d.id, name: d.name, used: '2026-10-01', run: 'new' }) } }, a[1] === 'pub' ? 'Added to templates' : 'Updated', d.name, e.currentTarget)}>{a[0]}</GlassButton> }
  }, [sheet, S])

  return <>
    <main className="scroll fixed inset-0 overflow-y-auto pt-[calc(env(safe-area-inset-top)+8px)] pb-36">
      <div className="mx-auto max-w-[440px]">
        <div className="mx-4"><h1 className="t-large">{TABS.find(t => t.value === tab)!.label}</h1><p className="t-sub l2">{SUB[tab]}</p></div>
        {screens[tab]()}
        <div className="mt-10 text-center"><button className="t-foot l3 min-h-11" onClick={e => commit(d => Object.assign(d, structuredClone(SEED)), 'Demo reset', 'Back to the start', e.currentTarget)}>Reset demo</button></div>
      </div>
    </main>
    <nav className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+14px)] flex justify-center">
      <GlassTabs aria-label="Sections" size="lg" value={tab} onValueChange={setTab} options={TABS.map(t => ({ value: t.value, 'aria-label': t.label, label: <span className="flex w-[52px] flex-col items-center gap-0.5 text-[10px] leading-none font-semibold"><I d={t.icon} s={22} />{t.label}</span> }))} />
    </nav>
    <GlassDialog open={!!sheet} onOpenChange={o => { if (!o) closeSheet() }}>
      <GlassDialogContent className="w-[min(400px,calc(100vw-24px))]">
        {sheetBody && <><GlassDialogTitle>{sheetBody.t}</GlassDialogTitle><GlassDialogDescription>{sheetBody.d}</GlassDialogDescription>
          {sheetBody.body && <div className="mt-3">{sheetBody.body}</div>}</>}
      </GlassDialogContent>
    </GlassDialog>
    <GlassToaster toaster={toaster} side="top" align="center" />
  </>
}
createRoot(document.getElementById('root')!).render(<App />)
