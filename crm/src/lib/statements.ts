// Monthly statements: month bounds in the workspace timezone and the frozen numbers. Integer cents.
import { zonedDayBounds } from "./dates";

const COUNTED = new Set(["paid", "partially_refunded"]);

/** "YYYY-MM-01" for the month before the one `now` is in (workspace timezone). */
export function lastMonth(now: Date, tz: string): string {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit" }).format(now).split("-").map(Number);
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
}

const nextMonth = (period: string) => new Date(Date.UTC(+period.slice(0, 4), +period.slice(5, 7), 1)).toISOString().slice(0, 10);
const dayStart = (ymd: string, tz: string) => zonedDayBounds(new Date(`${ymd}T12:00:00Z`), tz).start;

/** Start (inclusive) and end (exclusive) instants of a month in tz. */
export function monthBounds(period: string, tz: string): { start: Date; end: Date } {
  return { start: dayStart(period, tz), end: dayStart(nextMonth(period), tz) };
}

type Sale = { id: string; occurred_at: string; status: string; gross_cents: number; net_cents: number; share_cents: number };
type Pay = { received_on: string; amount_cents: number };

export function freeze(period: string, tz: string, sales: Sale[], payments: Pay[]) {
  const { start, end } = monthBounds(period, tz);
  const t0 = start.getTime(), t1 = end.getTime(), next = nextMonth(period);
  const counted = sales.filter((s) => COUNTED.has(s.status));
  const inMonth = counted.filter((s) => { const t = Date.parse(s.occurred_at); return t >= t0 && t < t1; });
  const earnedBefore = counted.filter((s) => Date.parse(s.occurred_at) < t0).reduce((a, s) => a + Number(s.share_cents), 0);
  const paidBefore = payments.filter((p) => p.received_on < period).reduce((a, p) => a + Number(p.amount_cents), 0);
  const received = payments.filter((p) => p.received_on >= period && p.received_on < next).reduce((a, p) => a + Number(p.amount_cents), 0);
  const sum = (k: "gross_cents" | "net_cents" | "share_cents") => inMonth.reduce((a, s) => a + Number(s[k]), 0);
  const opening = earnedBefore - paidBefore, share = sum("share_cents");
  return {
    sales_count: inMonth.length, gross_cents: sum("gross_cents"), net_cents: sum("net_cents"), share_cents: share,
    received_cents: received, opening_cents: opening, closing_cents: opening + share - received, sale_ids: inMonth.map((s) => s.id),
  };
}

export function monthLabel(period: string) {
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(period + "T12:00:00Z"));
}

/** Short text to paste into a DM to the creator. */
export function statementDm(s: { period: string; sales_count: number; net_cents: number; share_cents: number; received_cents: number; closing_cents: number; buyout_cents: number }, pct: string, money: (c: number) => string) {
  const lines = [
    `${monthLabel(s.period)} statement`,
    `${s.sales_count} sale${s.sales_count === 1 ? "" : "s"}, ${money(s.net_cents)} net. My share${pct ? ` (${pct})` : ""}: ${money(s.share_cents)}.`,
    `Paid this month: ${money(s.received_cents)}. ${s.closing_cents > 0 ? `Balance due: ${money(s.closing_cents)}.` : s.closing_cents < 0 ? `You're ${money(-s.closing_cents)} in credit.` : "All settled."}`,
  ];
  if (s.buyout_cents > 0) lines.push(`Buyout price today: ${money(s.buyout_cents)}.`);
  return lines.join("\n");
}
