// Instagram API with Instagram Login: webhook signature, the 24-hour reply window and the Graph calls launchback makes.
import { createHmac, timingSafeEqual } from "node:crypto";

export const REPLY_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MAX_DM_LENGTH = 1000;
/** Base Graph URL incl. version. Tests point it at tests/mock-instagram.mjs. */
export const graphUrl = () => (process.env.INSTAGRAM_GRAPH_URL ?? "https://graph.instagram.com/v23.0").replace(/\/$/, "");

/** Meta signs the raw body: X-Hub-Signature-256: sha256=<hex HMAC-SHA256 with the app secret>. */
export function verifyMetaSignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=") || !appSecret) return false;
  const got = Buffer.from(header.slice(7), "hex");
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest();
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** Constant-time compare for the webhook verify token. */
export function sameToken(a: string | null, b: string): boolean {
  if (a == null) return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Replies are only allowed within 24 hours of the person's last message to you. */
export function canReply(lastInboundAt: string | null, now = Date.now()): boolean {
  if (!lastInboundAt) return false;
  const t = Date.parse(lastInboundAt);
  return Number.isFinite(t) && now - t <= REPLY_WINDOW_MS;
}

export const WINDOW_CLOSED =
  "Instagram only lets you reply within 24 hours of their last message. Reply from the Instagram app instead.";

export type IgEvent = { igUserId: string; direction: "in" | "out"; mid: string; text: string; sentAt: string };

/** Flatten a webhook body into message events. Business account id = entry.id; echoes are messages you sent. */
export function parseWebhook(body: unknown): IgEvent[] {
  const out: IgEvent[] = [];
  const entries = (body as { object?: string; entry?: unknown[] })?.entry;
  if (!Array.isArray(entries)) return out;
  for (const e of entries as { id?: string; messaging?: unknown[] }[]) {
    for (const m of (Array.isArray(e?.messaging) ? e.messaging : []) as {
      sender?: { id?: string }; recipient?: { id?: string }; timestamp?: number;
      message?: { mid?: string; text?: string; is_echo?: boolean; is_deleted?: boolean; attachments?: unknown[] };
    }[]) {
      const msg = m?.message, from = m?.sender?.id, to = m?.recipient?.id;
      if (!msg?.mid || msg.is_deleted || !from || !to) continue; // reads, reactions, deletes: nothing to store
      const mine = msg.is_echo === true || from === e.id;
      const text = typeof msg.text === "string" ? msg.text : msg.attachments?.length ? "[attachment]" : "";
      const ts = typeof m.timestamp === "number" ? m.timestamp : Date.now();
      out.push({ igUserId: mine ? to : from, direction: mine ? "out" : "in", mid: msg.mid, text, sentAt: new Date(ts).toISOString() });
    }
  }
  return out;
}

const errText = async (r: Response) => {
  try { const j = await r.json(); return (j?.error?.message as string | undefined) ?? `Instagram answered ${r.status}`; }
  catch { return `Instagram answered ${r.status}`; }
};

/** The connected account itself: used to check an access token when it's saved. */
export async function igMe(token: string): Promise<{ ok: true; username: string } | { ok: false; error: string }> {
  try {
    const r = await fetch(`${graphUrl()}/me?fields=user_id,username`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { ok: false, error: await errText(r) };
    const j = await r.json();
    return { ok: true, username: String(j.username ?? "") };
  } catch { return { ok: false, error: "Couldn't reach Instagram." }; }
}

/** Username of someone who messaged you (best effort: null on any failure). */
export async function igUsername(token: string, igUserId: string): Promise<string | null> {
  try {
    const r = await fetch(`${graphUrl()}/${encodeURIComponent(igUserId)}?fields=username`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const u = (await r.json())?.username;
    return typeof u === "string" && u ? u.toLowerCase() : null;
  } catch { return null; }
}

export async function igSend(token: string, igUserId: string, text: string): Promise<{ ok: true; mid: string } | { ok: false; error: string }> {
  try {
    const r = await fetch(`${graphUrl()}/me/messages`, {
      method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ recipient: { id: igUserId }, message: { text } }), signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return { ok: false, error: await errText(r) };
    const j = await r.json();
    return j?.message_id ? { ok: true, mid: String(j.message_id) } : { ok: false, error: "Instagram didn't confirm the message." };
  } catch { return { ok: false, error: "Couldn't reach Instagram." }; }
}
