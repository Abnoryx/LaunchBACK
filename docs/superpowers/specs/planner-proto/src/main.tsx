import { createRoot } from 'react-dom/client'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import './index.css'
import { GlassButton, GlassTabs, GlassSlideToConfirm } from '@/components/liquid-glass'
import { GlassDialog, GlassDialogContent, GlassDialogTitle, GlassDialogDescription } from '@/components/liquid-glass/glass-dialog'
import { createToaster, GlassToaster } from '@/components/liquid-glass/glass-toast'

/* ---------- demo data: real repo state, Fri 11 Dec 2026 ---------- */
const TODAY = new Date('2026-12-11T12:00:00'), COOL = 30
type Stage = 'TOFU' | 'MOFU' | 'BOFU'
type Video = { id: string; name: string; used: string; run: string }
type Set = { id: string; name: string; state: 'progress' | 'broken' | 'done' | 'todo'; note: string }
type Idea = { id: string; stage: Stage; hook: string; status: 'new' | 'picked' | 'used' | 'parked' | 'dropped' }
type Slot = { i: number; at: string; stage: Stage; type: string; idea: string; status: 'scheduled' | 'building' | 'planned' | 'open' }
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
    { id: 'brands', name: 'Brands Are Beliefs', state: 'progress', note: 'Preflight pass 2 of 5' },
    { id: 'biz', name: "Your Business Doesn't Need You", state: 'broken', note: 'Zip corrupt · 48 of 108 files' },
    { id: 'noupfront', name: 'No Upfront Payment = No Project', state: 'done', note: 'Built · not in library yet' },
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

