// Pure helpers for the dashboard: ranges, previous-period bounds and chart buckets, all in the workspace timezone.
import { zonedDayBounds } from "./dates";

export const RANGES = ["7", "30", "90", "all"] as const;
export type Range = (typeof RANGES)[number];
export const parseRange = (r?: string): Range => (RANGES as readonly string[]).includes(r ?? "") ? (r as Range) : "30";
export const rangeLabel = (r: Range) => (r === "all" ? "All time" : `Last ${r} days`);

/** Current period = the last N local days including today; previous = the N days before it. "all" has no previous. */
export function periodBounds(range: Range, now: Date, tz: string): { start: Date | null; prevStart: Date | null } {
  if (range === "all") return { start: null, prevStart: null };
  const n = Number(range);
  return { start: zonedDayBounds(now, tz, -(n - 1)).start, prevStart: zonedDayBounds(now, tz, -(2 * n - 1)).start };
}

/** Change vs previous period as a fraction; null when there is nothing to compare against. */
export const delta = (cur: number, prev: number | null): number | null => (prev === null || prev === 0 ? null : (cur - prev) / prev);

const dayFmt = new Map<string, Intl.DateTimeFormat>();
/** Local calendar day "YYYY-MM-DD" of an instant in tz. */
export function localDay(iso: string | Date, tz: string): string {
  let f = dayFmt.get(tz);
  if (!f) { f = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }); dayFmt.set(tz, f); }
  return f.format(new Date(iso));
}

export type Unit = "day" | "week" | "month";
const ms = (day: string) => Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
/** Bucket key: the day itself, the Monday of its week, or "YYYY-MM-01". */
export function bucketKey(day: string, unit: Unit): string {
  if (unit === "day") return day;
  if (unit === "month") return day.slice(0, 8) + "01";
  const t = ms(day), dow = new Date(t).getUTCDay();
  return iso(t - ((dow + 6) % 7) * 864e5);
}

export function unitFor(range: Range, spanDays: number): Unit {
  if (range === "7") return "day";
  if (range !== "all") return "week";
  return spanDays > 180 ? "month" : "week";
}

/** Ordered bucket keys covering firstDay..lastDay. */
export function bucketKeys(firstDay: string, lastDay: string, unit: Unit): string[] {
  const out: string[] = [];
  let k = bucketKey(firstDay, unit);
  const end = bucketKey(lastDay, unit);
  while (k <= end && out.length < 400) {
    out.push(k);
    if (unit === "day") k = iso(ms(k) + 864e5);
    else if (unit === "week") k = iso(ms(k) + 7 * 864e5);
    else { const d = new Date(ms(k)); d.setUTCMonth(d.getUTCMonth() + 1); k = iso(d.getTime()); }
  }
  return out;
}

export function bucketLabel(key: string, unit: Unit): string {
  const d = new Date(ms(key));
  return unit === "month"
    ? d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" })
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export const spanDays = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 864e5);

/** Close rate: of the creators you DM'd in the period, the share that closed in it. null when nobody was DM'd. Never above 1. */
export function closeRate(rows: { type: string; creator_id: string | null }[]): number | null {
  const dm = new Set(rows.filter((r) => r.type === "dm.sent" && r.creator_id).map((r) => r.creator_id));
  if (!dm.size) return null;
  const won = new Set(rows.filter((r) => r.type === "lead.closed" && r.creator_id && dm.has(r.creator_id)).map((r) => r.creator_id));
  return won.size / dm.size;
}
