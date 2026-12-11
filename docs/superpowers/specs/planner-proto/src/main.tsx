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
const STAGE: Record<Stage, string> = { TOFU: '#30b0c7', MOFU: '#ff9500', BOFU: '#5856d6' }
const STATUS: Record<string, string> = { scheduled: '#34c759', building: '#ff9500', planned: '#8e8e93', open: '#ff3b30', new: '#8e8e93', picked: '#007aff', used: '#34c759', parked: '#8e8e93' }
const toaster = createToaster()

/* ---------- small pieces ---------- */
const Chip = ({ c, children }: { c: string; children: ReactNode }) => <span className="rounded-full px-2 py-0.5 text-[12px] font-semibold" style={{ color: c, background: c + '1f' }}>{children}</span>
const Chev = () => <svg width="8" height="14" viewBox="0 0 8 14" className="shrink-0 text-[#c4c4c7]"><path d="M1 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
const Ring = ({ r }: { r: number }) => { const C = 2 * Math.PI * 17, p = r / COOL, done = p >= 1
  return <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0"><circle cx="20" cy="20" r="17" fill="none" stroke="#e5e5ea" strokeWidth="4" />
    <circle cx="20" cy="20" r="17" fill="none" stroke={done ? '#34c759' : '#007aff'} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${C * p} ${C}`} transform="rotate(-90 20 20)" />
    <text x="20" y="20" textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="700" fill={done ? '#34c759' : '#000'}>{done ? '✓' : COOL - r + 'd'}</text></svg> }
const Match = ({ name, s, sub }: { name: string; s: number; sub?: string }) => <div className="mt-2 flex items-center gap-2 text-[13px] text-[#3c3c43]/70">
  <span className="min-w-0 truncate font-medium text-black">{name}</span><span className="h-1 flex-1 overflow-hidden rounded-full bg-[#e5e5ea]"><span className="block h-full rounded-full bg-[#007aff]" style={{ width: s + '%' }} /></span>{s}%{sub ? ' · ' + sub : ''}</div>
const Cell = ({ onClick, left, title, sub, right }: { onClick?: () => void; left?: ReactNode; title: ReactNode; sub?: ReactNode; right?: ReactNode }) =>
  <button className="cell" onClick={onClick}>{left}<span className="min-w-0 flex-1"><span className="block truncate text-[17px]">{title}</span>{sub && <span className="block truncate text-[14px] text-[#3c3c43]/60">{sub}</span>}</span>{right}<Chev /></button>
const Head = ({ children }: { children: ReactNode }) => <h2 className="mx-4 mt-7 mb-2 text-[13px] font-medium uppercase text-[#3c3c43]/60">{children}</h2>
const Dot = ({ c }: { c: string }) => <span className="size-2.5 shrink-0 rounded-full" style={{ background: c }} />

const icon = (d: string) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
const TABS = [
  { value: 'today', label: 'Today', icon: icon('M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z') },
  { value: 'videos', label: 'Videos', icon: icon('M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM10 9.5v5l4-2.5z') },
  { value: 'ideas', label: 'Ideas', icon: icon('M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z') },
  { value: 'plan', label: 'Plan', icon: icon('M4 6h16v14H4zM4 10h16M8 3v4M16 3v4') },
] as const
type Tab = (typeof TABS)[number]['value']

/* ---------- app ---------- */
function App() {
  const [S, setS] = useState<Data>(() => JSON.parse(localStorage.getItem('lbplan2') || 'null') || structuredClone(SEED))
  const [tab, setTab] = useState<Tab>('today')
  const [vseg, setVseg] = useState<'gen' | 'drive'>('gen')
  const [filter, setFilter] = useState<'All' | Stage>('All')
  const [sheet, setSheet] = useState<null | { kind: 'slot' | 'idea' | 'video' | 'drive'; id: string | number }>(null)
  useEffect(() => { document.querySelector('main')?.scrollTo(0, 0) }, [tab])
  const commit = (fn: (d: Data) => void, msg: string) => { const d = structuredClone(S); fn(d); localStorage.setItem('lbplan2', JSON.stringify(d)); setS(d); setSheet(null); toaster(msg, { description: 'Demo · commits to the repo when live' }) }
  const idea = (id: string) => S.ideas.find(x => x.id === id)
  const ready = S.videos.filter(v => !rest(v).left)
  const assign = (slot: number, id: string) => commit(d => { const s = d.slots[slot], old = d.ideas.find(x => x.id === s.idea); if (old?.status === 'picked') old.status = 'new'
    d.slots.forEach(x => { if (x.idea === id) { x.idea = ''; x.status = 'open' } }); s.idea = id; s.status = 'planned'; d.ideas.find(x => x.id === id)!.status = 'picked' }, `${id} → ${fmt(D(S.slots[slot].at))}`)

  const screens: Record<Tab, () => ReactNode> = {
    today: () => { const next = S.slots.find(s => D(s.at) > TODAY && s.type === 'Reel' && s.status === 'planned'), ni = next && idea(next.idea), best = ni && ranked(ni, S.videos)[0]
      const firstBack = [...S.videos].sort((a, b) => +rest(a).free - +rest(b).free)[0]
      return <>
        <p className="mx-4 text-[15px] text-[#3c3c43]/60">{fmt(TODAY)}</p>
        {next && <div className="mx-4 mt-3 rounded-[26px] bg-white p-5">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#3c3c43]/60">NEXT SLOT · {fmt(D(next.at))}, {time(D(next.at))} <Chip c={STAGE[next.stage]}>{next.stage}</Chip></div>
          <div className="mt-2 text-[22px] leading-tight font-bold tracking-tight">{ni?.hook}</div>
          {best && <Match name={best.v.name} s={best.s} sub={best.rs.left ? 'back ' + fmt(best.rs.free) : 'ready'} />}
          <GlassButton material="tinted" size="lg" className="mt-4 w-full bg-[#007aff] text-white" onClick={() => setSheet({ kind: 'slot', id: next.i })}>Change or confirm</GlassButton>
        </div>}
        <Head>Needs you</Head>
        <div className="group mx-4">
          {!ready.length && <Cell left={<Dot c="#ff9500" />} title="No videos ready for /gen" sub={`First back: ${firstBack.name}, ${fmt(rest(firstBack).free)}`} onClick={() => { setVseg('gen'); setTab('videos') }} />}
          {S.drive.filter(d => d.state === 'broken' || d.state === 'progress').map(d => <Cell key={d.id} left={<Dot c={d.state === 'broken' ? '#ff3b30' : '#007aff'} />} title={d.name} sub={d.note} onClick={() => { setVseg('drive'); setTab('videos') }} />)}
          {S.slots.filter(s => s.status === 'open' && D(s.at) > TODAY).slice(0, 1).map(s => <Cell key={s.i} left={<Dot c={STAGE[s.stage]} />} title={`Open slot · ${fmt(D(s.at))}`} sub={`${s.stage} ${s.type} · no idea yet`} onClick={() => setSheet({ kind: 'slot', id: s.i })} />)}
        </div>
        <Head>Totals</Head>
        <div className="mx-4 grid grid-cols-3 gap-2">{[[5, 'reels posted'], [S.videos.length, 'videos'], [S.ideas.filter(i => i.status === 'new').length, 'ideas spare']].map(([n, l]) =>
          <div key={l} className="rounded-[22px] bg-white p-3 text-center"><div className="text-[28px] font-bold tracking-tight">{n}</div><div className="text-[13px] text-[#3c3c43]/60">{l}</div></div>)}</div>
      </> },
    videos: () => <>
      <div className="mx-4 mb-4 flex justify-center"><GlassTabs aria-label="Videos" size="md" value={vseg} onValueChange={setVseg} options={[{ value: 'gen', label: 'For /gen' }, { value: 'drive', label: 'To rescene' }]} /></div>
      {vseg === 'gen' ? <>
        <p className="mx-4 mb-3 text-[15px] text-[#3c3c43]/60">Whole videos. Each rests {COOL} days after use.</p>
        <div className="group mx-4">{[...S.videos].sort((a, b) => rest(a).left - rest(b).left).map(v => { const r = rest(v)
          return <Cell key={v.id} left={<Ring r={r.r} />} title={v.name} sub={`${r.left ? 'Back ' + fmt(r.free) : 'Ready now'} · last: ${v.run}`} onClick={() => setSheet({ kind: 'video', id: v.id })} /> })}</div>
      </> : <>
        <p className="mx-4 mb-3 text-[15px] text-[#3c3c43]/60">Template sets in your Drive.</p>
        <div className="group mx-4">{S.drive.map(d => <Cell key={d.id} title={d.name} sub={d.note} onClick={() => setSheet({ kind: 'drive', id: d.id })}
          right={<Chip c={{ progress: '#007aff', broken: '#ff3b30', done: '#34c759', todo: '#8e8e93' }[d.state]}>{{ progress: 'In progress', broken: 'Broken', done: 'Built', todo: 'Not started' }[d.state]}</Chip>} />)}</div>
      </>}
    </>,
    ideas: () => { const list = S.ideas.filter(i => i.status !== 'dropped' && (filter === 'All' || i.stage === filter))
      return <>
        <div className="mx-4 mb-4 flex justify-center"><GlassTabs aria-label="Stage" size="sm" value={filter} onValueChange={setFilter} options={(['All', 'TOFU', 'MOFU', 'BOFU'] as const).map(v => ({ value: v, label: v }))} /></div>
        <div className="mx-4 flex flex-col gap-2">{list.map(i => { const b = ranked(i, S.videos)[0]
          return <button key={i.id} onClick={() => setSheet({ kind: 'idea', id: i.id })} className="rounded-[22px] bg-white p-4 text-left active:bg-[#e5e5ea]">
            <div className="flex gap-1.5"><Chip c={STAGE[i.stage]}>{i.stage}</Chip><Chip c="#8e8e93">{i.id}</Chip>{i.status !== 'new' && <Chip c={STATUS[i.status]}>{i.status}</Chip>}</div>
            <div className="mt-2 text-[17px] leading-snug font-semibold">{i.hook}</div>
            <Match name={b.v.name} s={b.s} sub={b.rs.left ? fmt(b.rs.free) : 'ready'} /></button> })}</div>
      </> },
    plan: () => { const weeks: Record<string, Slot[]> = {}
      S.slots.forEach(s => { const d = D(s.at), m = new Date(d); m.setDate(d.getDate() - ((d.getDay() + 6) % 7)); (weeks['Week of ' + fmt(m)] ||= []).push(s) })
      return <><p className="mx-4 text-[15px] text-[#3c3c43]/60">Mon 2:00 PM · Wed & Thu 12:30 PM ET</p>
        {Object.entries(weeks).map(([w, ss]) => <div key={w}><Head>{w}</Head><div className="group mx-4">{ss.map(s => { const i = idea(s.idea)
          return <Cell key={s.i} left={<Dot c={STAGE[s.stage]} />} title={i ? i.hook : s.idea || 'Open'} sub={`${fmt(D(s.at))}, ${time(D(s.at))} · ${s.stage} ${s.type}`} right={<Chip c={STATUS[s.status]}>{s.status}</Chip>} onClick={() => setSheet({ kind: 'slot', id: s.i })} /> })}</div></div>)}</> },
  }

  const sheetBody = useMemo(() => {
    if (!sheet) return null
    if (sheet.kind === 'slot') { const s = S.slots[sheet.id as number], cur = idea(s.idea)
      if (s.status === 'scheduled' || s.status === 'building') return { t: `${fmt(D(s.at))} · ${s.status}`, d: `${cur?.hook ?? s.idea}. Locked: it's already ${s.status === 'building' ? 'being built' : 'in PostZen'}.`, body: null }
      const pool = S.ideas.filter(x => x.stage === s.stage && (x.status === 'new' || x.id === s.idea))
      return { t: `${fmt(D(s.at))}, ${time(D(s.at))}`, d: `${s.stage} ${s.type}${cur ? ' · now: ' + cur.hook : ' · open'}`, body: <>
        <div className="group -mx-1">{pool.map(x => <Cell key={x.id} title={x.hook} sub={`${x.id} · best: ${ranked(x, S.videos)[0].v.name} ${ranked(x, S.videos)[0].s}%`} right={x.id === s.idea ? <span className="text-[#007aff]">✓</span> : null} onClick={() => assign(s.i, x.id)} />)}</div>
        {cur && <GlassButton size="lg" className="mt-3 w-full text-[#ff3b30]" onClick={() => commit(d => { const o = d.ideas.find(x => x.id === s.idea); if (o) o.status = 'new'; d.slots[s.i].idea = ''; d.slots[s.i].status = 'open' }, 'Slot cleared')}>Clear slot</GlassButton>}</> } }
    if (sheet.kind === 'idea') { const x = idea(sheet.id as string)!, open = S.slots.filter(s => s.stage === x.stage && s.status === 'open' && D(s.at) > TODAY)
      return { t: x.hook, d: `${x.id} · ${x.stage} · ${x.status}`, body: <>
        <div className="text-[13px] font-medium uppercase text-[#3c3c43]/60">Best videos</div>
        {ranked(x, S.videos).slice(0, 3).map(m => <Match key={m.v.id} name={m.v.name} s={m.s} sub={m.rs.left ? fmt(m.rs.free) : 'ready'} />)}
        <div className="mt-5 mb-2 text-[13px] font-medium uppercase text-[#3c3c43]/60">Put in a slot</div>
        {open.length ? <div className="group -mx-1">{open.map(s => <Cell key={s.i} title={`${fmt(D(s.at))}, ${time(D(s.at))}`} sub={s.type} onClick={() => assign(s.i, x.id)} />)}</div> : <p className="text-[15px] text-[#3c3c43]/60">No open {x.stage} slots.</p>}
        <div className="mt-4 flex gap-2">
          <GlassButton size="lg" className="flex-1" onClick={() => commit(d => { const o = d.ideas.find(y => y.id === x.id)!; o.status = o.status === 'parked' ? 'new' : 'parked' }, x.status === 'parked' ? 'Back in reserve' : 'Parked')}>{x.status === 'parked' ? 'Unpark' : 'Park'}</GlassButton>
          <GlassButton size="lg" className="flex-1 text-[#ff3b30]" onClick={() => commit(d => { d.ideas.find(y => y.id === x.id)!.status = 'dropped'; d.slots.forEach(s => { if (s.idea === x.id) { s.idea = ''; s.status = 'open' } }) }, 'Dropped ' + x.id)}>Drop</GlassButton>
        </div></> } }
    if (sheet.kind === 'video') { const v = S.videos.find(x => x.id === sheet.id)!, r = rest(v)
      return { t: v.name, d: `Last used by ${v.run} on ${fmt(D(v.used))}. ${r.left ? `Back on ${fmt(r.free)} (${r.left} days).` : 'Ready for /gen.'}`, body: r.left
        ? <GlassSlideToConfirm onConfirm={() => new Promise(res => setTimeout(res, 700)).then(() => commit(d => { d.videos.find(x => x.id === v.id)!.used = '2026-10-01' }, v.name + ' is ready now'))} pendingLabel="Saving…" successLabel="Ready">Slide to reuse now</GlassSlideToConfirm>
        : <GlassButton material="tinted" size="lg" className="w-full bg-[#007aff] text-white" onClick={() => { setSheet(null); toaster('Next /gen uses ' + v.name) }}>Use for next /gen</GlassButton> } }
    const d = S.drive.find(x => x.id === sheet.id)!, a = { progress: ['Mark built', 'built'], broken: ["I've re-uploaded it", 'todo'], done: ['Publish to library', 'pub'], todo: ['Rescene this next', 'next'] }[d.state]
    return { t: d.name, d: d.note, body: <GlassButton material="tinted" size="lg" className="w-full bg-[#007aff] text-white" onClick={() => commit(x => { const s = x.drive.find(y => y.id === d.id)!
      if (a[1] === 'built') { s.state = 'done'; s.note = 'Built · Drive folder turns red' } if (a[1] === 'todo') { s.state = 'todo'; s.note = 'Re-uploaded · next /rescene picks it up' }
      if (a[1] === 'next') s.note = 'Queued first for /rescene'
      if (a[1] === 'pub') { x.drive = x.drive.filter(y => y.id !== d.id); x.videos.push({ id: d.id, name: d.name, used: '2026-10-01', run: 'new' }) } }, a[1] === 'pub' ? 'Added to videos' : 'Updated')}>{a[0]}</GlassButton> }
  }, [sheet, S])

  return <>
    <main className="scroll fixed inset-0 overflow-y-auto pt-[calc(env(safe-area-inset-top)+12px)] pb-36">
      <div className="mx-auto max-w-[440px]">
        <div className="mx-4 mb-1 flex items-end justify-between">
          <h1 className="text-[34px] font-bold tracking-tight">{TABS.find(t => t.value === tab)!.label}</h1>
          <button className="mb-2 text-[15px] text-[#007aff]" onClick={() => { localStorage.removeItem('lbplan2'); setS(structuredClone(SEED)); toaster('Demo reset') }}>Reset</button>
        </div>
        {screens[tab]()}
      </div>
    </main>
    <nav className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+14px)] flex justify-center">
      <GlassTabs aria-label="Sections" size="lg" value={tab} onValueChange={setTab} options={TABS.map(t => ({ value: t.value, 'aria-label': t.label, label: <span className="flex w-14 flex-col items-center gap-0.5 text-[10px] leading-none font-semibold">{t.icon}{t.label}</span> }))} />
    </nav>
    <GlassDialog open={!!sheet} onOpenChange={o => { if (!o) setSheet(null) }}>
      <GlassDialogContent className="w-[min(400px,calc(100vw-24px))]">
        {sheetBody && <><GlassDialogTitle>{sheetBody.t}</GlassDialogTitle><GlassDialogDescription>{sheetBody.d}</GlassDialogDescription>
          <div className="mt-4 max-h-[55dvh] overflow-y-auto">{sheetBody.body}</div></>}
      </GlassDialogContent>
    </GlassDialog>
    <GlassToaster toaster={toaster} side="top" align="center" />
  </>
}
createRoot(document.getElementById('root')!).render(<App />)
