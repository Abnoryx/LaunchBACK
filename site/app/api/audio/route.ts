// Audio tab API (Phase 3). GET: runs with a script (takes, audio.json) + the SFX pack list; ?run= its script; ?f= play a take or an SFX file.
// POST: upload a take (committed into the run, like take.mp3 before) / change audio.json. One action = one commit.
import { NextRequest, NextResponse } from 'next/server'
import { text, raw, commit, listDir } from '@/lib/gh'
import { RUNS, SFX, latestScript, takes, nextTake, setAudio, type Audio } from '@/lib/audio'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s })
const MAX = 3.2e6   // Vercel's request limit is 4.5 MB and base64 adds a third
const byRun = (files: string[]) => { const m: Record<string, string[]> = {}
  for (const f of files) { const [run, ...rest] = f.slice(RUNS.length).split('/'); if (rest.length === 1) (m[run] ??= []).push(rest[0]) } return m }
const sfxList = async () => (await listDir(SFX)).filter(f => /\.(mp3|wav)$/i.test(f)).map(f => f.slice(SFX.length))
const audioOf = async (run: string, files: string[]): Promise<Audio> => files.includes('audio.json') ? JSON.parse(await text(`${RUNS}${run}/audio.json`)) : {}

export async function GET(r: NextRequest) {
  const q = r.nextUrl.searchParams
  try {
    const f = q.get('f')
    if (f) {   // play: only takes in a run folder, or the SFX pack
      const ok = (/^workflows\/video\/gen\/runs\/[^/]+\/take[^/]*\.(mp3|m4a|wav)$/i.test(f) || (f.startsWith(SFX) && /\.(mp3|wav)$/i.test(f))) && !f.includes('..')
      if (!ok) return err('Not playable', 404)
      const res = await raw(f), ext = f.split('.').pop()!.toLowerCase()
      return new Response(res.body, { headers: { 'content-type': ext === 'wav' ? 'audio/wav' : ext === 'm4a' ? 'audio/mp4' : 'audio/mpeg', 'cache-control': 'private, max-age=3600' } })
    }
    const files = byRun(await listDir(RUNS)), run = q.get('run')
    if (run) { const fs = files[run]; if (!fs) return err('No such run', 404); const s = latestScript(fs)
      return NextResponse.json({ script: s ? await text(`${RUNS}${run}/${s}`) : '', file: s }) }
    const names = Object.keys(files).filter(n => latestScript(files[n]))
    const [list, sfx] = await Promise.all([Promise.all(names.map(async n => {
      const idea = files[n].includes('brief.json') ? String(JSON.parse(await text(`${RUNS}${n}/brief.json`)).idea ?? '') : ''
      return { run: n, idea: idea.slice(0, 140), script: latestScript(files[n]), takes: takes(files[n]), audio: await audioOf(n, files[n]), posted: files[n].includes('posted.md') } })), sfxList()])
    return NextResponse.json({ runs: list.sort((a, b) => +a.posted - +b.posted || a.run.localeCompare(b.run)), sfx })
  } catch (e) { return err(String(e), 502) }
}

export async function POST(r: NextRequest) {
  const b = await r.json().catch(() => null); if (!b?.run || !/^[\w-]+$/.test(b.run)) return err('Bad request')
  try {
    const files = byRun(await listDir(RUNS))[b.run]; if (!files || !latestScript(files)) return err('No such run (it needs a script)', 404)
    const cur = await audioOf(b.run, files), dir = `${RUNS}${b.run}/`
    if (b.action === 'take') {
      const ext = String(b.name ?? '').split('.').pop()!.toLowerCase(); if (!['mp3', 'm4a', 'wav'].includes(ext)) return err('Use an mp3, m4a or wav file')
      const data = String(b.data ?? ''); if (!data || data.length * .75 > MAX) return err('Too big: export the take as mp3 (under 3 MB)')
      const name = nextTake(files, ext), audio = { ...cur, take: name }   // the newest take is the one to use, until the user picks another
      await commit([{ path: dir + name, content: data, base64: true }, { path: dir + 'audio.json', content: JSON.stringify(audio, null, 1) + '\n' }], `audio: ${b.run} ${name} uploaded from the Planner`)
      return NextResponse.json({ ok: true, take: name })
    }
    if (b.action === 'set') {
      const audio = setAudio(cur, b.change ?? {}, files, await sfxList())
      await commit([{ path: dir + 'audio.json', content: JSON.stringify(audio, null, 1) + '\n' }], `audio: ${b.run} settings from the Planner`)
      return NextResponse.json({ ok: true, audio })
    }
    return err('Unknown action')
  } catch (e) { return err(e instanceof Error ? e.message : String(e), 502) }
}
