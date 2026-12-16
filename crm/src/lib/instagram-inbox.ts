import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logActivity } from "./activity";
import { pushLead } from "./airtable-sync";
import { DEFAULT_TZ, addDaysIso, zonedDayBounds } from "./dates";
import { igUsername, type IgEvent } from "./instagram";

// Service-role code: every query filters by owner_id itself (HANDOVER: admin client rules).
type Conv = { id: string; creator_id: string | null; ig_username: string | null; last_message_at: string | null; last_inbound_at: string | null };
const CONV = "id, creator_id, ig_username, last_message_at, last_inbound_at";
const later = (a: string | null, b: string) => (!a || Date.parse(b) > Date.parse(a) ? b : a);

/** A lead whose Instagram PK is this id, else whose handle is this username. */
async function findCreator(db: SupabaseClient, owner: string, igUserId: string, username: string | null) {
  const byPk = (await db.from("creators").select("id").eq("owner_id", owner).eq("instagram_pk", igUserId).limit(1).maybeSingle()).data;
  if (byPk) return byPk.id as string;
  if (!username) return null;
  return ((await db.from("creators").select("id").eq("owner_id", owner).eq("handle", username).limit(1).maybeSingle()).data?.id as string | undefined) ?? null;
}

async function conversationFor(db: SupabaseClient, owner: string, igUserId: string, token: string | null): Promise<Conv> {
  const { data: found } = await db.from("conversations").select(CONV).eq("owner_id", owner).eq("ig_user_id", igUserId).maybeSingle<Conv>();
  if (found) {
    if (found.creator_id) return found;
    // not linked yet: the lead may have been added since
    const username = found.ig_username ?? (token ? await igUsername(token, igUserId) : null);
    const creator = await findCreator(db, owner, igUserId, username);
    if (creator || username !== found.ig_username) {
      await db.from("conversations").update({ creator_id: creator, ig_username: username }).eq("id", found.id).eq("owner_id", owner);
    }
    return { ...found, creator_id: creator, ig_username: username };
  }
  const username = token ? await igUsername(token, igUserId) : null;
  const creator = await findCreator(db, owner, igUserId, username);
  const { data, error } = await db.from("conversations").insert({ owner_id: owner, ig_user_id: igUserId, ig_username: username, creator_id: creator }).select(CONV).single<Conv>();
  if (data) return data;
  if (error?.code === "23505") { // two deliveries at once: the other one created it
    const { data: again } = await db.from("conversations").select(CONV).eq("owner_id", owner).eq("ig_user_id", igUserId).single<Conv>();
    if (again) return again;
  }
  throw new Error(error?.message ?? "conversation not saved");
}

/** Store one webhook message and update the CRM. Returns false when it was already stored. */
export async function recordEvent(db: SupabaseClient, owner: string, ev: IgEvent, token: string | null): Promise<boolean> {
  const conv = await conversationFor(db, owner, ev.igUserId, token);
  const { error } = await db.from("messages").insert({ owner_id: owner, conversation_id: conv.id, direction: ev.direction, text: ev.text, ig_mid: ev.mid, sent_at: ev.sentAt });
  if (error) { if (error.code === "23505") return false; throw new Error(error.message); }
  await db.from("conversations").update({
    last_message_at: later(conv.last_message_at, ev.sentAt),
    ...(ev.direction === "in" ? { last_inbound_at: later(conv.last_inbound_at, ev.sentAt), unread: true } : {}),
  }).eq("id", conv.id).eq("owner_id", owner);
  if (conv.creator_id) await updateLead(db, owner, conv.creator_id, ev);
  else if (ev.direction === "in") {
    await logActivity(db, { owner_id: owner, type: "dm.received", title: "DM received", detail: `${conv.ig_username ? "@" + conv.ig_username : "Someone new"} · ${ev.text.slice(0, 140)}` });
  }
  return true;
}

