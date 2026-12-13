// Posting helpers for the Planner's Post tab. Rules: .claude/skills/postzen/SKILL.md (slots Mon 2 pm, Wed/Thu 12:30 pm ET only).
const OFF = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' })
const pad = (n: number) => String(n).padStart(2, '0')
/** ET wall time on a date -> ISO with that date's offset (-05:00 EST, -04:00 EDT). */
export function etIso(date: string, hhmm: string): string {
  const guess = new Date(`${date}T${hhmm}:00Z`), name = OFF.formatToParts(new Date(guess.getTime() + 5 * 3600e3)).find(p => p.type === 'timeZoneName')!.value
  const h = Number(name.replace('GMT', '') || 0)
  return `${date}T${hhmm}:00${h < 0 ? '-' : '+'}${pad(Math.abs(h))}:00`
}
const SLOTS: Record<number, string> = { 1: '14:00', 3: '12:30', 4: '12:30' }   // Mon, Wed, Thu
/** The next n free posting slots after fromIso, skipping any instant in taken. */
export function nextSlots(fromIso: string, taken: string[], n: number): string[] {
  const from = Date.parse(fromIso), busy = new Set(taken.map(t => Date.parse(t))), out: string[] = []
  const start = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(from) + 'T12:00:00Z')
  for (let d = 0; out.length < n && d < 400; d++) {
    const day = new Date(start.getTime() + d * 864e5), t = SLOTS[day.getUTCDay()]
    if (!t) continue
    const iso = etIso(day.toISOString().slice(0, 10), t), at = Date.parse(iso)
    if (at > from && !busy.has(at)) out.push(iso)
  }
  return out
}
export type Caption = { caption: string; firstComment: string; tags: number; error?: string }
/** caption.md -> the caption and first comment; error says why it can't be sent. */
export function parseCaption(md: string): Caption {
  const sec = (h: string) => md.match(new RegExp(`^## ${h}\\s*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm'))?.[1].trim() ?? ''
  const caption = sec('Caption'), firstComment = sec('First comment'), tags = (caption.match(/(^|\s)#\w+/g) ?? []).length
  const error = !caption ? 'No ## Caption section in caption.md' : !firstComment ? 'No ## First comment section in caption.md'
    : tags > 5 ? `${tags} hashtags (5 at most)` : caption.length > 2200 ? `Caption is ${caption.length} chars (2,200 at most)` : undefined
  return { caption, firstComment, tags, ...(error ? { error } : {}) }
}
const LBL = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
/** 'Wed 16 Dec, 12:30 pm ET' */
export function label(iso: string): string {
  const p = Object.fromEntries(LBL.formatToParts(new Date(iso)).map(x => [x.type, x.value]))
  return `${p.weekday} ${p.day} ${p.month}, ${p.hour}:${p.minute} ${p.dayPeriod.toLowerCase()} ET`
}
/** PostZen POST /posts body. No title (internal to PostZen); a reel needs postType. */
export function postBody(url: string, at: string, cap: Caption, accountId: string, mode: 'schedule' | 'draft') {
  return {
    content: cap.caption, mediaItems: [{ url }], ...(mode === 'draft' ? { isDraft: true } : { scheduledFor: at }),
    platforms: [{ platform: 'instagram', accountId, settings: { postType: 'reel', shareToFeed: true, firstComment: cap.firstComment } }],
  }
}
