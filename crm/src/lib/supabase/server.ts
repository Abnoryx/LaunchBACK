import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch { /* called from a Server Component */ }
      },
    },
  });
}

export type Settings = {
  owner_id: string; business_name: string; currency: string; timezone: string;
  default_share_pct: number; followup_days: number; ai_model: string; airtable_base_id: string | null;
  launch_plan: { day: number; title: string }[]; onboarding_plan: string[]; dm_reply_stage_id: string | null;
};

/** Signed-in user + settings, creating the workspace on first visit. Redirects to /login when signed out. */
export const requireUser = cache(async () => {
  const sb = await supabaseServer();
  // both at once: settings is RLS-scoped, so it returns nothing when signed out
  const [{ data: { user } }, first] = await Promise.all([sb.auth.getUser(), sb.from("settings").select("*").maybeSingle()]);
  if (!user) redirect("/login");
  let settings = first.data;
  if (!settings) {
    await sb.rpc("ensure_workspace");
    ({ data: settings } = await sb.from("settings").select("*").single());
  }
  return { sb, user, settings: settings as Settings };
});
