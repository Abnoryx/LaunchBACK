// Turn audit_log rows into short readable lines.
export const AUDIT_TABLES: Record<string, string> = {
  creators: "Lead", deals: "Deal", sales: "Sale", creator_payments: "Payment received", expenses: "Expense", stages: "Stage", tasks: "Follow-up", whop_endpoints: "Whop webhook",
};
const CENTS = /_cents$/;
const show = (k: string, v: unknown): string => {
  if (v === null || v === undefined || v === "") return "empty";
  if (CENTS.test(k) && typeof v === "number") return (v / 100).toFixed(2);
  if (Array.isArray(v)) return v.length ? v.join(", ") : "empty";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  return s.length > 80 ? s.slice(0, 77) + "…" : s;
};
const label = (k: string) => k.replace(/_cents$/, "").replace(/_id$/, "").replace(/_/g, " ");

/** "name: Ava → Ava R." lines for an update; key fields for an insert/delete. */
export function auditLines(action: string, changes: Record<string, unknown>): string[] {
  if (action === "update") return Object.entries(changes as Record<string, [unknown, unknown]>).map(([k, [a, b]]) => `${label(k)}: ${show(k, a)} → ${show(k, b)}`);
  const keep = ["name", "handle", "title", "payee", "gross_cents", "amount_cents", "share_pct", "status", "kind"];
  return keep.filter((k) => k in changes).map((k) => `${label(k)}: ${show(k, changes[k])}`);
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
