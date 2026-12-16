// Public application forms: the fixed fields every form has, and cleaning what a visitor sends.
export const BASE_FIELDS = [
  { key: "name", label: "Your name", required: true, max: 120 },
  { key: "handle", label: "Instagram username", required: true, max: 31 },
  { key: "email", label: "Email", required: false, max: 200 },
  { key: "followers", label: "Followers (roughly)", required: false, max: 12 },
  { key: "niche", label: "What you post about", required: false, max: 100 },
] as const;
export const MAX_QUESTIONS = 10, MAX_ANSWER = 2000;

/** Keep only known keys, as trimmed strings within limits. q0..q9 are the form's extra questions. */
export function cleanAnswers(raw: unknown, questions: number): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;
  for (const f of BASE_FIELDS) if (typeof r[f.key] === "string") out[f.key] = (r[f.key] as string).trim().slice(0, f.max);
  for (let i = 0; i < Math.min(questions, MAX_QUESTIONS); i++) if (typeof r[`q${i}`] === "string") out[`q${i}`] = (r[`q${i}`] as string).trim().slice(0, MAX_ANSWER);
  return out;
}

/** Where the visitor came from (?src= or ?utm_source= on the form link): a short tag, or null. */
export function srcTag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.trim().toLowerCase().slice(0, 40);
  return /^[a-z0-9._-]+$/.test(t) ? t : null;
}

/** What a finished form needs, or the first problem, by field. */
export function checkFinished(a: Record<string, string>): Record<string, string> {
  const e: Record<string, string> = {};
  if (!a.name) e.name = "Enter your name";
  const h = (a.handle ?? "").replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(h)) e.handle = "Your Instagram username, like ava.fit";
  if (a.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) e.email = "That email doesn't look right";
  if (a.followers && !/^\d[\d,.]*\s*[kKmM]?$/.test(a.followers)) e.followers = "A number, like 12,000 or 12k";
  return e;
}

/** "12k" / "1.2M" / "12,000" -> 12000. */
export function followersNumber(v: string | undefined): number | null {
  if (!v) return null;
  const m = /^(\d[\d,]*(?:\.\d+)?)\s*([kKmM]?)$/.exec(v.trim());
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, "")) * (m[2].toLowerCase() === "k" ? 1e3 : m[2].toLowerCase() === "m" ? 1e6 : 1);
  return Number.isFinite(n) && n >= 0 && n < 2e9 ? Math.round(n) : null;
}
