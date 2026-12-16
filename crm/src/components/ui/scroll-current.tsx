"use client";
import { useEffect } from "react";

/** Scrolls a sideways-scrolling tab row so the current tab is in view (phones). */
export function ScrollCurrent({ nav }: { nav: string }) {
  useEffect(() => {
    document.querySelector(`nav[aria-label="${nav}"] [aria-current="page"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
  });
  return null;
}
