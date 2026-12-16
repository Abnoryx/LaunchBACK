"use client";
import { useEffect, useRef } from "react";

/** Put inside a GET filter form: changing one of its dropdowns applies the filter right away (Enter still works for search). */
export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const on = (e: Event) => { if ((e.target as HTMLElement).tagName === "SELECT") form.requestSubmit(); };
    form.addEventListener("change", on);
    return () => form.removeEventListener("change", on);
  }, []);
  return <span ref={ref} hidden />;
}
