import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { PublicForm } from "@/components/forms/public-form";

export const metadata: Metadata = { title: "Apply", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function FormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const a = supabaseAdmin();
  const { data: f } = await a.from("forms").select("id, owner_id, name, intro, questions, enabled").eq("id", id).maybeSingle();
  if (!f || !f.enabled) notFound();
  const { data: s } = await a.from("settings").select("business_name").eq("owner_id", f.owner_id).maybeSingle();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-10">
      <header>
        <p className="label-md text-on-surface-variant uppercase">{s?.business_name ?? "Shadow Op"}</p>
        <h1 className="headline-sm">{f.name}</h1>
        {f.intro && <p className="mt-2 body-md whitespace-pre-wrap text-on-surface-variant">{f.intro}</p>}
      </header>
      <PublicForm formId={f.id} questions={(f.questions ?? []) as string[]} />
      <p className="body-sm text-on-surface-variant">Your answers are saved as you type and only go to {s?.business_name ?? "us"}.</p>
    </main>
  );
}
