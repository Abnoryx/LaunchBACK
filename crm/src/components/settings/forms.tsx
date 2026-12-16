"use client";
import { useActionState, useState, useTransition } from "react";
import { ConfirmDelete } from "@/components/ui/confirm";
import { ArrowDown, ArrowUp, Check, Copy, Pencil, Plus, Trash2, KeyRound } from "lucide-react";
import { Button, IconButton, SubmitButton } from "@/components/ui/button";
import { Field, Input, Select, Textarea, FormError } from "@/components/ui/field";
import { ActionForm } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { StageChip } from "@/components/ui/chip";
import {
  saveSettings, saveStage, moveStage, deleteStage, addWhopEndpoint, saveWhopSecret, deleteWhopEndpoint,
  saveAirtable, removeAirtable, runAirtableImport, importCsv, type ImportResult,
  saveMakeUrl, removeMakeUrl, testMake, newMakeKey, removeMakeKey, saveWhopApiKey, removeWhopApiKey, checkWhopNow, saveTemplate, archiveTemplate, savePlans, newMcpKey, removeMcpKey,
  saveInstagram, newIgVerifyToken, removeInstagram, saveDmReplyStage,
} from "@/app/(app)/settings/actions";
import type { ActionResult, Stage } from "@/lib/types";
import type { Settings } from "@/lib/supabase/server";
import { timeAgo } from "@/lib/utils";
import { planText } from "@/lib/launch";
import { changePassword } from "@/app/(app)/settings/account-actions";

const Saved = ({ show, text = "Saved." }: { show?: boolean; text?: string }) => show ? <p role="status" className="body-sm text-primary">{text}</p> : null;

// ---------- business ----------
export function BusinessForm({ s, zones }: { s: Settings; zones: string[] }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveSettings, {});
  const fe = state.fieldErrors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="grid gap-4 sm:grid-cols-2">
      <Field label="Business name" error={fe.business_name} className="sm:col-span-2"><Input name="business_name" defaultValue={s.business_name} aria-invalid={!!fe.business_name} /></Field>
      <Field label="Currency" error={fe.currency} hint="3-letter code, e.g. USD, EUR, GBP"><Input name="currency" defaultValue={s.currency} maxLength={3} className="uppercase" aria-invalid={!!fe.currency} /></Field>
      <Field label="Timezone" error={fe.timezone} hint="Used for 'today', reminders and charts">
        <Select name="timezone" defaultValue={s.timezone} aria-invalid={!!fe.timezone}>{zones.map((z) => <option key={z}>{z}</option>)}</Select>
      </Field>
      <Field label="Default share %" error={fe.default_share_pct} hint="Your cut of net sales for new deals"><Input name="default_share_pct" inputMode="decimal" defaultValue={String(s.default_share_pct)} aria-invalid={!!fe.default_share_pct} /></Field>
      <Field label="Follow-up after (days)" error={fe.followup_days} hint="For stages with auto follow-up"><Input name="followup_days" inputMode="numeric" defaultValue={String(s.followup_days)} aria-invalid={!!fe.followup_days} /></Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton pendingText="Saving…">Save</SubmitButton>
        <Saved show={state.ok && !pending} />
        {state.error && !state.fieldErrors && <FormError message={state.error} />}
      </div>
    </ActionForm>
  );
}

// ---------- account ----------
export function PasswordForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(changePassword, {});
  const fe = state.fieldErrors ?? {};
  return (
    <ActionForm key={state.ok ? "done" : "edit"} action={action} pending={pending} className="grid gap-4 sm:grid-cols-2">
      <input type="text" name="username" autoComplete="username" defaultValue={email} hidden readOnly />
      <Field label="Current password" error={fe.current} className="sm:col-span-2"><Input name="current" type="password" autoComplete="current-password" aria-invalid={!!fe.current} /></Field>
      <Field label="New password" error={fe.next} hint="At least 10 characters"><Input name="next" type="password" autoComplete="new-password" aria-invalid={!!fe.next} /></Field>
      <Field label="New password again" error={fe.confirm}><Input name="confirm" type="password" autoComplete="new-password" aria-invalid={!!fe.confirm} /></Field>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton pendingText="Changing…">Change password</SubmitButton>
        <Saved show={state.ok && !pending} text="Password changed. Use it next time you sign in." />
        {state.error && !state.fieldErrors && <FormError message={state.error} />}
      </div>
    </ActionForm>
  );
}

