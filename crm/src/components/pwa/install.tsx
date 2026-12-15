"use client";
import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
// Chrome fires this once per page load, maybe before Settings is open, so keep it at module level.
// The sidebar imports this file, so the listener is set on every app page.
let saved: Prompt | null = null;
const subs = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); saved = e as Prompt; subs.forEach((f) => f()); });
  window.addEventListener("appinstalled", () => { saved = null; subs.forEach((f) => f()); });
}

export function InstallApp() {
  const [, tick] = useState(0);
  const [env, setEnv] = useState<"standalone" | "ios" | "other" | null>(null);
  useEffect(() => {
    const f = () => tick((n) => n + 1); subs.add(f);
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setEnv(standalone ? "standalone" : /iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios" : "other");
    return () => { subs.delete(f); };
  }, []);
  if (!env) return null;
  return (
    <div className="flex flex-wrap items-center gap-3 body-md">
      <Smartphone className="size-5 text-primary" aria-hidden />
      {env === "standalone" ? <span>You&apos;re using the installed app.</span>
        : saved ? <Button size="sm" onClick={async () => { await saved?.prompt(); saved = null; tick((n) => n + 1); }}>Install app</Button>
        : env === "ios" ? <span>In Safari tap <b>Share</b>, then <b>Add to Home Screen</b>.</span>
        : <span>Open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</span>}
    </div>
  );
}
