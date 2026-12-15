"use client";
import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { ActivityList } from "@/components/activity/activity-list";
import type { Activity } from "@/lib/types";

export const POLL_MS = 15_000;
/** Right rail: newest activity, refreshed every 15 s while the tab is visible. */
export function LiveActivity({ initial, currency }: { initial: Activity[]; currency: string }) {
  const [items, setItems] = useState(initial);
  const [live, setLive] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    let stop = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/activity", { cache: "no-store" });
        if (r.ok && !stop) { setItems((await r.json()).items); setNow(Date.now()); }
      } catch { /* offline: keep last list */ }
    };
    const id = setInterval(tick, POLL_MS);
    return () => { stop = true; clearInterval(id); };
  }, [live]);
  return (
    <section aria-label="Live activity" className="rounded-xl bg-surface-low p-4">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="title-md flex-1">Live activity</h2>
        {live && <span className="relative flex size-2.5" aria-hidden><span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60 motion-reduce:hidden" /><span className="relative inline-flex size-2.5 rounded-full bg-primary" /></span>}
        <button type="button" onClick={() => setLive((l) => !l)} aria-pressed={live} className="state inline-flex items-center gap-1 rounded-full px-3 py-1 label-md text-on-surface-variant">
          {live ? <><Pause className="size-3.5" />Live</> : <><Play className="size-3.5" />Paused</>}
        </button>
      </div>
      <div aria-live="polite"><ActivityList items={items} currency={currency} empty="Nothing yet. New leads, DMs, sales and payments show up here." now={now} /></div>
    </section>
  );
}