// ---------- stages ----------
function StageDialog({ stage, trigger }: { stage?: Stage; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult, FormData>(async (p, f) => { const r = await saveStage(p, f); if (r.ok) setOpen(false); return r; }, {});
  const fe = state.fieldErrors ?? {};
  return (
    <Dialog open={open} onOpenChange={setOpen} title={stage ? "Edit stage" : "Add stage"} trigger={trigger}>
      <ActionForm action={action} pending={pending} className="flex flex-col gap-4">
        {stage && <input type="hidden" name="id" value={stage.id} />}
        <Field label="Name" error={fe.name}><Input name="name" defaultValue={stage?.name} autoFocus aria-invalid={!!fe.name} /></Field>
        <Field label="Type" error={fe.kind} hint="Won stages count as closed deals; lost stages drop out of the pipeline.">
          <Select name="kind" defaultValue={stage?.kind ?? "open"}><option value="open">Open</option><option value="won">Won</option><option value="lost">Lost</option></Select>
        </Field>
        <label className="flex items-center gap-3 body-md"><input type="checkbox" name="auto_followup" defaultChecked={stage?.auto_followup} className="size-5 accent-[var(--md-primary)]" />Add a follow-up reminder when a creator enters this stage</label>
        <FormError message={state.error && !state.fieldErrors ? state.error : null} />
        <div className="flex justify-end gap-2"><Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

export function StageList({ stages, counts }: { stages: Stage[]; counts: Record<string, number> }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const run = (f: () => Promise<ActionResult>) => start(async () => { const r = await f(); setErr(r.error ?? null); });
  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col" aria-busy={pending}>
        {stages.map((s, i) => (
          <li key={s.id} className="flex flex-wrap items-center gap-2 border-b border-outline-variant/60 py-2 last:border-0">
            <StageChip name={s.name} kind={s.kind} />
            <span className="body-sm text-on-surface-variant">{counts[s.id] ?? 0} creator{counts[s.id] === 1 ? "" : "s"}{s.auto_followup ? " · auto follow-up" : ""}</span>
            <span className="ml-auto flex items-center">
              <IconButton label={`Move ${s.name} up`} disabled={pending || i === 0} onClick={() => run(() => moveStage(s.id, -1))}><ArrowUp className="size-4" /></IconButton>
              <IconButton label={`Move ${s.name} down`} disabled={pending || i === stages.length - 1} onClick={() => run(() => moveStage(s.id, 1))}><ArrowDown className="size-4" /></IconButton>
              <StageDialog stage={s} trigger={<IconButton label={`Edit ${s.name}`}><Pencil className="size-4" /></IconButton>} />
              <IconButton label={`Delete ${s.name}`} disabled={pending} onClick={() => run(() => deleteStage(s.id))}><Trash2 className="size-4" /></IconButton>
            </span>
          </li>
        ))}
      </ol>
      <FormError message={err} />
      <div><StageDialog trigger={<Button variant="tonal" size="sm"><Plus className="size-4" />Add stage</Button>} /></div>
    </div>
  );
}

// ---------- launch plan + onboarding ----------
export function PlansForm({ s }: { s: Settings }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(savePlans, {});
  const fe = state.fieldErrors ?? {};
  return (
    <ActionForm action={action} pending={pending} className="flex flex-col gap-4">
      <Field label="Launch plan" error={fe.launch_plan} hint="One step per line as day | step. Day 0 is launch day, -3 is three days before. Moving a deal to Pre-launch adds these as follow-ups.">
        <Textarea name="launch_plan" rows={10} defaultValue={planText(s.launch_plan ?? [])} className="font-mono text-xs" aria-invalid={!!fe.launch_plan} />
      </Field>
      <Field label="Onboarding checklist" error={fe.onboarding_plan} hint="One item per line. Every new deal gets this checklist.">
        <Textarea name="onboarding_plan" rows={6} defaultValue={(s.onboarding_plan ?? []).join("\n")} aria-invalid={!!fe.onboarding_plan} />
      </Field>
      <div className="flex items-center gap-3"><SubmitButton pendingText="Saving…">Save plans</SubmitButton><Saved show={state.ok && !pending} />{state.error && !state.fieldErrors && <FormError message={state.error} />}</div>
    </ActionForm>
  );
}

// ---------- openers ----------
export type Opener = { id: string; name: string; audience: string | null; body: string; archived: boolean };
function OpenerDialog({ t, trigger }: { t?: Opener; trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ActionResult, FormData>(async (p, f) => { const r = await saveTemplate(p, f); if (r.ok) setOpen(false); return r; }, {});
  const fe = state.fieldErrors ?? {};
  return (
    <Dialog open={open} onOpenChange={setOpen} title={t ? "Edit opener" : "Add opener"} trigger={trigger}>
      <ActionForm action={action} pending={pending} className="flex flex-col gap-4">
        {t && <input type="hidden" name="id" value={t.id} />}
        <Field label="Name" error={fe.name}><Input name="name" defaultValue={t?.name} placeholder="e.g. Female fitness v2" aria-invalid={!!fe.name} /></Field>
        <Field label="For (optional)" error={fe.audience} hint="Who it's written for, e.g. male, female, student"><Input name="audience" defaultValue={t?.audience ?? ""} aria-invalid={!!fe.audience} /></Field>
        <Field label="Message" error={fe.body}><Textarea name="body" rows={5} defaultValue={t?.body ?? ""} aria-invalid={!!fe.body} /></Field>
        <FormError message={state.error && !state.fieldErrors ? state.error : null} />
        <div className="flex justify-end gap-2"><Button type="button" variant="text" onClick={() => setOpen(false)}>Cancel</Button><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
      </ActionForm>
    </Dialog>
  );
}

export function Openers({ list }: { list: Opener[] }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      {list.length === 0 && <p className="body-md text-on-surface-variant">No openers yet. Add the DMs you send first, then pick one when you log a DM to see which gets replies.</p>}
      <ul className="flex flex-col">
        {list.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center gap-2 border-b border-outline-variant/60 py-2 last:border-0">
            <span className={t.archived ? "body-md text-on-surface-variant line-through" : "body-md"}>{t.name}</span>
            {t.audience && <span className="body-sm text-on-surface-variant">· {t.audience}</span>}
            <span className="ml-auto flex items-center gap-1">
              <OpenerDialog t={t} trigger={<IconButton label={`Edit ${t.name}`}><Pencil className="size-4" /></IconButton>} />
              <Button size="sm" variant="text" disabled={pending} onClick={() => start(async () => { const r = await archiveTemplate(t.id, !t.archived); setErr(r.error ?? null); })}>{t.archived ? "Use again" : "Retire"}</Button>
            </span>
          </li>
        ))}
      </ul>
      <FormError message={err} />
      <div><OpenerDialog trigger={<Button variant="tonal" size="sm"><Plus className="size-4" />Add opener</Button>} /></div>
    </div>
  );
}

