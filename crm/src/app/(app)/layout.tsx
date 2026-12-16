import { requireUser } from "@/lib/supabase/server";
import { Sidebar, BottomBar } from "@/components/shell/sidebar";
import { zonedDayBounds } from "@/lib/dates";
import { RegisterSw } from "@/components/pwa/register-sw";
import { UndoBar } from "@/components/ui/undo-bar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { sb, user, settings } = await requireUser();
  const [{ data: openStages }, { count: due }, { count: unread }] = await Promise.all([
    sb.from("stages").select("id").eq("kind", "open"),
    sb.from("tasks").select("id", { count: "exact", head: true }).is("done_at", null).lte("due_at", endOfTodayIso(settings.timezone)),
    sb.from("conversations").select("id", { count: "exact", head: true }).eq("unread", true),
  ]);
  const ids = (openStages ?? []).map((s) => s.id);
  const { count: leads } = ids.length
    ? await sb.from("creators").select("id", { count: "exact", head: true }).in("stage_id", ids)
    : { count: 0 };
  const counts = { leads: leads ?? 0, due: due ?? 0, unread: unread ?? 0 };
  return (
    <div className="flex min-h-dvh">
      <Sidebar business={settings.business_name} email={user.email ?? ""} counts={counts} />
      <main className="min-w-0 flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pb-10">{children}</main>
      <BottomBar counts={counts} />
      <RegisterSw />
      <UndoBar />
    </div>
  );
}

/** End of "today" in the workspace timezone, as an ISO instant. */
function endOfTodayIso(tz: string): string {
  return zonedDayBounds(new Date(), tz).end.toISOString();
}
