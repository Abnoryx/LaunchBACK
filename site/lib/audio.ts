// Audio tab (Phase 3): the user's own VO take, music and SFX choices per /gen run. Pure helpers; the route does the I/O.
// /gen reads gen/runs/<run>/audio.json at step D (which take) and step E (music, SFX): .claude/skills/gen/reference/build_audio.md
export const RUNS = 'workflows/video/gen/runs/', SFX = 'workflows/video/library/sfx/'
export const MUSIC = ['off', 'subtle', 'upbeat', 'dark'] as const
export type Audio = { take?: string; music?: typeof MUSIC[number]; music_note?: string; sfx?: 'auto' | 'off'; sfx_note?: string; sfx_like?: string[] }

/** Latest script: script_vN.txt with the highest N, else script.txt. */
export function latestScript(files: string[]): string | null {
  const v = (f: string) => f === 'script.txt' ? 1 : +(/^script_v(\d+)\.txt$/.exec(f)?.[1] ?? 0)
  return files.filter(f => v(f) > 0).sort((a, b) => v(b) - v(a))[0] ?? null
}
export const takes = (files: string[]) => files.filter(f => /^take[^/]*\.(mp3|m4a|wav)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
/** Next free name: take.mp3, take2.mp3, take3.mp3 … (same pattern the runs already use). */
export function nextTake(files: string[], ext: string): string {
  const n = takes(files).map(f => f.startsWith('take.') ? 1 : +(/^take(\d+)/.exec(f)?.[1] ?? 1))
  const k = n.length ? Math.max(...n) + 1 : 1; return `take${k === 1 ? '' : k}.${ext}`
}
/** Merge a change into audio.json, keeping only known fields with valid values. */
export function setAudio(cur: Audio, ch: Record<string, unknown>, files: string[], sfxFiles: string[]): Audio {
  const out: Audio = { ...cur }
  if ('take' in ch) { if (!takes(files).includes(String(ch.take))) throw new Error('No such take'); out.take = String(ch.take) }
  if ('music' in ch) { if (!MUSIC.includes(ch.music as never)) throw new Error('Unknown music choice'); out.music = ch.music as Audio['music'] }
  if ('sfx' in ch) { if (ch.sfx !== 'auto' && ch.sfx !== 'off') throw new Error('Unknown SFX choice'); out.sfx = ch.sfx }
  for (const k of ['music_note', 'sfx_note'] as const) if (k in ch) out[k] = String(ch[k] ?? '').slice(0, 500)
  if ('like' in ch) { const f = String(ch.like); if (!sfxFiles.includes(f)) throw new Error('No such sound')
    const s = new Set(out.sfx_like ?? []); s.has(f) ? s.delete(f) : s.add(f); out.sfx_like = [...s].sort() }
  return out
}