// ---------- Whop ----------
export type EndpointRow = { id: string; label: string; has_secret: boolean; last_event_at: string | null; creator: string; url: string; has_api_key: boolean; last_check_at: string | null; last_check_note: string | null };

function CopyUrl({ url, label }: { url: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="flex min-w-0 items-center gap-1">
      <code className="min-w-0 flex-1 truncate rounded-sm bg-surface-highest px-2 py-1 font-mono text-xs">{url}</code>
      <IconButton label={label ?? (url.startsWith("lbk_") ? "Copy key" : url.startsWith("lbv_") ? "Copy verify token" : "Copy webhook URL")} onClick={() => { navigator.clipboard?.writeText(url).then(() => setDone(true), () => setDone(false)); }}>{done ? <Check className="size-4 text-primary" /> : <Copy className="size-4" />}</IconButton>
    </span>
  );
}

function SecretForm({ id, has }: { id: string; has: boolean }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveWhopSecret, {});
  return (
    <ActionForm key={state.ok ? "ok" : "edit"} action={action} pending={pending} className="flex flex-col gap-2 sm:flex-row sm:items-start">
      <input type="hidden" name="id" value={id} />
      <Field label={has ? "Replace signing secret" : "Signing secret"} error={state.fieldErrors?.secret} className="flex-1">
        <Input name="secret" type="password" autoComplete="off" placeholder="ws_…" aria-invalid={!!state.fieldErrors?.secret} />
      </Field>
      <SubmitButton variant="tonal" className="sm:mt-6" pendingText="Saving…">Save secret</SubmitButton>
      {state.error && !state.fieldErrors && <FormError message={state.error} />}
    </ActionForm>
  );
}

