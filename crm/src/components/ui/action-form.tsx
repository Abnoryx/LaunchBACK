"use client";
import { createContext, startTransition, useContext } from "react";
const PendingCtx = createContext(false);
export const useActionPending = () => useContext(PendingCtx);
/** Form that submits to a useActionState action WITHOUT React 19's automatic field reset, so input survives validation errors. */
export function ActionForm({ action, pending = false, children, ...p }: Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & { action: (f: FormData) => void; pending?: boolean }) {
  return (
    <PendingCtx.Provider value={pending}>
      <form {...p} noValidate aria-busy={pending} onSubmit={(e) => { e.preventDefault(); if (pending) return; const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
        {children}
      </form>
    </PendingCtx.Provider>
  );
}
