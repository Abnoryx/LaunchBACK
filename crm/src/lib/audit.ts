// Turn audit_log rows into short readable lines.
export const AUDIT_TABLES: Record<string, string> = {
  creators: "Lead", deals: "Deal", sales: "Sale", creator_payments: "Payment received", expenses: "Expense", stages: "Stage", tasks: "Follow-up", whop_endpoints: "Whop webhook",
  calls: "Call", forms: "Form", automations: "Automation", statements: "Statement",
};
/** Fields that must never be shown, even hashed (a creator link's security code and the like). */
const SECRET = /(token|hash|secret|password|api_key)/i;
const CENTS = /_cents$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** tz: the workspace timezone for timestamps; names: id → readable name (stages, leads, deals). */
export type AuditCtx = { tz?: string; names?: Record<string, string> };

const show = (k: string, v: unknown, c: AuditCtx = {}): string => {
  if (v === null || v === undefined || v === "") return "empty";
  if (CENTS.test(k) && typeof v === "number") return (v / 100).toFixed(2);
  if (Array.isArray(v)) return v.length ? v.join(", ") : "empty";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  if (UUID.test(s)) return c.names?.[s] ?? "another record";
  if (STAMP.test(s) && c.tz && !Number.isNaN(Date.parse(s)))
    return new Intl.DateTimeFormat("en-US", { timeZone: c.tz, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(s));
  return s.length > 80 ? s.slice(0, 77) + "…" : s;
};
const label = (k: string) => k.replace(/_cents$/, "").replace(/_id$/, "").replace(/_/g, " ");

/** "name: Ava → Ava R." lines for an update; key fields for an insert/delete. */
export function auditLines(action: string, changes: Record<string, unknown>, c: AuditCtx = {}): string[] {
  if (action === "update") return Object.entries(changes as Record<string, [unknown, unknown]>)
    .map(([k, [a, b]]) => SECRET.test(k) ? `${k.startsWith("portal") ? "creator page link" : "security code"}: changed` : `${label(k)}: ${show(k, a, c)} → ${show(k, b, c)}`);
  const keep = ["name", "handle", "title", "payee", "gross_cents", "amount_cents", "share_pct", "status", "kind"];
  return keep.filter((k) => k in changes).map((k) => `${label(k)}: ${show(k, changes[k], c)}`);
}

/** Every id in the logged changes, so the page can look up their names. */
export function auditIds(changes: Record<string, unknown>[]): string[] {
  const out = new Set<string>();
  const add = (v: unknown) => { if (typeof v === "string" && UUID.test(v)) out.add(v); };
  for (const ch of changes) for (const [k, v] of Object.entries(ch)) if (!SECRET.test(k)) (Array.isArray(v) ? v : [v]).forEach(add);
  return [...out];
}

/** The best name for the changed row, from its own data. */
export function auditName(changes: Record<string, unknown>): string | null {
  for (const k of ["name", "title", "payee", "handle", "label"]) {
    const v = changes[k];
    if (Array.isArray(v)) return show(k, v[1]);
    if (typeof v === "string" && v) return show(k, v);
  }
  return null;
}