type Stg = { position: number; kind: string; name: string; auto_followup: boolean };

/** A DM in either direction counts as contact. A DM you sent from the Instagram app works like Log DM;
 *  a reply can also move the lead (Settings, off by default). */
async function updateLead(db: SupabaseClient, owner: string, creatorId: string, ev: IgEvent) {
  const { data: c } = await db.from("creators").select("name, last_contacted_at, stage_id, stages(position, kind, name, auto_followup)").eq("id", creatorId).eq("owner_id", owner).maybeSingle();
  if (!c) return;
  const stage = c.stages as unknown as Stg | null;
  const cols: string[] = [];
  const last = later(c.last_contacted_at, ev.sentAt);
  if (last !== c.last_contacted_at) {
    await db.from("creators").update({ last_contacted_at: last }).eq("id", creatorId).eq("owner_id", owner);
    cols.push("last_contacted_at");
  }
  await logActivity(db, {
    owner_id: owner, creator_id: creatorId,
    type: ev.direction === "in" ? "dm.received" : "dm.sent", title: ev.direction === "in" ? "DM received" : "DM sent from Instagram",
    detail: `${c.name} · ${ev.text.slice(0, 140)}`,
  });
  const { data: st } = await db.from("settings").select("dm_reply_stage_id, followup_days, timezone").eq("owner_id", owner).maybeSingle();
  if (ev.direction === "out") await followUpsAfterDm(db, owner, creatorId, stage, st);
  else if (await moveOnReply(db, owner, creatorId, c.name, stage, st)) cols.push("stage");
  if (cols.length) await pushLead(creatorId, cols);
}

type St = { dm_reply_stage_id: string | null; followup_days: number; timezone: string } | null;

/** Same as Log DM: finish today's auto follow-ups, then schedule the next one if the stage asks for it. */
async function followUpsAfterDm(db: SupabaseClient, owner: string, creatorId: string, stage: Stg | null, st: St) {
  const now = new Date();
  const endToday = zonedDayBounds(now, st?.timezone ?? DEFAULT_TZ).end.toISOString();
  await db.from("tasks").update({ done_at: now.toISOString() }).eq("owner_id", owner).eq("creator_id", creatorId).eq("auto", true).is("done_at", null).lt("due_at", endToday);
  if (stage?.auto_followup) await scheduleFollowUp(db, owner, creatorId, stage.name, st?.followup_days ?? 3);
}

async function scheduleFollowUp(db: SupabaseClient, owner: string, creatorId: string, stageName: string, days: number) {
  const { count } = await db.from("tasks").select("id", { count: "exact", head: true }).eq("owner_id", owner).eq("creator_id", creatorId).is("done_at", null);
  if (!count) await db.from("tasks").insert({ owner_id: owner, creator_id: creatorId, title: `Follow up (${stageName})`, due_at: addDaysIso(new Date(), days), auto: true });
}

async function moveOnReply(db: SupabaseClient, owner: string, creatorId: string, name: string, cur: Stg | null, st: St) {
  if (!st?.dm_reply_stage_id) return false;
  const { data: target } = await db.from("stages").select("id, name, position, kind, auto_followup").eq("id", st.dm_reply_stage_id).eq("owner_id", owner).maybeSingle();
  // only forward, only from an open stage, never out of won/lost
  if (!target || target.kind !== "open" || (cur && (cur.kind !== "open" || cur.position >= target.position))) return false;
  const now = new Date().toISOString();
  const { error } = await db.from("creators").update({ stage_id: target.id, stage_changed_at: now, closed_at: null }).eq("id", creatorId).eq("owner_id", owner);
  if (error) return false;
  await logActivity(db, { owner_id: owner, creator_id: creatorId, type: "lead.stage", title: `Moved to ${target.name}`, detail: `${name} · replied on Instagram` });
  if (target.auto_followup) await scheduleFollowUp(db, owner, creatorId, target.name, st.followup_days);
  return true;
}
