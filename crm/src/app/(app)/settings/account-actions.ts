"use server";
import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/supabase/server";
import { passwordSchema } from "@/lib/account";
import { zodErrors } from "@/lib/forms";
import { logActivity } from "@/lib/activity";
import type { ActionResult } from "@/lib/types";

export async function changePassword(_: unknown, form: FormData): Promise<ActionResult> {
  // passwords are not trimmed: spaces at either end count
  const val = (k: string) => form.get(k)?.toString() || undefined;
  const p = passwordSchema.safeParse({ current: val("current"), next: val("next"), confirm: val("confirm") });
  if (!p.success) return zodErrors(p.error);
  const { sb, user } = await requireUser();
  // check the current password on a throwaway client, so the signed-in session cookies aren't touched
  const check = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error: wrong } = await check.auth.signInWithPassword({ email: user.email!, password: p.data.current });
  if (wrong) return { error: "Please fix the highlighted fields.", fieldErrors: { current: wrong.status === 429 ? "Too many tries. Wait a minute." : "That's not your current password" } };
  await check.auth.signOut().catch(() => {});
  const { error } = await sb.auth.updateUser({ password: p.data.next });
  if (error) return { error: error.message };
  await logActivity(sb, { type: "account.password", title: "Password changed" }, { forward: false });
  return { ok: true };
}
