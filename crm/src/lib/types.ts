export type Stage = { id: string; name: string; position: number; kind: "open" | "won" | "lost"; auto_followup: boolean };
export type Creator = {
  id: string; name: string; handle: string | null; instagram_pk: string | null; platform: string; followers: number | null;
  engagement_rate: number | null; niche: string | null; email: string | null; profile_url: string | null; lead_score: number | null;
  stage_id: string | null; stage_changed_at: string; source_tool: string | null; preferred_contact: string[]; notes: string | null;
  additional_info: string | null; last_contacted_at: string | null; closed_at: string | null; lost_reason: string | null;
  airtable_id: string | null; airtable_table: string | null; created_at: string;
};
export type Deal = { id: string; creator_id: string; name: string; product_type: string | null; share_pct: number; status: "building" | "prelaunch" | "live" | "evergreen" | "paused" | "ended"; started_on: string | null; whop_product_ids: string[]; notes: string | null; created_at: string;
  rate_tier: "founding" | "standard" | "custom"; buyout_multiple: number; buyout_after_months: number; noncompete_months: number; ended_on: string | null; hours_logged: number; launch_on: string | null; launch_tasks_at: string | null };
export type Task = { id: string; creator_id: string | null; title: string; due_at: string; done_at: string | null; auto: boolean; created_at: string };
export type Activity = { id: string; type: string; creator_id: string | null; title: string; detail: string | null; amount_cents: number | null; created_at: string };
export type ActionResult = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; id?: string };
