// Deal terms maths (buyout and non-compete). Money is integer cents.
export const TIERS = { founding: 20, standard: 30 } as const;
export type Tier = keyof typeof TIERS | "custom";

/** "YYYY-MM-DD" + n months, clamped to the month's last day (Jan 31 + 1 = Feb 28/29). */
export function addMonths(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, last))).toISOString().slice(0, 10);
}

/** Average monthly share over the last 3 months: shares of counted sales in the 90 days up to `now`, ÷ 3, rounded half up. */
export function trailingMonthlyShare(sales: { occurred_at: string; share_cents: number; status: string }[], now: Date): number {
  const from = now.getTime() - 90 * 86400000;
  const sum = sales.filter((s) => (s.status === "paid" || s.status === "partially_refunded") && Date.parse(s.occurred_at) > from && Date.parse(s.occurred_at) <= now.getTime())
    .reduce((a, s) => a + Number(s.share_cents), 0);
  return Math.floor((2 * sum + 3) / 6); // round half up of sum / 3, in integers
}

export function buyoutCents(monthly: number, multiple: number): number {
  return Math.floor((monthly * Math.round(multiple * 100) + 50) / 100);
}

export type Terms = { buyout_multiple: number; buyout_after_months: number; noncompete_months: number; started_on: string | null; ended_on: string | null; status: string };
/** What the deal card shows. `today` is the workspace's local "YYYY-MM-DD". */
export function dealTerms(d: Terms, monthlyShare: number, today: string) {
  const opensOn = d.started_on ? addMonths(d.started_on, d.buyout_after_months) : null;
  const noncompeteEnds = d.ended_on ? addMonths(d.ended_on, d.noncompete_months) : null;
  return {
    monthlyShare,
    buyout: buyoutCents(monthlyShare, Number(d.buyout_multiple)),
    opensOn, buyoutOpen: opensOn !== null && opensOn <= today,
    noncompeteEnds, noncompeteActive: noncompeteEnds !== null && noncompeteEnds > today,
  };
}

/** "YYYY-MM-DD" + n days. */
export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