function WhopCheck({ r }: { r: EndpointRow }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveWhopApiKey, {});
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  return (
    <div className="flex flex-col gap-2 border-t border-outline-variant/60 pt-3">
      <p className="label-lg">Nightly check</p>
      <p className="body-sm text-on-surface-variant">Optional. With a read-only API key (Whop → Developer → API keys, permission payment:basic:read), launchback re-reads this store&apos;s payments every night and adds or fixes any sale a webhook missed. The first check also loads past sales.</p>
      {r.has_api_key ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="body-sm text-primary">Key saved{r.last_check_at ? ` · last check ${timeAgo(r.last_check_at)}` : " · not checked yet"}</span>
          <Button size="sm" variant="tonal" disabled={busy} onClick={() => start(async () => { const x = await checkWhopNow(r.id); setMsg(x.error ? { err: x.error } : { ok: x.note }); })}>{busy ? "Checking…" : "Check now"}</Button>
          <Button size="sm" variant="text" disabled={busy} onClick={() => start(async () => { const x = await removeWhopApiKey(r.id); setMsg(x.error ? { err: x.error } : {}); })}>Remove key</Button>
        </div>
      ) : null}
      {(msg.ok ?? r.last_check_note) && !msg.err && <p role="status" className="body-sm text-on-surface-variant">{msg.ok ?? r.last_check_note}</p>}
      <FormError message={msg.err} />
      <ActionForm key={state.ok ? "ok" : "edit"} action={action} pending={pending} className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <input type="hidden" name="id" value={r.id} />
        <Field label={r.has_api_key ? "Replace API key" : "Read-only API key"} error={state.fieldErrors?.api_key} className="flex-1">
          <Input name="api_key" type="password" autoComplete="off" aria-invalid={!!state.fieldErrors?.api_key} />
        </Field>
        <SubmitButton variant="tonal" className="sm:mt-6" pendingText="Saving…">Save key</SubmitButton>
        {state.error && !state.fieldErrors && <FormError message={state.error} />}
      </ActionForm>
    </div>
  );
}

