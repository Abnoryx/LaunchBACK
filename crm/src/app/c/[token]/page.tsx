import { DEFAULT_TZ } from "@/lib/dates";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hashPortalToken, validPortalToken } from "@/lib/portal";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { monthLabel } from "@/lib/statements";
import { STATUS_LABEL } from "@/lib/launch";
import type { Deal } from "@/lib/types";

export const metadata: Metadata = { title: "Your sales", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** The creator's own read-only page, opened from the private link. No login; the link is the key. */
export default async function CreatorPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!validPortalToken(token)) notFound();
  const a = supabaseAdmin();
  const { data: c } = await a.from("creators").select("id, owner_id, name").eq("portal_token_hash", hashPortalToken(token)).maybeSingle();
  if (!c) notFound();
  // service role: every query below is filtered to this owner and this creator
  const [{ data: s }, { data: deals }, { data: bal }, { data: sales }, { data: statements }] = await Promise.all([
    a.from("settings").select("business_name, currency, timezone").eq("owner_id", c.owner_id).single(),
    a.from("deals").select("id, name, share_pct, status, launch_on").eq("owner_id", c.owner_id).eq("creator_id", c.id).order("created_at"),
    a.from("creator_balances").select("earned_cents, received_cents, owed_cents, on_hold_cents").eq("owner_id", c.owner_id).eq("creator_id", c.id).maybeSingle(),
    a.from("sales").select("id, occurred_at, net_cents, share_pct, share_cents, status, deals(name)").eq("owner_id", c.owner_id).eq("creator_id", c.id).order("occurred_at", { ascending: false }).limit(50),
    a.from("statements").select("id, period, share_cents, received_cents, closing_cents, status").eq("owner_id", c.owner_id).eq("creator_id", c.id).neq("status", "draft").order("period", { ascending: false }).limit(24),
  ]);
  const ids = (deals ?? []).map((d) => d.id);
  const { data: steps } = ids.length ? await a.from("deal_steps").select("deal_id, title, done_at, position").eq("owner_id", c.owner_id).in("deal_id", ids).order("position") : { data: [] };
  const cur = s?.currency ?? "USD", tz = s?.timezone ?? DEFAULT_TZ, m = (v: number) => formatMoney(v, cur);
  const list = (deals ?? []) as Pick<Deal, "id" | "name" | "share_pct" | "status" | "launch_on">[];
  const owed = Number(bal?.owed_cents ?? 0);
  const tile = "rounded-xl bg-surface-low p-4";
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-8">
      <header>
        <p className="label-md text-on-surface-variant uppercase">{s?.business_name ?? "Shadow Op"}</p>
        <h1 className="headline-sm">{c.name}, here are your numbers</h1>
        <p className="body-md text-on-surface-variant">Updated live. Our share is taken from each sale&apos;s net: after Whop fees, tax and refunds.</p>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className={tile}><p className="body-sm text-on-surface-variant">Our share so far</p><p className="title-lg tabular-nums">{m(Number(bal?.earned_cents ?? 0))}</p></div>
        <div className={tile}><p className="body-sm text-on-surface-variant">You&apos;ve paid</p><p className="title-lg tabular-nums">{m(Number(bal?.received_cents ?? 0))}</p></div>
        <div className={tile}><p className="body-sm text-on-surface-variant">{owed < 0 ? "Your credit" : "Balance due"}</p><p className="title-lg tabular-nums">{m(Math.abs(owed))}</p></div>
      </div>
      {list.map((d) => { const st = (steps ?? []).filter((x) => x.deal_id === d.id); const done = st.filter((x) => x.done_at).length; return (
        <section key={d.id} aria-label={d.name} className={tile}>
          <h2 className="title-md">{d.name} <span className="body-sm text-on-surface-variant">· {STATUS_LABEL[d.status]} · {Number(d.share_pct)}% of net{d.launch_on ? ` · launch ${formatDate(`${d.launch_on}T12:00:00Z`, "UTC")}` : ""}</span></h2>
          {st.length > 0 && <><p className="mt-2 label-lg">Checklist {done}/{st.length}</p>
            <ul className="mt-1 body-md">{st.map((x) => <li key={x.title} className={x.done_at ? "text-on-surface-variant line-through" : ""}>{x.done_at ? "✓ " : "○ "}{x.title}</li>)}</ul></>}
        </section>); })}
      {(statements ?? []).length > 0 && (
        <section aria-label="Statements" className={tile}>
          <h2 className="title-md mb-2">Monthly statements</h2>
          <ul className="body-md">{(statements ?? []).map((x) => <li key={x.id} className="flex justify-between border-b border-outline-variant/60 py-1.5 last:border-0"><span>{monthLabel(x.period)} · {x.status}</span><span className="tabular-nums">share {m(x.share_cents)} · balance {m(x.closing_cents)}</span></li>)}</ul>
        </section>
      )}
      <section aria-label="Recent sales" className={tile}>
        <h2 className="title-md mb-2">Recent sales</h2>
        {(sales ?? []).length === 0 ? <p className="body-md text-on-surface-variant">No sales yet.</p> : (
          <table className="w-full body-sm"><thead><tr className="text-left text-on-surface-variant"><th className="py-1 font-medium">Date</th><th className="py-1 font-medium">Product</th><th className="py-1 text-right font-medium">Net</th><th className="py-1 text-right font-medium">Our share</th></tr></thead>
            <tbody>{(sales ?? []).map((x) => <tr key={x.id} className="border-t border-outline-variant/60"><td className="py-1">{formatDate(x.occurred_at, tz)}</td><td className="py-1">{(x.deals as unknown as { name: string } | null)?.name ?? "—"}{x.status === "disputed" ? " (disputed, on hold)" : x.status === "refunded" ? " (refunded)" : ""}</td><td className="py-1 text-right tabular-nums">{m(x.net_cents)}</td><td className="py-1 text-right tabular-nums">{m(x.share_cents)} ({Number(x.share_pct)}%)</td></tr>)}</tbody></table>
        )}
      </section>
      <p className="body-sm text-on-surface-variant">Questions about a number? <a className="text-primary underline" href="https://www.instagram.com/direct/inbox/" target="_blank" rel="noopener noreferrer">Message us</a> and we&apos;ll show you the sale behind it.</p>
    </main>
  );
}
