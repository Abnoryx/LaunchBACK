"use client";
import { createContext, startTransition, useContext, useEffect, useRef } from "react";
const PendingCtx = createContext(false);
export const useActionPending = () => useContext(PendingCtx);
/** Form that submits to a useActionState action WITHOUT React 19's automatic field reset, so input survives validation errors. */
export function ActionForm({ action, pending = false, children, ...p }: Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & { action: (f: FormData) => void; pending?: boolean }) {
  // A second click or Enter can arrive before React has re-rendered with pending=true, so remember the
  // submit here too and let the next one through only once this one has finished.
  const busy = useRef(false);
  const seenPending = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (pending) seenPending.current = true;
    else if (seenPending.current) {
      busy.current = false; seenPending.current = false;
      // the save answered: show its errors (fresh or the same as before) again
      formRef.current?.querySelectorAll("[data-edited]").forEach((l) => l.removeAttribute("data-edited"));
    }
  }, [pending]);
  return (
    <PendingCtx.Provider value={pending}>
      <form {...p} ref={formRef} noValidate aria-busy={pending} onInput={(e) => {
        // an error stops showing once you change that field (globals.css hides it under data-edited)
        (e.target as HTMLElement).closest("label")?.setAttribute("data-edited", "");
        p.onInput?.(e);
      }} onSubmit={(e) => {
        e.preventDefault();
        if (pending || busy.current) return;
        busy.current = true;
        // safety net: never stay locked if a pending render was somehow missed
        setTimeout(() => { if (!seenPending.current) busy.current = false; }, 4000);
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}>
        {children}
      </form>
    </PendingCtx.Provider>
  );
}
