import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getSecret } from "@/lib/secrets";
import { parseWebhook, sameToken, verifyMetaSignature } from "@/lib/instagram";
import { recordEvent } from "@/lib/instagram-inbox";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (status: number, body: Record<string, unknown>) => NextResponse.json(body, { status });
type P = { params: Promise<{ owner: string }> };

/** Meta's subscribe check: echo hub.challenge when hub.verify_token matches the owner's token. */
export async function GET(req: Request, { params }: P) {
  const { owner } = await params;
  if (!UUID.test(owner)) return json(404, { error: "unknown endpoint" });
  const q = new URL(req.url).searchParams;
  const token = await getSecret(owner, "ig_verify_token");
  if (!token || q.get("hub.mode") !== "subscribe" || !sameToken(q.get("hub.verify_token"), token)) return json(403, { error: "verify token mismatch" });
  return new Response(q.get("hub.challenge") ?? "", { status: 200, headers: { "content-type": "text/plain" } });
}

/** Instagram -> launchback. One URL per owner: /api/webhooks/instagram/{ownerId}. */
export async function POST(req: Request, { params }: P) {
  const { owner } = await params;
  if (!UUID.test(owner)) return json(404, { error: "unknown endpoint" });
  const raw = await req.text();
  if (raw.length > 1_000_000) return json(413, { error: "too large" });
  const secret = await getSecret(owner, "ig_app_secret");
  if (!secret || !verifyMetaSignature(raw, req.headers.get("x-hub-signature-256"), secret)) return json(401, { error: "invalid signature" });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json(400, { error: "bad json" }); }
  const db = supabaseAdmin();
  const token = await getSecret(owner, "ig_access_token");
  let stored = 0;
  try {
    for (const ev of parseWebhook(body)) if (await recordEvent(db, owner, ev, token)) stored++;
  } catch (e) {
    // non-2xx makes Meta deliver it again; already-stored messages are skipped by ig_mid
    return json(500, { error: e instanceof Error ? e.message : "error" });
  }
  return json(200, { ok: true, stored });
}