export function WhopEndpoints({ rows, creators }: { rows: EndpointRow[]; creators: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(addWhopEndpoint, {});
  return (
    <div className="flex flex-col gap-4">
      {rows.length === 0 && <p className="body-md text-on-surface-variant">No webhooks yet. Add one per creator whose Whop store you track.</p>}
      {rows.map((r) => (
        <section key={r.id} aria-label={`Webhook ${r.label} for ${r.creator}`} className="flex flex-col gap-3 rounded-lg border border-outline-variant p-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="label-lg">{r.creator} · {r.label}</p>
            <span className={r.has_secret ? "body-sm text-primary" : "body-sm text-error"}>{r.has_secret ? (r.last_event_at ? `Last event ${timeAgo(r.last_event_at)}` : "Ready, no events yet") : "Needs its secret"}</span>
            <span className="ml-auto"><ConfirmDelete label={`Delete webhook for ${r.creator}`} title={`Delete the ${r.label} webhook for ${r.creator}?`} body="Whop events sent to it will be rejected." run={() => deleteWhopEndpoint(r.id)} /></span>
          </div>
          <CopyUrl url={r.url} />
          <SecretForm id={r.id} has={r.has_secret} />
          <WhopCheck r={r} />
        </section>
      ))}
      {creators.length ? (
        <ActionForm key={state.id ?? "new"} action={action} pending={pending} className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <Field label="Creator" error={state.fieldErrors?.creator_id} className="flex-1">
            <Select name="creator_id" defaultValue="" aria-invalid={!!state.fieldErrors?.creator_id}><option value="">Pick a creator…</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </Field>
          <Field label="Label" error={state.fieldErrors?.label} className="sm:w-40"><Input name="label" placeholder="Whop" /></Field>
          <SubmitButton variant="tonal" className="sm:mt-6" pendingText="Adding…"><Plus className="size-4" />Add webhook</SubmitButton>
        </ActionForm>
      ) : <p className="body-md text-on-surface-variant">Add a creator first, then connect their Whop store here.</p>}
      {state.error && !state.fieldErrors && <FormError message={state.error} />}
    </div>
  );
}

// ---------- import ----------
function Summary({ r }: { r: ImportResult }) {
  if (r.error) return <FormError message={r.error} />;
  if (!r.summary) return null;
  const s = r.summary;
  return (
    <div role="status" className="flex flex-col gap-1 rounded-lg bg-secondary-container px-4 py-3 body-md text-on-secondary-container">
      <p className="font-semibold">Import done: {s.created} new, {s.updated} updated{s.skipped ? `, ${s.skipped} skipped (no name)` : ""}{s.removed ? `, ${s.removed} removed (deleted in Airtable)` : ""}.</p>
      {s.tables && <p className="body-sm">{Object.entries(s.tables).map(([t, n]) => `${t}: ${n}`).join(" · ")}</p>}
      {s.unknownStages.length > 0 && <p className="body-sm">Stages not in your pipeline, put in Lead Found: {s.unknownStages.join(", ")}</p>}
      {s.warnings.map((w) => <p key={w} className="body-sm text-error">{w}</p>)}
    </div>
  );
}

export function AirtableForm({ hint, baseId }: { hint?: string; baseId: string | null }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveAirtable, {});
  const [res, setRes] = useState<ImportResult>({});
  const [busy, start] = useTransition();
  const connected = !!hint && !!baseId;
  return (
    <div className="flex flex-col gap-4">
      {connected && (
        <div className="flex flex-wrap items-center gap-2 body-md">
          <KeyRound className="size-4 text-primary" />Connected to <span className="font-mono">{baseId}</span> · token <span className="font-mono text-on-surface-variant">{hint}</span>
          <Button variant="text" size="sm" className="text-error" disabled={busy} onClick={() => start(async () => { await removeAirtable(); setRes({}); })}>Disconnect</Button>
        </div>
      )}
      <ActionForm key={state.ok ? "ok" : "edit"} action={action} pending={pending} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <Field label={hint ? "Replace token (optional)" : "Personal access token"} error={state.fieldErrors?.pat} hint="Scopes: data.records:read and data.records:write (sync writes your edits back), this base only">
          <Input name="pat" type="password" autoComplete="off" placeholder="pat…" aria-invalid={!!state.fieldErrors?.pat} />
        </Field>
        <Field label="Base ID or URL" error={state.fieldErrors?.base_id}><Input name="base_id" defaultValue={baseId ?? ""} placeholder="app…" aria-invalid={!!state.fieldErrors?.base_id} /></Field>
        <SubmitButton variant={connected ? "tonal" : "filled"} className="sm:mt-6" pendingText="Saving…">Save</SubmitButton>
      </ActionForm>
      <Saved show={state.ok && !pending} text="Airtable saved." />
      {state.error && !state.fieldErrors && <FormError message={state.error} />}
      {connected && (
        <div className="flex flex-col gap-3">
          <div><Button disabled={busy} aria-busy={busy} onClick={() => start(async () => setRes(await runAirtableImport()))}>{busy ? "Syncing…" : "Sync now"}</Button></div>
          <p className="body-sm text-on-surface-variant">Airtable is the source of truth: leads match Qualified Leads, Manual Check and Disqualified &amp; Rejected, stages included. Changes sync when you open a lead screen and fully once a day; edits made here are written back to Airtable. Leads deleted in Airtable are removed here unless they have deals or payments.</p>
          <Summary r={res} />
        </div>
      )}
    </div>
  );
}

export function CsvImport({ tables }: { tables: readonly string[] }) {
  const [state, action, pending] = useActionState<ImportResult, FormData>(async (p, f) => {
    const file = f.get("file"); // check size here too, so a huge file never gets uploaded
    if (file instanceof File && file.size > 5 * 1024 * 1024) return { error: "That file is over 5 MB.", fieldErrors: { file: "Max 5 MB" } };
    return importCsv(p, f);
  }, {});
  const fe = state.fieldErrors ?? {};
  return (
    <div className="flex flex-col gap-3">
      <ActionForm action={action} pending={pending} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <Field label="CSV file" error={fe.file} hint="Max 5 MB"><Input name="file" type="file" accept=".csv,text/csv" className="py-2.5" aria-invalid={!!fe.file} /></Field>
        <Field label="Exported from" error={fe.table}>
          <Select name="table" defaultValue="" aria-invalid={!!fe.table}><option value="">Pick a table…</option>{tables.map((t) => <option key={t}>{t}</option>)}</Select>
        </Field>
        <SubmitButton variant="tonal" className="sm:mt-6" pendingText="Importing…">Import CSV</SubmitButton>
      </ActionForm>
      {!state.fieldErrors && <Summary r={state} />}
    </div>
  );
}

