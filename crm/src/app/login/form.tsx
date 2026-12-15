"use client";
import { ActionForm } from "@/components/ui/action-form";
import { useActionState } from "react";
import { signIn } from "./actions";
import { Field, Input, FormError } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/button";
export function LoginForm({ next = "/" }: { next?: string }) {
  const [state, action, pending] = useActionState(signIn, {});
  return (
    <ActionForm action={action} pending={pending} className="flex flex-col gap-4">
      <input type="hidden" name="next" value={next} />
      <Field label="Email"><Input name="email" type="email" autoComplete="email" required /></Field>
      <Field label="Password"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      <FormError message={state.error} />
      <SubmitButton size="lg" pendingText="Signing in…">Sign in</SubmitButton>
    </ActionForm>
  );
}
