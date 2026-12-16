import type { Metadata } from "next";
import { requireUser } from "@/lib/supabase/server";
import { secretHints } from "@/lib/secrets";
import { selectAll } from "@/lib/supabase/paging";
import { PageHeader } from "@/components/ui/misc";
import { ShareInbox } from "@/components/share/share-inbox";

export const metadata: Metadata = { title: "Log a DM screenshot" };

export default async function SharePage({ searchParams }: { searchParams: Promise<{ shared?: string }> }) {
  const sp = await searchParams;
  const { sb, user } = await requireUser();
  const [{ data: creators }, { data: stages }, hints] = await Promise.all([
    selectAll<{ id: string; name: string; handle: string | null }>((f, t) => sb.from("creators").select("id, name, handle").order("name").order("id").range(f, t)),
    sb.from("stages").select("id, name").order("position"),
    secretHints(user.id),
  ]);
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <PageHeader title="Log a DM screenshot" sub="Your AI reads who it's with and what was said, and suggests the stage and follow-up. You check it before anything is saved." />
      {!hints.openrouter && <p className="rounded-lg bg-error-container px-4 py-3 body-md text-on-error-container">Add your OpenRouter key in Settings → AI first. Reading screenshots uses your own key and a model that can read images.</p>}
      <ShareInbox creators={creators} stages={stages ?? []} shared={sp.shared === "1"} />
    </div>
  );
}
