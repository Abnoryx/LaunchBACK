"use client";
import { useEffect } from "react";

/** Registers /sw.js, which only handles screenshots shared into the app. */
export function RegisterSw() {
  useEffect(() => { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);
  return null;
}
