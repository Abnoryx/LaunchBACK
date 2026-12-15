import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
/** Latest activity for the live rail (owner-only via RLS; middleware returns 401 when signed out). */
export async function GET() {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data, error } = await sb.from("activities").select("*").order("created_at", { ascending: false }).limit(25);
  if (error) return NextResponse.json({ error: "failed" }, { status: 500 });
  return NextResponse.json({ items: data }, { headers: { "cache-control": "no-store" } });
}
