// Timezone-aware day bounds without a date library.

/** The workspace timezone when none is saved (the owner works from India). */
export const DEFAULT_TZ = "Asia/Kolkata";
export function tzOffsetMinutes(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date);
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return Math.round((asUtc - date.getTime()) / 60000);
}

/** Start (inclusive) and end (exclusive) of the calendar day containing `date` in `tz`. */
export function zonedDayBounds(date: Date, tz: string, addDays = 0): { start: Date; end: Date } {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const [y, m, d] = ymd.split("-").map(Number);
  const startGuess = new Date(Date.UTC(y, m - 1, d + addDays));
  const start = new Date(startGuess.getTime() - tzOffsetMinutes(startGuess, tz) * 60000);
  const endGuess = new Date(Date.UTC(y, m - 1, d + addDays + 1));
  const end = new Date(endGuess.getTime() - tzOffsetMinutes(endGuess, tz) * 60000);
  return { start, end };
}

/** Local "YYYY-MM-DDTHH:mm" (for datetime-local inputs) -> ISO instant, interpreting it in tz. */
export function localInputToIso(local: string, tz: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m || !isRealDate(local.slice(0, 10)) || +m[4] > 23 || +m[5] > 59) return null;
  const guess = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
  return new Date(guess.getTime() - tzOffsetMinutes(guess, tz) * 60000).toISOString();
}

export function isoToLocalInput(iso: string, tz: string): string {
  const d = new Date(new Date(iso).getTime() + tzOffsetMinutes(new Date(iso), tz) * 60000);
  return d.toISOString().slice(0, 16);
}

export function addDaysIso(iso: string | Date, days: number): string {
  return new Date(new Date(iso).getTime() + days * 86400000).toISOString();
}

/** True for a real calendar day "YYYY-MM-DD" (so not 2026-02-31 or 2026-13-01). */
export function isRealDate(ymd: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
