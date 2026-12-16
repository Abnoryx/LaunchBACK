"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea, FormError } from "@/components/ui/field";
import { BASE_FIELDS } from "@/lib/forms-public";

const newToken = () => { const b = new Uint8Array(24); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };

/** The visitor's form: answers are kept in this browser and saved to launchback as they type, so nothing is lost. */
export function PublicForm({ formId, questions }: { formId: string; questions: string[] }) {
  const key = `lb-form-${formId}`;
  const [token, setToken] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"" | "saving" | "saved" | "sending" | "done">("");
  const [err, setErr] = useState<string | null>(null);
  const [fe, setFe] = useState<Record<string, string>>({});
  const honey = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as { token: string; answers: Record<string, string>; done?: boolean } | null;
      if (saved?.done) { setStatus("done"); return; }
      setToken(saved?.token ?? newToken()); setAnswers(saved?.answers ?? {});
    } catch { setToken(newToken()); }
  }, [key]);

  const post = (a: Record<string, string>, finish: boolean) => fetch(`/api/forms/${formId}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, answers: a, finish, website: honey.current?.value ?? "", src: (() => { const q = new URLSearchParams(window.location.search); return q.get("src") ?? q.get("utm_source") ?? undefined; })() }) });
  const change = (k: string, v: string) => {
    const a = { ...answers, [k]: v }; setAnswers(a); setFe({ ...fe, [k]: "" });
    localStorage.setItem(key, JSON.stringify({ token, answers: a }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => { setStatus("saving"); const r = await post(a, false).catch(() => null); setStatus(r?.ok ? "saved" : ""); }, 800);
  };
  const send = async () => {
    if (timer.current) clearTimeout(timer.current);
    setStatus("sending"); setErr(null);
    const r = await post(answers, true).catch(() => null);
    const body = r ? await r.json().catch(() => ({})) : { error: "Couldn't reach the server. Your answers are saved here; try again." };
    if (r?.ok || r?.status === 409) { localStorage.setItem(key, JSON.stringify({ done: true })); setStatus("done"); return; }
    setStatus(""); setErr(body.error ?? "Couldn't send. Try again."); setFe(body.fieldErrors ?? {});
  };

  if (status === "done") return <p role="status" className="rounded-xl bg-secondary-container p-5 body-lg text-on-secondary-container">Thanks! Your answers were sent. We&apos;ll DM you on Instagram.</p>;
  if (!token) return null;
  return (
    <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); void send(); }}>
      {BASE_FIELDS.map((f) => (
        <Field key={f.key} label={`${f.label}${f.required ? " *" : ""}`} error={fe[f.key]}>
          <Input value={answers[f.key] ?? ""} maxLength={f.max} onChange={(e) => change(f.key, e.target.value)} aria-invalid={!!fe[f.key]}
            type={f.key === "email" ? "email" : "text"} inputMode={f.key === "followers" ? "numeric" : undefined} autoComplete={f.key === "name" ? "name" : f.key === "email" ? "email" : "off"} />
        </Field>
      ))}
      {questions.map((q, i) => (
        <Field key={i} label={q}><Textarea value={answers[`q${i}`] ?? ""} maxLength={2000} onChange={(e) => change(`q${i}`, e.target.value)} /></Field>
      ))}
      <input ref={honey} name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      <FormError message={err} />
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Send"}</Button>
        <span role="status" className="body-sm text-on-surface-variant">{status === "saving" ? "Saving…" : status === "saved" ? "Saved. You can come back later and finish." : ""}</span>
      </div>
    </form>
  );
}
