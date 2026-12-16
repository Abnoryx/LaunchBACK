import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cleanAnswers, checkFinished, followersNumber, srcTag } from "@/lib/forms-public";
import { logActivity } from "@/lib/activity";
import { pushLead } from "@/lib/airtable-sync";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (status: number, body: object) => NextResponse.json(body, { status });

/** Public: save a form's answers as they're typed; `finish: true` sends it and adds/updates the lead. Service role, filtered by the form's owner. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return json(404, { error: "This form doesn't exist." });
  const raw = await req.text();
  if (raw.length > 40_000) return json(413, { error: "That's too long." });
  let body: { token?: unknown; answers?: unknown; finish?: unknown; website?: unknown; src?: unknown };
  try { body = JSON.parse(raw); } catch { return json(400, { error: "Bad request." }); }
  const token = typeof body.token === "string" && /^[A-Za-z0-9_-]{32}$/.test(body.token) ? body.token : null;
  if (!token) return json(400, { error: "Bad request." });
  const a = supabaseAdmin();
  const { data: form } = await a.from("forms").select("id, owner_id, name, questions, stage_id, enabled").eq("id", id).maybeSingle();
  if (!form || !form.enabled) return json(404, { error: "This form is closed." });
  if (typeof body.website === "string" && body.website) return json(200, { ok: true, done: !!body.finish }); // bots fill the hidden field
  const owner = form.owner_id, questions = (form.questions ?? []) as string[];
  const answers = cleanAnswers(body.answers, questions.length);
  const token_hash = createHash("sha256").update(token).digest("hex");
  const { data: prev } = await a.from("form_responses").select("id, completed_at").eq("owner_id", owner).eq("form_id", id).eq("token_hash", token_hash).maybeSingle();
  if (prev?.completed_at) return json(409, { error: "You already sent this form. Thanks!" });
  const now = new Date().toISOString();
  const { data: resp, error } = prev
    ? await a.from("form_responses").update({ answers, updated_at: now }).eq("owner_id", owner).eq("id", prev.id).select("id").single()
    : await a.from("form_responses").insert({ owner_id: owner, form_id: id, token_hash, answers }).select("id").single();
  if (error || !resp) return json(500, { error: "Couldn't save. Try again." });
  if (body.finish !== true) return json(200, { ok: true, saved: true });

  const fieldErrors = checkFinished(answers);
  if (Object.keys(fieldErrors).length) return json(422, { error: "Please check the highlighted fields.", fieldErrors });
  const handle = answers.handle.replace(/^@/, "").toLowerCase();
  const qa = questions.map((q, i) => (answers[`q${i}`] ? `${q}\n${answers[`q${i}`]}` : null)).filter(Boolean).join("\n\n");
  const src = srcTag(body.src);
  const info = `Form "${form.name}" (${now.slice(0, 10)}${src ? `, from ${src}` : ""})${qa ? `\n${qa}` : ""}`.slice(0, 5000);
  const { data: existing } = await a.from("creators").select("id, additional_info, email, followers, niche").eq("owner_id", owner).eq("handle", handle).maybeSingle();
  let creatorId: string;
  if (existing) {
    creatorId = existing.id;
    await a.from("creators").update({
      additional_info: [existing.additional_info, info].filter(Boolean).join("\n\n").slice(-10000),
      email: existing.email ?? answers.email ?? null, followers: existing.followers ?? followersNumber(answers.followers), niche: existing.niche ?? answers.niche ?? null,
    }).eq("owner_id", owner).eq("id", creatorId);
  } else {
    let stage = form.stage_id as string | null;
    if (!stage) stage = (await a.from("stages").select("id").eq("owner_id", owner).eq("kind", "open").order("position").limit(1).maybeSingle()).data?.id ?? null;
    const { data: c, error: ce } = await a.from("creators").insert({ owner_id: owner, name: answers.name, handle, email: answers.email || null, followers: followersNumber(answers.followers), niche: answers.niche || null, stage_id: stage, source_tool: `Form: ${form.name}${src ? ` · ${src}` : ""}`.slice(0, 120), additional_info: info }).select("id").single();
    if (ce || !c) return json(500, { error: "Couldn't send. Try again." });
    creatorId = c.id;
  }
  await a.from("form_responses").update({ completed_at: now, creator_id: creatorId }).eq("owner_id", owner).eq("id", resp.id);
  await logActivity(a, { owner_id: owner, creator_id: creatorId, type: "form.submitted", title: `Applied: ${form.name}`, detail: `${answers.name} (@${handle})` });
  await pushLead(creatorId, existing ? ["email", "followers", "niche"] : "all").catch(() => {});
  return json(200, { ok: true, done: true });
}
