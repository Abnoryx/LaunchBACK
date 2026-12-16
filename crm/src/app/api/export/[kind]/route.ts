import { DEFAULT_TZ } from "@/lib/dates";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { selectAll } from "@/lib/supabase/paging";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";
type Row = Record<string, unknown>;
const name = (r: Row, k = "creators") => (r[k] as { name?: string } | null)?.name ?? "";
const money = (c: unknown) => (typeof c === "number" ? (c / 100).toFixed(2) : "");

/** Download your data as CSV (owner-only via RLS). kind: leads | sales | received | expenses */
export async function GET(_: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: s } = await sb.from("settings").select("timezone").maybeSingle();
  const tz = s?.timezone ?? DEFAULT_TZ;
  const day = (iso: unknown) => (typeof iso === "string" ? new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso)) : "");

  let csv: string;
  try {
    if (kind === "leads") {
      const { data } = await selectAll<Row>((f, t) => sb.from("creators").select("*, stages(name)").order("created_at").order("id").range(f, t));
      csv = toCsv(["Name", "Handle", "Platform", "Stage", "Followers", "Engagement %", "Niche", "Email", "Lead score", "Source", "Profile URL", "Last contacted", "Added", "Lost reason", "Notes"],
        data.map((r) => [r.name as string, r.handle as string, r.platform as string, name(r, "stages"), r.followers as number,
          r.engagement_rate == null ? null : +(Number(r.engagement_rate) * 100).toFixed(2), r.niche as string, r.email as string, r.lead_score as number,
          r.source_tool as string, r.profile_url as string, day(r.last_contacted_at), day(r.created_at), r.lost_reason as string, r.notes as string]));
    } else if (kind === "sales") {
      const { data } = await selectAll<Row>((f, t) => sb.from("sales").select("*, creators(name), deals(name)").order("occurred_at").order("id").range(f, t));
      csv = toCsv(["Date", "Creator", "Deal", "Source", "Status", "Currency", "Gross", "Fees", "Tax", "Refunded", "Net", "Share %", "Your share", "Order id"],
        data.map((r) => [day(r.occurred_at), name(r), name(r, "deals"), r.source as string, r.status as string, r.currency as string, money(r.gross_cents), money(r.fees_cents),
          money(r.tax_cents), money(r.refunded_cents), money(r.net_cents), Number(r.share_pct), money(r.share_cents), r.external_id as string]));
    } else if (kind === "received") {
      const { data } = await selectAll<Row>((f, t) => sb.from("creator_payments").select("*, creators(name)").order("received_on").order("id").range(f, t));
      csv = toCsv(["Date", "Creator", "Amount", "Method", "Note"], data.map((r) => [r.received_on as string, name(r), money(r.amount_cents), r.method as string, r.note as string]));
    } else if (kind === "expenses") {
      const { data } = await selectAll<Row>((f, t) => sb.from("expenses").select("*, creators(name)").order("paid_on").order("id").range(f, t));
      csv = toCsv(["Date", "Paid to", "Category", "Amount", "Creator", "Note"], data.map((r) => [r.paid_on as string, r.payee as string, r.category as string, money(r.amount_cents), name(r), r.note as string]));
    } else return NextResponse.json({ error: "not found" }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
  const stamp = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
  return new NextResponse("﻿" + csv, { headers: {
    "content-type": "text/csv; charset=utf-8", "cache-control": "no-store",
    "content-disposition": `attachment; filename="launchback-${kind}-${stamp}.csv"`,
  } });
}
