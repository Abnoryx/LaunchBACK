// "Gone quiet" board and opener reply rates, from logged DMs (activities dm.sent = you, dm.received = them).
export const BUCKETS = [30, 7, 3, 1] as const; // days since your last DM, biggest first
export type Dm = { creator_id: string | null; type: string; created_at: string; template_id: string | null };

/** Creators whose last DM was yours, grouped by how long they've been quiet. Only open leads count. */
export function quietBoard(dms: Dm[], openIds: Set<string>, now: Date) {
  const last = new Map<string, Dm>();
  for (const d of dms) if (d.creator_id && (!last.has(d.creator_id) || d.created_at > last.get(d.creator_id)!.created_at)) last.set(d.creator_id, d);
  const groups = new Map<number, { creator_id: string; since: string; days: number }[]>(BUCKETS.map((b) => [b, []]));
  for (const [id, d] of last) {
    if (!openIds.has(id) || d.type !== "dm.sent") continue;
    const days = Math.floor((now.getTime() - Date.parse(d.created_at)) / 86400000);
    const b = BUCKETS.find((x) => days >= x);
    if (b) groups.get(b)!.push({ creator_id: id, since: d.created_at, days });
  }
  for (const g of groups.values()) g.sort((a, b) => b.days - a.days);
  return groups;
}

/** Reply rate per opener: of creators whose FIRST DM used it, how many replied after it. Same per niche. */
export function replyRates(dms: Dm[], niches: Map<string, string | null>) {
  const by = new Map<string, Dm[]>();
  for (const d of [...dms].sort((a, b) => a.created_at.localeCompare(b.created_at))) if (d.creator_id) by.set(d.creator_id, [...(by.get(d.creator_id) ?? []), d]);
  const opener = new Map<string, { sent: number; replied: number }>(), niche = new Map<string, { sent: number; replied: number }>();
  const bump = (m: Map<string, { sent: number; replied: number }>, k: string, r: boolean) => { const v = m.get(k) ?? { sent: 0, replied: 0 }; v.sent++; if (r) v.replied++; m.set(k, v); };
  for (const [id, list] of by) {
    if (list[0].type !== "dm.sent") continue; // they wrote first: no opener to judge
    const first = 0;
    const replied = list.slice(first + 1).some((d) => d.type === "dm.received");
    bump(opener, list[first].template_id ?? "none", replied);
    bump(niche, niches.get(id)?.trim() || "No niche", replied);
  }
  return { opener, niche };
}
