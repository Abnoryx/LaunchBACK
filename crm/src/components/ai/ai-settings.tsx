"use client";
import { useActionState, useState, useTransition } from "react";
import { KeyRound } from "lucide-react";
import { Button, SubmitButton } from "@/components/ui/button";
import { Field, Input, Select, FormError } from "@/components/ui/field";
import { ActionForm } from "@/components/ui/action-form";
import { saveAiKey, removeAiKey, saveModel } from "@/app/(app)/ai/actions";
import type { ActionResult } from "@/lib/types";
import type { ModelOpt } from "@/lib/ai/openrouter";

/** Paste / replace / remove the OpenRouter key. The key is never sent back to the browser, only its last 4 characters. */
export function AiKeyForm({ hint }: { hint?: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveAiKey, {});
  const [clearing, startClear] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      {hint && (
        <p className="flex items-center gap-2 body-md">
          <KeyRound className="size-4 text-primary" />Key saved <span className="font-mono text-on-surface-variant">{hint}</span>
          <Button variant="text" size="sm" className="text-error" disabled={clearing} onClick={() => startClear(async () => { await removeAiKey(); })}>{clearing ? "Removing…" : "Remove key"}</Button>
        </p>
      )}
      <ActionForm key={state.ok ? "saved" : "edit"} action={action} pending={pending} className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <Field label={hint ? "Replace key" : "OpenRouter API key"} error={state.fieldErrors?.key} hint="Stored encrypted. It's never shown again." className="flex-1">
          <Input name="key" type="password" autoComplete="off" placeholder="sk-or-v1-…" aria-invalid={!!state.fieldErrors?.key} />
        </Field>
        <SubmitButton className="sm:mt-6" pendingText="Saving…">Save key</SubmitButton>
      </ActionForm>
      {state.ok && <p role="status" className="body-sm text-primary">Key saved.</p>}
      {state.error && !state.fieldErrors && <FormError message={state.error} />}
    </div>
  );
}

export function ModelPicker({ value, models }: { value: string; models: ModelOpt[] }) {
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const list = models.some((m) => m.id === value) ? models : [{ id: value, name: value, prompt: 0 }, ...models];
  return (
    <Field label="Model" hint={saved ? "Saved" : "Any OpenRouter model that supports tools. Price is per million input tokens."}>
      <Select defaultValue={value} disabled={pending} onChange={(e) => { const v = e.target.value; setSaved(false); start(async () => { const r = await saveModel(v); setSaved(!!r.ok); }); }}>
        {list.map((m) => <option key={m.id} value={m.id}>{m.name}{m.prompt ? ` · $${m.prompt.toFixed(2)}/M` : ""}</option>)}
      </Select>
    </Field>
  );
}
