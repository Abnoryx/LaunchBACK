"use client";
import { ActionForm } from "@/components/ui/action-form";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea, FormError } from "@/components/ui/field";
import { createCreator, updateCreator } from "@/app/(app)/leads/actions";
import type { ActionResult, Creator, Stage } from "@/lib/types";

const PLATFORMS = ["Instagram", "TikTok", "YouTube", "Pinterest", "Twitter", "Twitch"];

export function CreatorDialog({ stages, creator, trigger }: { stages: Stage[]; creator?: Creator; trigger?: "button" | "icon" }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const action = creator ? updateCreator.bind(null, creator.id) : createCreator;
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(action, {});
  useEffect(() => {
    if (state.ok) { setOpen(false); if (!creator && state.id) router.push(`/leads/${state.id}`); }
  }, [state, creator, router]);
  const fe = state.fieldErrors ?? {};
  return (
    <Dialog open={open} onOpenChange={setOpen} title={creator ? "Edit lead" : "New lead"}
      trigger={creator
        ? <Button variant="outlined" size="sm"><Pencil className="size-4" />Edit</Button>
        : <Button><Plus className="size-5" />New lead</Button>}>
      <ActionForm action={formAction} pending={pending} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Name *" error={fe.name} className="sm:col-span-2"><Input name="name" defaultValue={creator?.name} aria-invalid={!!fe.name} autoFocus /></Field>
        <Field label="Handle" error={fe.handle} hint="Without @"><Input name="handle" defaultValue={creator?.handle ?? ""} aria-invalid={!!fe.handle} placeholder="creator.name" /></Field>
        <Field label="Platform"><Select name="platform" defaultValue={creator?.platform ?? "Instagram"}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</Select></Field>
        <Field label="Followers" error={fe.followers}><Input name="followers" inputMode="numeric" defaultValue={creator?.followers ?? ""} aria-invalid={!!fe.followers} /></Field>
        <Field label="Engagement rate (%)" error={fe.engagement}><Input name="engagement" inputMode="decimal" defaultValue={creator?.engagement_rate != null ? +(creator.engagement_rate * 100).toFixed(2) : ""} aria-invalid={!!fe.engagement} /></Field>
        <Field label="Lead score" error={fe.lead_score}><Input name="lead_score" inputMode="decimal" defaultValue={creator?.lead_score ?? ""} aria-invalid={!!fe.lead_score} /></Field>
        <Field label="Niche"><Input name="niche" defaultValue={creator?.niche ?? ""} /></Field>
        <Field label="Email" error={fe.email}><Input name="email" type="email" defaultValue={creator?.email ?? ""} aria-invalid={!!fe.email} /></Field>
        <Field label="Source"><Input name="source_tool" defaultValue={creator?.source_tool ?? ""} placeholder="e.g. Instagram search" /></Field>
        {!creator && <Field label="Stage" className="sm:col-span-2"><Select name="stage_id" defaultValue={stages.find((s) => s.name === "Lead Found")?.id}>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>}
        <Field label="Profile URL" error={fe.profile_url} className="sm:col-span-2"><Input name="profile_url" type="url" defaultValue={creator?.profile_url ?? ""} aria-invalid={!!fe.profile_url} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea name="notes" defaultValue={creator?.notes ?? ""} /></Field>
        {creator && <Field label="Additional info" className="sm:col-span-2"><Textarea name="additional_info" defaultValue={creator?.additional_info ?? ""} /></Field>}
        <div className="sm:col-span-2"><FormError message={state.error} /></div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button>
          <SubmitButton pendingText="Saving…">{creator ? "Save" : "Add lead"}</SubmitButton>
        </div>
      </ActionForm>
    </Dialog>
  );
}
