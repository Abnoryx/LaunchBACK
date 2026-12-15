// Money helpers. All amounts are integer cents. Mirrors the SQL generated columns on `sales`.

/** Exact decimal string ("10.00", "1,234.5", "$7") -> cents, half-up beyond 2 decimals. null if invalid/negative. */
export function toCents(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  const s = String(input).trim().replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const padded = (frac + "000").slice(0, 3);
  let cents = Number(whole) * 100 + Number(padded.slice(0, 2));
  if (Number(padded[2]) >= 5) cents += 1;
  return Number.isSafeInteger(cents) ? cents : null;
}

export function netCents(s: { gross: number; fees?: number; tax?: number; refunded?: number }): number {
  return Math.max(0, s.gross - (s.fees ?? 0) - (s.tax ?? 0) - (s.refunded ?? 0));
}

/** Share of net at pct (0-100, up to 2 decimals), round half up — same as SQL floor(net*pct/100 + 0.5). */
export function shareCents(net: number, pct: number): number {
  const pctH = Math.round(pct * 100); // hundredths of a percent
  return Math.floor((net * pctH + 5000) / 10000);
}

export function formatMoney(cents: number, currency = "USD", opts: { compact?: boolean } = {}): string {
  const v = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: opts.compact && Math.abs(v) >= 10000 ? "compact" : "standard",
    maximumFractionDigits: opts.compact ? (Math.abs(v) >= 10000 ? 1 : 0) : 2,
    minimumFractionDigits: opts.compact ? 0 : 2,
  }).format(v);
}

export function formatPct(fraction: number | null | undefined, digits = 1): string {
  if (fraction === null || fraction === undefined || !Number.isFinite(fraction)) return "—";
  return `${(fraction * 100).toFixed(digits)}%`;
}