/* ---------- plain words ---------- */
const GOAL: Record<Stage, { name: string; why: string; c: string }> = {
  TOFU: { name: 'Reach', why: 'get new people to find you', c: '#30b0c7' },
  MOFU: { name: 'Trust', why: 'show you know your stuff', c: '#ff9500' },
  BOFU: { name: 'Sell', why: 'get people to DM BUILD', c: '#5856d6' },
}
const STEPS = ['Idea', 'Template', 'Made', 'Scheduled']
const stepOf = (s: Slot) => ({ open: 0, planned: 1, building: 2, scheduled: 4 })[s.status]
const fit = (n: number) => (n >= 90 ? 'Great fit' : n >= 75 ? 'Good fit' : 'OK fit')
const until = (d: Date) => { const n = Math.round((+d - +TODAY) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days` }

/* ---------- small pieces ---------- */
const Goal = ({ s }: { s: Stage }) => <span className="rounded-full px-2 py-0.5 text-[12px] font-semibold" style={{ color: GOAL[s].c, background: GOAL[s].c + '1f' }}>{GOAL[s].name}</span>
const Chev = () => <svg width="8" height="14" viewBox="0 0 8 14" className="shrink-0 text-[#c4c4c7]"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
const Head = ({ children, note }: { children: ReactNode; note?: string }) => <div className="mx-5 mt-7 mb-2"><h2 className="text-[20px] font-bold tracking-tight">{children}</h2>{note && <p className="text-[14px] text-[#3c3c43]/60">{note}</p>}</div>
const Muted = ({ children }: { children: ReactNode }) => <span className="text-[14px] text-[#3c3c43]/60">{children}</span>
const Steps = ({ n }: { n: number }) => <div className="mt-3 flex gap-1">{STEPS.map((t, i) => <div key={t} className="flex-1"><div className="h-1 rounded-full" style={{ background: i < n ? '#34c759' : '#e5e5ea' }} /><div className={`mt-1 text-[11px] ${i < n ? 'text-[#34c759]' : 'text-[#3c3c43]/40'}`}>{t}</div></div>)}</div>
const Row = ({ onClick, children, right }: { onClick?: () => void; children: ReactNode; right?: ReactNode }) =>
  <button className="cell" onClick={onClick}><span className="min-w-0 flex-1">{children}</span>{right}<Chev /></button>
const Empty = ({ children }: { children: ReactNode }) => <p className="mx-5 rounded-[22px] bg-white/60 p-4 text-[15px] text-[#3c3c43]/60">{children}</p>

const icon = (d: string) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
const TABS = [
  { value: 'next', label: 'Up next', title: 'Up next', icon: icon('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4') },
  { value: 'templates', label: 'Templates', title: 'Templates', icon: icon('M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM10 9.5v5l4-2.5z') },
  { value: 'ideas', label: 'Ideas', title: 'Ideas', icon: icon('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z') },
] as const
type Tab = (typeof TABS)[number]['value']

/* ---------- app ---------- */
function App() {
  const [S, setS] = useState<Data>(() => JSON.parse(localStorage.getItem('lbplan3') || 'null') || structuredClone(SEED))
  const [tab, setTab] = useState<Tab>('next')
  const [goal, setGoal] = useState<'All' | Stage>('All')
  const [sheet, setSheet] = useState<null | { kind: 'post' | 'idea' | 'video' | 'drive'; id: string | number }>(null)
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0) }, [tab])
  const commit = (fn: (d: Data) => void, msg: string) => { const d = structuredClone(S); fn(d); localStorage.setItem('lbplan3', JSON.stringify(d)); setS(d); setSheet(null); toaster(msg, { description: 'Demo · saves to the repo when live' }) }
  const idea = (id: string) => S.ideas.find(x => x.id === id)
  const bestFor = (i: Idea) => ranked(i, S.videos)[0]
  const ready = S.videos.filter(v => !rest(v).left), resting = S.videos.filter(v => rest(v).left).sort((a, b) => +rest(a).free - +rest(b).free)
  const future = S.slots.filter(s => D(s.at) > TODAY)
  const schedule = (slot: number, id: string) => commit(d => { const s = d.slots[slot], old = d.ideas.find(x => x.id === s.idea); if (old?.status === 'picked') old.status = 'new'
    d.slots.forEach(x => { if (x.idea === id) { x.idea = ''; x.status = 'open' } }); s.idea = id; s.status = 'planned'; d.ideas.find(x => x.id === id)!.status = 'picked' }, `Scheduled for ${fmt(D(S.slots[slot].at))}`)

  const PostCard = ({ s, big }: { s: Slot; big?: boolean }) => { const i = idea(s.idea), b = i && bestFor(i), d = D(s.at)
    return <div role="button" tabIndex={0} onClick={() => setSheet({ kind: 'post', id: s.i })} className={`block w-full cursor-pointer rounded-[26px] bg-white text-left active:bg-[#f2f2f7] ${big ? 'p-5' : 'p-4'}`}>
      <div className="flex items-center gap-2"><span className="text-[13px] font-semibold text-[#3c3c43]/60">{fmt(d)} · {time(d)} · {until(d)}</span><span className="flex-1" /><Goal s={s.stage} /></div>
      <div className={`mt-1.5 font-bold tracking-tight ${big ? 'text-[24px] leading-tight' : 'text-[17px] leading-snug'}`}>{i ? i.hook : s.type === 'Carousel' ? 'Carousel · made in Canva' : <span className="text-[#ff3b30]">Needs an idea</span>}</div>
      {b && s.status === 'planned' && <div className="mt-1"><Muted>Template: <b className="font-semibold text-black">{b.v.name}</b> · {b.rs.left ? `resting till ${fmt(b.rs.free)}` : 'ready'}</Muted></div>}
      {s.type === 'Reel' && <Steps n={stepOf(s)} />}
      {big && <GlassButton material="tinted" size="lg" className="mt-4 w-full bg-[#007aff] text-white" onClick={e => { e.stopPropagation(); setSheet({ kind: 'post', id: s.i }) }}>{i ? 'Check it' : 'Choose an idea'}</GlassButton>}
    </div> }

  const screens: Record<Tab, () => ReactNode> = {
    next: () => { const todo = future.filter(s => s.status === 'planned' || s.status === 'open'), next = todo.find(s => s.type === 'Reel') ?? todo[0]
      const needIdea = future.filter(s => s.status === 'open' && s.type === 'Reel').length, broken = S.drive.filter(d => d.state === 'broken')
      return <>
        <p className="mx-5 -mt-1 text-[15px] text-[#3c3c43]/60">{fmt(TODAY)} · posts go out Mon, Wed and Thu</p>
        {(needIdea > 0 || !ready.length || broken.length > 0) && <div className="mx-4 mt-4 rounded-[22px] bg-[#fff4e5] p-4 text-[15px]">
          <div className="font-semibold">To sort out</div>
          <ul className="mt-1 list-disc pl-5 text-[#3c3c43]/80">
            {needIdea > 0 && <li>{needIdea} reels still need an idea</li>}
            {!ready.length && <li>No templates free until {fmt(rest(resting[0]).free)}</li>}
            {broken.map(d => <li key={d.id}>{d.name}: re-upload the zip</li>)}
          </ul></div>}
        {next && <><Head>Next to make</Head><div className="mx-4"><PostCard s={next} big /></div></>}
        <Head note="Tap a post to change it">Coming up</Head>
        <div className="mx-4 flex flex-col gap-2">{future.filter(s => s !== next).map(s => <PostCard key={s.i} s={s} />)}</div>
      </> },
    templates: () => <>
      <p className="mx-5 -mt-1 text-[15px] text-[#3c3c43]/60">Each template is one whole video. After a reel uses it, it rests {COOL} days.</p>
      <Head>Ready to use</Head>
      {ready.length ? <div className="group mx-4">{ready.map(v => <Row key={v.id} onClick={() => setSheet({ kind: 'video', id: v.id })}><span className="block text-[17px]">{v.name}</span><Muted>Free now</Muted></Row>)}</div> : <Empty>None right now. The first one is back on {fmt(rest(resting[0]).free)}.</Empty>}
      {resting.length > 0 && <><Head>Resting</Head><div className="group mx-4">{resting.map(v => { const r = rest(v)
        return <Row key={v.id} onClick={() => setSheet({ kind: 'video', id: v.id })} right={<span className="text-[15px] text-[#3c3c43]/60">{fmt(r.free)}</span>}>
          <span className="block text-[17px]">{v.name}</span><span className="mt-1.5 block h-1 w-32 overflow-hidden rounded-full bg-[#e5e5ea]"><span className="block h-full rounded-full bg-[#007aff]" style={{ width: (r.r / COOL) * 100 + '%' }} /></span></Row> })}</div></>}
      <Head note="From your Google Drive, not built yet">Still to build</Head>
      {S.drive.length ? <div className="group mx-4">{S.drive.map(d => <Row key={d.id} onClick={() => setSheet({ kind: 'drive', id: d.id })}
        right={<span className="text-[15px] font-medium" style={{ color: { progress: '#007aff', broken: '#ff3b30', done: '#34c759', todo: '#8e8e93' }[d.state] }}>{{ progress: 'Building', broken: 'Broken', done: 'Built', todo: 'Waiting' }[d.state]}</span>}>
        <span className="block truncate text-[17px]">{d.name}</span><Muted>{d.note}</Muted></Row>)}</div> : <Empty>All caught up.</Empty>}
    </>,
    ideas: () => { const spare = S.ideas.filter(i => i.status === 'new' && (goal === 'All' || i.stage === goal)), parked = S.ideas.filter(i => i.status === 'parked')
      return <>
        <p className="mx-5 -mt-1 text-[15px] text-[#3c3c43]/60">Ideas not used yet. Tap one to schedule it.</p>
        <div className="mx-4 mt-4 flex justify-center"><GlassTabs aria-label="Goal" size="sm" value={goal} onValueChange={setGoal} options={[{ value: 'All', label: 'All' }, ...(['TOFU', 'MOFU', 'BOFU'] as const).map(v => ({ value: v, label: GOAL[v].name }))]} /></div>
        {goal !== 'All' && <p className="mx-5 mt-2 text-center text-[14px] text-[#3c3c43]/60">{GOAL[goal].why[0].toUpperCase() + GOAL[goal].why.slice(1)}</p>}
        <Head>{spare.length} spare</Head>
        <div className="mx-4 flex flex-col gap-2">{spare.map(i => { const b = bestFor(i)
          return <button key={i.id} onClick={() => setSheet({ kind: 'idea', id: i.id })} className="rounded-[22px] bg-white p-4 text-left active:bg-[#f2f2f7]">
            <Goal s={i.stage} /><div className="mt-1.5 text-[17px] leading-snug font-semibold">{i.hook}</div>
            <div className="mt-1"><Muted>{fit(b.s)}: {b.v.name}</Muted></div></button> })}</div>
        {parked.length > 0 && <><Head>Parked</Head><div className="group mx-4">{parked.map(i => <Row key={i.id} onClick={() => setSheet({ kind: 'idea', id: i.id })}><span className="block truncate text-[17px]">{i.hook}</span></Row>)}</div></>}
      </> },
  }

  const sheetBody = useMemo(() => {
    if (!sheet) return null
    const Sub = ({ children }: { children: ReactNode }) => <div className="mt-5 mb-2 text-[13px] font-semibold uppercase text-[#3c3c43]/60">{children}</div>
    if (sheet.kind === 'post') { const s = S.slots[sheet.id as number], cur = idea(s.idea), d = D(s.at)
      const head = `${fmt(d)}, ${time(d)}`, goalLine = `${GOAL[s.stage].name} post: ${GOAL[s.stage].why}.`
      if (s.status === 'scheduled' || s.status === 'building') return { t: head, d: `${cur?.hook ?? s.idea}. ${s.status === 'building' ? 'Being made right now.' : 'Done and scheduled.'} Nothing to do here.`, body: null }
      if (s.type === 'Carousel') return { t: head, d: goalLine + ' Carousels are made in Canva, not here.', body: null }
      const pool = S.ideas.filter(x => x.stage === s.stage && x.status === 'new')
      return { t: head, d: goalLine, body: <>
        {cur && <><Sub>Planned idea</Sub><div className="rounded-[20px] bg-white p-4"><div className="text-[17px] font-semibold">{cur.hook}</div><Muted>{fit(bestFor(cur).s)}: {bestFor(cur).v.name}</Muted></div></>}
        <Sub>{cur ? 'Or swap for' : 'Pick an idea'}</Sub>
        {pool.length ? <div className="group">{pool.map(x => <Row key={x.id} onClick={() => schedule(s.i, x.id)}><span className="block text-[16px] leading-snug">{x.hook}</span><Muted>{fit(bestFor(x).s)}: {bestFor(x).v.name}</Muted></Row>)}</div> : <Muted>No spare {GOAL[s.stage].name} ideas.</Muted>}
        {cur && <GlassButton size="lg" className="mt-4 w-full text-[#ff3b30]" onClick={() => commit(d => { const o = d.ideas.find(x => x.id === s.idea); if (o) o.status = 'new'; d.slots[s.i].idea = ''; d.slots[s.i].status = 'open' }, 'Idea removed')}>Remove idea</GlassButton>}</> } }
    if (sheet.kind === 'idea') { const x = idea(sheet.id as string)!, open = S.slots.filter(s => s.stage === x.stage && s.status === 'open' && s.type === 'Reel' && D(s.at) > TODAY)
      return { t: x.hook, d: `${GOAL[x.stage].name} idea: ${GOAL[x.stage].why}.`, body: <>
        <Sub>Schedule it</Sub>
        {open.length ? <div className="group">{open.map(s => <Row key={s.i} onClick={() => schedule(s.i, x.id)}><span className="block text-[17px]">{fmt(D(s.at))}, {time(D(s.at))}</span><Muted>{until(D(s.at))}</Muted></Row>)}</div> : <Muted>No empty {GOAL[x.stage].name} posts. Swap it into a planned one from Up next.</Muted>}
        <Sub>Best templates</Sub>
        <div className="group">{ranked(x, S.videos).slice(0, 3).map(m => <div key={m.v.id} className="cell"><span className="flex-1 text-[16px]">{m.v.name}</span><Muted>{fit(m.s)} · {m.rs.left ? 'back ' + fmt(m.rs.free) : 'ready'}</Muted></div>)}</div>
        <div className="mt-4 flex gap-2">
          <GlassButton size="lg" className="flex-1" onClick={() => commit(d => { const o = d.ideas.find(y => y.id === x.id)!; o.status = o.status === 'parked' ? 'new' : 'parked' }, x.status === 'parked' ? 'Back with the spares' : 'Parked for later')}>{x.status === 'parked' ? 'Unpark' : 'Park for later'}</GlassButton>
          <GlassButton size="lg" className="flex-1 text-[#ff3b30]" onClick={() => commit(d => { d.ideas.find(y => y.id === x.id)!.status = 'dropped' }, 'Idea deleted')}>Delete</GlassButton>
        </div></> } }
    if (sheet.kind === 'video') { const v = S.videos.find(x => x.id === sheet.id)!, r = rest(v)
      return { t: v.name, d: r.left ? `Resting: it was used by ${v.run} on ${fmt(D(v.used))}. Free again ${fmt(r.free)}.` : `Free now. The next reel can use it.`, body: r.left
        ? <><p className="mb-3 text-[14px] text-[#3c3c43]/60">Using it early makes two reels in a row look alike.</p><GlassSlideToConfirm onConfirm={() => new Promise(res => setTimeout(res, 700)).then(() => commit(d => { d.videos.find(x => x.id === v.id)!.used = '2026-10-01' }, v.name + ' is free now'))} pendingLabel="Saving…" successLabel="Free">Slide to use it now</GlassSlideToConfirm></>
        : null } }
    const d = S.drive.find(x => x.id === sheet.id)!, a = { progress: ['Mark as built', 'built'], broken: ["I've re-uploaded it", 'todo'], done: ['Add to templates', 'pub'], todo: ['Build this one next', 'next'] }[d.state]
    return { t: d.name, d: d.note + '.', body: <GlassButton material="tinted" size="lg" className="w-full bg-[#007aff] text-white" onClick={() => commit(x => { const s = x.drive.find(y => y.id === d.id)!
      if (a[1] === 'built') { s.state = 'done'; s.note = 'Built, ready to add to templates' } if (a[1] === 'todo') { s.state = 'todo'; s.note = 'Re-uploaded, waiting to be built' }
      if (a[1] === 'next') s.note = 'Up first for /rescene'
      if (a[1] === 'pub') { x.drive = x.drive.filter(y => y.id !== d.id); x.videos.push({ id: d.id, name: d.name, used: '2026-10-01', run: 'new' }) } }, a[1] === 'pub' ? 'Added to templates' : 'Updated')}>{a[0]}</GlassButton> }
  }, [sheet, S])

  return <>
    <main className="scroll fixed inset-0 overflow-y-auto pt-[calc(env(safe-area-inset-top)+12px)] pb-36">
      <div className="mx-auto max-w-[440px]">
        <div className="mx-5 mb-1 flex items-end justify-between">
          <h1 className="text-[34px] font-bold tracking-tight">{TABS.find(t => t.value === tab)!.title}</h1>
          <button className="mb-2 text-[15px] text-[#007aff]" onClick={() => { localStorage.removeItem('lbplan3'); setS(structuredClone(SEED)); toaster('Demo reset') }}>Reset demo</button>
        </div>
        {screens[tab]()}
      </div>
    </main>
    <nav className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+14px)] flex justify-center">
      <GlassTabs aria-label="Sections" size="lg" value={tab} onValueChange={setTab} options={TABS.map(t => ({ value: t.value, 'aria-label': t.label, label: <span className="flex w-16 flex-col items-center gap-0.5 text-[10px] leading-none font-semibold">{t.icon}{t.label}</span> }))} />
    </nav>
    <GlassDialog open={!!sheet} onOpenChange={o => { if (!o) setSheet(null) }}>
      <GlassDialogContent className="w-[min(400px,calc(100vw-24px))]">
        {sheetBody && <><GlassDialogTitle>{sheetBody.t}</GlassDialogTitle><GlassDialogDescription>{sheetBody.d}</GlassDialogDescription>
          {sheetBody.body && <div className="mt-2 max-h-[58dvh] overflow-y-auto">{sheetBody.body}</div>}</>}
      </GlassDialogContent>
    </GlassDialog>
    <GlassToaster toaster={toaster} side="top" align="center" />
  </>
}
createRoot(document.getElementById('root')!).render(<App />)
