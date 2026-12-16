// "Money late" for the Today page: a creator owes you, has paid nothing for 30 days, and the money is from sales over 30 days old.
export function lateMoney(
  owed: { creator_id: string; owed_cents: number }[],
  lastPaid: Map<string, string>, // creator -> latest received_on (YYYY-MM-DD)
  oldestSale: Map<string, string>, // creator -> earliest counted sale (ISO)
  today: string, now: Date,
) {
  const cutoffDay = new Date(Date.parse(`${today}T00:00:00Z`) - 30 * 86400000).toISOString().slice(0, 10);
  const cutoff = now.getTime() - 30 * 86400000;
  return owed.filter((b) => b.owed_cents > 0)
    .filter((b) => { const s = oldestSale.get(b.creator_id); return !!s && Date.parse(s) < cutoff; })
    .filter((b) => { const p = lastPaid.get(b.creator_id); return !p || p < cutoffDay; })
    .sort((a, b) => b.owed_cents - a.owed_cents);
}