// ---------- Make.com ----------
export function MakeOut({ hint }: { hint?: string }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveMakeUrl, {});
  const [busy, start] = useTransition();
  const [test, setTest] = useState<ActionResult>({});
  return (
    <div className="flex flex-col gap-3">
      {hint && (
        <div className="flex flex-wrap items-center gap-2 body-md">
          <KeyRound className="size-4 text-primary" />Sending to your Make webhook <span className="font-mono text-on-surface-variant">{hint}</span>
          <Button variant="tonal" size="sm" disabled={busy} onClick={() => start(async () => setTest(await testMake()))}>{busy ? "Sending…" : "Send test event"}</Button>
          <Button variant="text" size="sm" className="text-error" disabled={busy} onClick={() => start(async () => { await removeMakeUrl(); setTest({}); })}>Stop sending</Button>
        </div>
      )}
      {test.ok && <p role="status" className="body-sm text-primary">Test event sent. Check the scenario in Make.</p>}
      <FormError message={test.error} />
      <ActionForm key={state.ok ? "ok" : "edit"} action={action} pending={pending} className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <Field label={hint ? "Replace webhook address" : "Make webhook address"} error={state.fieldErrors?.url} className="flex-1">
          <Input name="url" type="url" autoComplete="off" placeholder="https://hook.eu2.make.com/…" aria-invalid={!!state.fieldErrors?.url} />
        </Field>
        <SubmitButton variant="tonal" className="sm:mt-6" pendingText="Saving…">Save</SubmitButton>
      </ActionForm>
    </div>
  );
}

export function MakeIn({ hint, url }: { hint?: string; url: string }) {
  const [busy, start] = useTransition();
  const [key, setKey] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <CopyUrl url={url} label="Copy Make address" />
      {key ? (
        <div role="status" className="flex flex-col gap-1 rounded-lg bg-secondary-container px-4 py-3 text-on-secondary-container">
          <p className="body-md font-semibold">Your key. Copy it now, it won&apos;t be shown again.</p>
          <CopyUrl url={key} />
        </div>
      ) : hint ? <p className="flex items-center gap-2 body-md"><KeyRound className="size-4 text-primary" />Key set <span className="font-mono text-on-surface-variant">{hint}</span></p> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="tonal" size="sm" disabled={busy} onClick={() => start(async () => { const r = await newMakeKey(); setKey(r.key ?? null); })}>{hint ? "Make a new key" : "Create key"}</Button>
        {hint && <Button variant="text" size="sm" className="text-error" disabled={busy} onClick={() => start(async () => { await removeMakeKey(); setKey(null); })}>Turn off</Button>}
      </div>
      <p className="body-sm text-on-surface-variant">In Make, add an HTTP &quot;Make a request&quot; step: POST to the address above, header <code>x-launchback-key</code> = your key, JSON body with the same field names as your Airtable table (Creator Name, Handle, Followers, Lead Stage…). Leads are matched like the import, so nothing is duplicated.</p>
    </div>
  );
}

// ---------- Claude (MCP) ----------
export function McpKey({ hint, url }: { hint?: string; url: string }) {
  const [busy, start] = useTransition();
  const [key, setKey] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <CopyUrl url={url} label="Copy connector address" />
      {key ? (
        <div role="status" className="flex flex-col gap-1 rounded-lg bg-secondary-container px-4 py-3 text-on-secondary-container">
          <p className="body-md font-semibold">Your key. Copy it now, it won&apos;t be shown again.</p>
          <CopyUrl url={key} />
        </div>
      ) : hint ? <p className="flex items-center gap-2 body-md"><KeyRound className="size-4 text-primary" />Key set <span className="font-mono text-on-surface-variant">{hint}</span></p> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="tonal" size="sm" disabled={busy} onClick={() => start(async () => { const r = await newMcpKey(); setKey(r.key ?? null); })}>{hint ? "Make a new key" : "Create key"}</Button>
        {hint && <Button variant="text" size="sm" className="text-error" disabled={busy} onClick={() => start(async () => { await removeMcpKey(); setKey(null); })}>Turn off</Button>}
      </div>
      <p className="body-sm text-on-surface-variant">In Claude, add a custom connector with the address above and send the key as <code>Authorization: Bearer &lt;key&gt;</code>. Claude can then read your leads, deals and money, and add follow-ups or notes after you confirm. It can&apos;t move stages, delete or send anything.</p>
    </div>
  );
}

