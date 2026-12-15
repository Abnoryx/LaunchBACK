import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0]?.toUpperCase() ?? "").join("") || "?"; // whole characters, so emoji stay intact
}

export function normalizeHandle(h: string | null | undefined): string | null {
  if (!h) return null;
  const s = h.trim().replace(/^@+/, "").replace(/^https?:\/\/(www\.)?instagram\.com\//i, "").replace(/\/.*$/, "").toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(s) ? s : null;
}

export function compactNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

/** Future-aware: "in 3d" for future instants. */
export function relTime(iso: string | Date, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  if (diff <= 0) return timeAgo(iso, now);
  return `in ${timeAgo(new Date(now - diff), now)}`;
}

export function timeAgo(iso: string | Date, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 45) return "now";
  const m = Math.round(s / 60); if (m < 60) return `${m}m`;
  const h = Math.round(m / 60); if (h < 24) return `${h}h`;
  const d = Math.round(h / 24); if (d < 30) return `${d}d`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatDate(iso: string | null | undefined, tz: string, withTime = false): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: tz, month: "short", day: "numeric", year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(new Date(iso));
}

/** Where to go after signing in: only a path on this site (no "//host", "\\host" or scheme), else the dashboard. */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || next.length > 500) return "/";
  if (!/^\/(?![\/\\])/.test(next) || /[\u0000-\u001f\\]/.test(next) || next.startsWith("/login")) return "/";
  return next;
}
