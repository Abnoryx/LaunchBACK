// Profit per creator: cash in (received) minus cash out (expenses), and per hour of your time. Integer cents.
export type ProfitRow = { creator_id: string; earned: number; received: number; expenses: number; hours: number; profit: number; perHour: number | null };

export function profitRows(
  balances: { creator_id: string; earned_cents: number; received_cents: number }[],
  expenses: { creator_id: string | null; amount_cents: number }[],
  deals: { creator_id: string; hours_logged: number }[],
): ProfitRow[] {
  const exp = new Map<string, number>(), hrs = new Map<string, number>();
  for (const e of expenses) if (e.creator_id) exp.set(e.creator_id, (exp.get(e.creator_id) ?? 0) + Number(e.amount_cents));
  for (const d of deals) hrs.set(d.creator_id, (hrs.get(d.creator_id) ?? 0) + Number(d.hours_logged));
  const ids = new Set([...balances.filter((b) => b.earned_cents || b.received_cents).map((b) => b.creator_id), ...exp.keys(), ...[...hrs].filter(([, h]) => h > 0).map(([id]) => id)]);
  const bal = new Map(balances.map((b) => [b.creator_id, b]));
  return [...ids].map((id) => {
    const b = bal.get(id), received = Number(b?.received_cents ?? 0), expenses = exp.get(id) ?? 0, hours = Math.round((hrs.get(id) ?? 0) * 100) / 100;
    const profit = received - expenses;
    return { creator_id: id, earned: Number(b?.earned_cents ?? 0), received, expenses, hours, profit, perHour: hours > 0 ? Math.round(profit / hours) : null };
  }).sort((a, b) => b.profit - a.profit);
}