// ---------- Instagram DMs ----------
export function InstagramSettings({ hints, url, stages, replyStage }: { hints: { secret?: string; verify?: string; token?: string }; url: string; stages: Stage[]; replyStage: string | null }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveInstagram, {});
  const [stageState, stageAction, stagePending] = useActionState<ActionResult, FormData>(saveDmReplyStage, {});
  const [busy, start] = useTransition();
  const [key, setKey] = useState<string | null>(null);
  const set = (label: string, hint?: string) => <li className="flex items-center gap-2 body-md"><KeyRound className={hint ? "size-4 text-primary" : "size-4 text-on-surface-variant/50"} />{label}{hint ? <span className="font-mono text-on-surface-variant">{hint}</span> : <span className="text-on-surface-variant">not set</span>}</li>;
  return (
    <div className="flex flex-col gap-4">
      <ol className="body-sm list-decimal pl-5 text-on-surface-variant">
        <li>In your Meta app: Instagram → API setup with Instagram login. Your Instagram must be a Business or Creator account.</li>
        <li>Create a verify token below. In Meta&apos;s webhook setup, paste the callback URL and that token, then subscribe to <code>messages</code>.</li>
        <li>Paste the app secret and a generated access token here and save.</li>
      </ol>
      <section aria-label="Webhook" className="flex flex-col gap-2">
        <h3 className="label-lg">Callback URL</h3>
        <CopyUrl url={url} label="Copy callback URL" />
        {key && (
          <div role="status" className="flex flex-col gap-1 rounded-lg bg-secondary-container px-4 py-3 text-on-secondary-container">
            <p className="body-md font-semibold">Your verify token. Copy it now, it won&apos;t be shown again.</p>
            <CopyUrl url={key} />
          </div>
        )}
        <div><Button variant="tonal" size="sm" disabled={busy} onClick={() => start(async () => { const r = await newIgVerifyToken(); setKey(r.key ?? null); })}>{hints.verify ? "Make a new verify token" : "Create verify token"}</Button></div>
      </section>
      <ul aria-label="Instagram keys" className="flex flex-col gap-1">{set("Verify token", hints.verify)}{set("App secret", hints.secret)}{set("Access token", hints.token)}</ul>
      <Saved show={state.ok} />
      <FormError message={state.error} />
      <ActionForm key={state.ok ? "ok" : "edit"} action={action} pending={pending} className="flex flex-col gap-3">
        <Field label={hints.secret ? "Replace app secret" : "App secret"} error={state.fieldErrors?.app_secret}>
          <Input name="app_secret" type="password" autoComplete="off" aria-invalid={!!state.fieldErrors?.app_secret} />
        </Field>
        <Field label={hints.token ? "Replace access token" : "Access token"} error={state.fieldErrors?.access_token}>
          <Input name="access_token" type="password" autoComplete="off" aria-invalid={!!state.fieldErrors?.access_token} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <SubmitButton variant="tonal" pendingText="Checking…">Save Instagram keys</SubmitButton>
          {(hints.secret || hints.token || hints.verify) && <Button type="button" variant="text" className="text-error" disabled={busy} onClick={() => start(async () => { await removeInstagram(); setKey(null); })}>Disconnect</Button>}
        </div>
      </ActionForm>
      <section aria-label="When a lead replies" className="flex flex-col gap-2 border-t border-outline-variant pt-4">
        <h3 className="label-lg">When a lead replies</h3>
        <p className="body-sm text-on-surface-variant">Every DM logs on the lead and updates Last contacted. You can also move the lead forward when they reply.</p>
        <Saved show={stageState.ok} />
        <FormError message={stageState.error} />
        <ActionForm action={stageAction} pending={stagePending} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <Field label="Move them to" className="flex-1">
            <Select name="stage_id" defaultValue={replyStage ?? ""}>
              <option value="">Don&apos;t move them</option>
              {stages.filter((s) => s.kind === "open").map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <SubmitButton variant="tonal" pendingText="Saving…">Save</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
