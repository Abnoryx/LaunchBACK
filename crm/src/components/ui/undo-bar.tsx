"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Undo = { text: string; undo: () => Promise<unknown> };
const EVENT = "lb-undo";

/** Show "<text> · Undo" for a few seconds. Works even after the row that asked is gone from the page. */
export function offerUndo(u: Undo) { window.dispatchEvent(new CustomEvent<Undo>(EVENT, { detail: u })); }

/** One bar for the whole app (mounted in the app layout). */
export function UndoBar() {
  const [u, setU] = useState<Undo | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const router = useRouter();
  useEffect(() => {
    const on = (e: Event) => { setU((e as CustomEvent<Undo>).detail); clearTimeout(timer.current); timer.current = setTimeout(() => setU(null), 7000); };
    window.addEventListener(EVENT, on);
    return () => { window.removeEventListener(EVENT, on); clearTimeout(timer.current); };
  }, []);
  if (!u) return null;
  return (
    <div role="status" className="float-in fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md items-center gap-3 rounded-lg bg-inverse-surface px-4 py-3 text-inverse-on-surface shadow-lg lg:bottom-6">
      <span className="body-md min-w-0 flex-1 truncate">{u.text}</span>
      <button className="label-lg text-inverse-primary" disabled={busy}
        onClick={async () => { setBusy(true); try { await u.undo(); } finally { setBusy(false); setU(null); router.refresh(); } }}>Undo</button>
    </div>
  );
}
