// Map rows from the three Airtable lead tables (or a CSV export of them) to creators.
// Works on name-keyed fields, as the Airtable REST API and CSV headers both give them.

export const AIRTABLE_TABLES = ["Qualified Leads", "Manual Check", "Disqualified & Rejected"] as const;
export type SourceTable = (typeof AIRTABLE_TABLES)[number];
type Fields = Record<string, unknown>;

export type MappedCreator = {
  airtable_id: string | null; airtable_table: SourceTable;
  name: string; handle: string | null; instagram_pk: string | null; platform: string;
  followers: number | null; engagement_rate: number | null; niche: string | null; email: string | null;
  profile_url: string | null; lead_score: number | null; source_tool: string | null; preferred_contact: string[];
  notes: string | null; additional_info: string | null; last_contacted_at: string | null; created_at: string | null;
  lost_reason: string | null; stage: string;
  /** Things the import changed or dropped, shown as warnings (not saved). */
  issues?: string[];
};

const text = (v: unknown, max = 20000): string | null => {
  if (v === null || v === undefined) return null;
  if (typeof v === "object" && !Array.isArray(v)) { const o = v as { name?: unknown; url?: unknown }; return text(o.name ?? o.url, max); }
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
};
const sel = (v: unknown) => (Array.isArray(v) ? text(v[0]) : text(v));
const multi = (v: unknown): string[] =>
  (Array.isArray(v) ? v.map((x) => text(x)) : String(v ?? "").split(",").map((x) => text(x))).filter((x): x is string => !!x);
