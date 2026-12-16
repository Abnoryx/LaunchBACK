"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ImageUp, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, FormError } from "@/components/ui/field";
import { readDm, applyDm, type ReadResult } from "@/app/(app)/share/actions";

type Opt = { id: string; name: string; handle: string | null };
type StageOpt = { id: string; name: string };

/** Shrink to at most 1600px on the long side, JPEG: keeps the upload small and the text readable. */
async function toDataUrl(blob: Blob): Promise<string> {
  const img = await createImageBitmap(blob);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

const STAGE_FOR: Record<string, string> = { interested: "interested", not_interested: "not interested" };

export function ShareInbox({ creators, stages, shared }: { creators: Opt[]; stages: StageOpt[]; shared: boolean }) {
  const [img, setImg] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [res, setRes] = useState<ReadResult | null>(null);
  const [done, setDone] = useState<{ id: string; name: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({ creatorId: "", lastFrom: "me" as "me" | "them", summary: "", stageId: "", days: "" });
  const [pending, start] = useTransition();

  const read = (dataUrl: string, t = text) => start(async () => {
    setErr(null); setRes(null); setDone(null);
    const r = await readDm(dataUrl, t || undefined);
    setRes(r);
    if (r.reading) {
      const want = STAGE_FOR[r.reading.interest];
      setForm({ creatorId: r.match?.id ?? "", lastFrom: r.reading.last_from, summary: r.reading.summary, stageId: (want && stages.find((s) => s.name.toLowerCase() === want)?.id) || "", days: r.reading.follow_up_days ? String(r.reading.follow_up_days) : "" });
    }
  });

  useEffect(() => {
    if (!shared || !("caches" in window)) return;
    (async () => {
      const cache = await caches.open("share-inbox");
      const [i, t] = await Promise.all([cache.match("/share-inbox/image"), cache.match("/share-inbox/text")]);
      const sharedText = t ? await t.text() : "";
      await Promise.all([cache.delete("/share-inbox/image"), cache.delete("/share-inbox/text")]); // don't keep the creator's messages
      setText(sharedText);
      if (i) { const d = await toDataUrl(await i.blob()); setImg(d); read(d, sharedText); }
    })().catch(() => setErr("Couldn't open the shared picture. Pick it below instead."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shared]);

  const pick = async (f: File | undefined) => { if (!f) return; try { const d = await toDataUrl(f); setImg(d); read(d); } catch { setErr("That file isn't a picture launchback can open."); } };
  const save = () => start(async () => {
    const r = await applyDm({ creatorId: form.creatorId, lastFrom: form.lastFrom, summary: form.summary, stageId: form.stageId || null, followUpDays: form.days ? Number(form.days) : null });
    if (r.error) { setErr(r.error); return; }
    setErr(null); setDone({ id: form.creatorId, name: creators.find((c) => c.id === form.creatorId)?.name ?? "the lead" }); setRes(null); setImg(null);
  });

  return (
    <div className="flex flex-col gap-4">
      {done && <p role="status" className="rounded-lg bg-secondary-container px-4 py-3 body-md text-on-secondary-container">Logged on <Link className="font-semibold underline" href={`/leads/${done.id}`}>{done.name}</Link>. Share the next one whenever you like.</p>}
      <label className="state flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-outline-variant p-6 text-center">
        <ImageUp className="size-7 text-primary" />
        <span className="title-md">Pick a DM screenshot</span>
        <span className="body-sm text-on-surface-variant">On Android you can also share it straight from Instagram or Photos to launchback once the app is installed.</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="DM screenshot" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {/* eslint-disable-next-line @next/next/no-img-element -- a local data: URL, nothing to optimise */}
      {img && <img src={img} alt="The screenshot being read" className="max-h-72 self-center rounded-lg border border-outline-variant object-contain" />}
      {pending && !res && <p role="status" className="body-md text-on-surface-variant"><Sparkles className="mr-1 inline size-4" />Reading the conversation…</p>}
      <FormError message={err ?? res?.error ?? null} />
      {res?.reading && (
        <div className="flex flex-col gap-3 rounded-xl bg-surface-low p-4">
          <p className="body-sm text-on-surface-variant">Check what the AI read, then save. The screenshot isn&apos;t kept, only the short summary.{res.reading.handle && !res.match ? ` No lead has the handle @${res.reading.handle} yet.` : ""}</p>
          <Field label="Lead"><Select value={form.creatorId} onChange={(e) => setForm({ ...form, creatorId: e.target.value })}><option value="">Choose…</option>{creators.map((c) => <option key={c.id} value={c.id}>{c.name}{c.handle ? ` (@${c.handle})` : ""}</option>)}</Select></Field>
          <fieldset className="flex gap-4 body-md"><legend className="label-md mb-1 text-on-surface-variant">Last message was from</legend>
            <label className="flex items-center gap-2"><input type="radio" checked={form.lastFrom === "me"} onChange={() => setForm({ ...form, lastFrom: "me" })} className="size-4 accent-[var(--md-primary)]" />Me</label>
            <label className="flex items-center gap-2"><input type="radio" checked={form.lastFrom === "them"} onChange={() => setForm({ ...form, lastFrom: "them" })} className="size-4 accent-[var(--md-primary)]" />Them</label>
          </fieldset>
          <Field label="Summary"><Textarea value={form.summary} maxLength={200} onChange={(e) => setForm({ ...form, summary: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Move to stage (optional)"><Select value={form.stageId} onChange={(e) => setForm({ ...form, stageId: e.target.value })}><option value="">Leave as it is</option>{stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
            <Field label="Follow up in (days, optional)"><Input inputMode="numeric" value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value.replace(/\D/g, "").slice(0, 2) })} /></Field>
          </div>
          <div className="flex justify-end"><Button disabled={pending || !form.creatorId} onClick={save}>{pending ? "Saving…" : "Save to lead"}</Button></div>
        </div>
      )}
    </div>
  );
}