const url = (...vs: unknown[]) => {
  for (const v of vs) { const s = text(typeof v === "object" && v ? (v as { url?: unknown }).url ?? v : v, 500); if (s && /^https?:\/\//i.test(s)) return s; }
  return null;
};
export function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = text(v)?.replace(/[,\s$]/g, "");
  if (!s) return null;
  const m = /^(-?\d+(?:\.\d+)?)([kKmM])?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * (m[2] ? (/k/i.test(m[2]) ? 1e3 : 1e6) : 1);
}
/** Airtable percent fields are fractions (0.042 = 4.2%); CSV exports show "4.2%". */
export function pct(v: unknown): number | null {
  if (typeof v === "string" && v.trim().endsWith("%")) { const n = num(v.trim().slice(0, -1)); return n === null ? null : n / 100; }
  const n = num(v);
  if (n === null || n < 0) return null;
  // Airtable stores 4.2% as 0.042; a plain number above 1 (e.g. "4.2" in a CSV) is a percent
  return n > 1 ? Math.min(n / 100, 999) : n;
}
export function handleOf(v: unknown): string | null {
  const s = text(v, 200)?.toLowerCase().replace(/^https?:\/\/(www\.)?instagram\.com\//, "").replace(/^@/, "").replace(/[/?#].*$/, "");
  return s && /^[a-z0-9._]{1,30}$/.test(s) ? s : null;
}
const date = (v: unknown) => { const s = text(v, 40); if (!s) return null; const d = new Date(s); return Number.isNaN(d.getTime()) ? null : d.toISOString(); };
const email = (v: unknown) => { const s = text(v, 200)?.toLowerCase(); return s && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null; };
const join = (parts: [string, unknown][]) => {
  const out = parts.map(([label, v]) => [label, text(v)] as const).filter(([, v]) => v).map(([label, v]) => (label ? `${label}:\n${v}` : v));
  return out.length ? out.join("\n\n").slice(0, 60000) : null;
};

export function mapRecord(table: SourceTable, f: Fields, recordId?: string, createdTime?: string): MappedCreator | null {
  const handle = handleOf(f["Handle"]);
  const name = text(f["Creator Name"], 120) ?? handle;
  if (!name) return null;
  const issues: string[] = [];
  const rawHandle = text(f["Handle"], 60);
  if (rawHandle && !handle) issues.push(`handle "${rawHandle}" isn't a valid Instagram handle, saved without one`);
  const rawFollowers = num(f["Followers"]);
  if (rawFollowers !== null && rawFollowers > 2_000_000_000) issues.push("followers over 2,000,000,000, saved as 2,000,000,000");
  const base = {
    airtable_id: recordId ?? null, airtable_table: table, name, handle,
    instagram_pk: text(f["Instagram PK"], 40)?.replace(/\.0+$/, "") ?? null,
    platform: sel(f["Platform"]) ?? "Instagram",
    followers: (() => { const n = num(f["Followers"]); return n === null || n < 0 ? null : Math.min(Math.round(n), 2_000_000_000); })(),
    engagement_rate: pct(f["Engagement Rate"]),
    niche: sel(f["Niche"])?.slice(0, 120) ?? null,
    email: email(f["Email"]),
    lead_score: (() => { const n = num(f["Lead Score"]); return n === null ? null : Math.max(-9999, Math.min(9999, n)); })(),
    source_tool: text(f["Source Tool"], 200),
    preferred_contact: multi(f["Preferred Contact Method"]),
    last_contacted_at: date(f["Last Contacted"]),
    created_at: date(f["Date Added"]) ?? date(createdTime),
    ...(issues.length ? { issues } : {}),
  };
  if (table === "Qualified Leads") return {
    ...base, profile_url: url(f["URL"], f["Profile URL"]), notes: text(f["Notes"], 60000), lost_reason: null,
    additional_info: join([["", f["Additional Info"]], ["Creator ID", f["Creator ID"]], ["DM evidence", f["DM Evidence"]], ["Routing history", f["Routing History"]]]),
    stage: sel(f["Lead Stage"]) ?? "Lead Found",
  };
  if (table === "Manual Check") {
    const status = sel(f["Check Status"])?.toLowerCase();
    return {
      ...base, profile_url: url(f["Profile URL"], f["Profile "]), lost_reason: null,
      notes: join([["Bio", f["Bio"]], ["What to check", f["What to Check"]], ["Why manual check", f["Why Manual Check"]], ["External link", url(f["External URL"], f["External Links"])]]),
      additional_info: join([["", f["Additional Info"]], ["Creator ID", f["Creator ID"]], ["Check status", f["Check Status"]], ["Resolution notes", f["Resolution Notes"]], ["Routing history", f["Routing History"]]]),
      stage: status === "rejected" ? "Rejected" : status === "accepted" ? "Lead Found" : "Manual Check",
    };
  }
  const kind = (sel(f["Disqualified-Rejected"]) ?? sel(f["Disqualified/Rejected"]) ?? "Disqualified").toLowerCase();
  return {
    ...base, profile_url: url(f["URL"], f["Profile"]), notes: text(f["Notes"], 60000), lost_reason: text(f["Reason"], 2000),
    additional_info: join([["", f["Additional Info"]], ["Creator ID", f["Creator ID"]], ["Routing history", f["Routing History"]]]),
    stage: kind.startsWith("rej") ? "Rejected" : "Disqualified",
  };
}

/** Index existing creators by the dedupe keys, in priority order: Airtable record id, Instagram PK, handle. */
export class DedupeIndex<T extends { id: string; airtable_id: string | null; instagram_pk: string | null; handle: string | null }> {
  private by = { a: new Map<string, T>(), p: new Map<string, T>(), h: new Map<string, T>() };
  constructor(rows: T[]) { rows.forEach((r) => this.add(r)); }
  add(r: T) { if (r.airtable_id) this.by.a.set(r.airtable_id, r); if (r.instagram_pk) this.by.p.set(r.instagram_pk, r); if (r.handle) this.by.h.set(r.handle, r); }
  find(m: { airtable_id: string | null; instagram_pk: string | null; handle: string | null }): T | undefined {
    return (m.airtable_id && this.by.a.get(m.airtable_id)) || (m.instagram_pk && this.by.p.get(m.instagram_pk)) || (m.handle && this.by.h.get(m.handle)) || undefined;
  }
}
