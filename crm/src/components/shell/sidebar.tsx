"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MoreHorizontal, LogOut, Search } from "lucide-react";
import { NAV, LATER } from "./nav";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/chip";
import { signOut } from "@/app/login/actions";
import "@/components/pwa/install"; // catches the browser's install prompt on every page

type Counts = { leads: number; due: number; unread: number };
const active = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

export function Sidebar({ business, email, counts }: { business: string; email: string; counts: Counts }) {
  const path = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col gap-1 bg-surface-low px-3 py-4 lg:flex" aria-label="Main">
      <div className="mb-3 flex items-center gap-3 px-3"><Logo size={36} /><div className="min-w-0"><p className="title-md truncate leading-tight">{business}</p><p className="body-sm text-on-surface-variant">launchback</p></div></div>
      <Link href="/leads?focus=search" className="state mb-2 flex h-11 items-center gap-3 rounded-full bg-surface-high px-4 text-on-surface-variant">
        <Search className="size-4" /><span className="body-md">Search leads</span>
      </Link>
      {/* only the links scroll, so Sign out stays in view on short screens */}
      <div className="-mx-3 min-h-0 flex-1 overflow-y-auto px-3">
      <nav className="flex flex-col gap-0.5">
        {NAV.map((n) => {
          const on = active(path, n.href); const count = "count" in n ? counts[n.count] : 0;
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined}
              className={cn("state flex h-12 items-center gap-3 rounded-full px-4 label-lg transition-colors",
                on ? "bg-secondary-container text-on-secondary-container" : "text-on-surface-variant")}>
              <n.icon className="size-5" aria-hidden />{n.label}
              {count > 0 && <Badge tone={n.href === "/follow-ups" ? "error" : "neutral"} className="ml-auto">{count}</Badge>}
            </Link>
          );
        })}
      </nav>
      <p className="mt-4 px-4 pb-1 label-md text-on-surface-variant/80">Coming later</p>
      {LATER.map((n) => (
        <span key={n.label} aria-disabled className="flex h-10 items-center gap-3 rounded-full px-4 body-md text-on-surface-variant/50">
          <n.icon className="size-5" aria-hidden />{n.label}
        </span>
      ))}
      </div>
      <div className="mt-2 flex shrink-0 items-center gap-2 rounded-full bg-surface-container py-1.5 pr-1.5 pl-4">
        <span className="body-sm min-w-0 flex-1 truncate text-on-surface-variant">{email}</span>
        <form action={signOut}><button className="state flex size-9 items-center justify-center rounded-full" aria-label="Sign out" title="Sign out"><LogOut className="size-4" /></button></form>
      </div>
    </aside>
  );
}

export function BottomBar({ counts }: { counts: Counts }) {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const main = NAV.filter((n) => "mobile" in n && n.mobile);
  const rest = NAV.filter((n) => !("mobile" in n && n.mobile));
  const restActive = rest.some((n) => active(path, n.href));
  return (
    <>
      {more && (
        <div className="fade-in fixed inset-0 z-30 bg-[color-mix(in_srgb,var(--md-scrim)_20%,transparent)] lg:hidden" onClick={() => setMore(false)}>
          <div className="float-in absolute inset-x-3 bottom-24 rounded-xl bg-surface-container p-2 shadow-xl" onClick={(e) => e.stopPropagation()}>
            {rest.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setMore(false)} className={cn("state flex h-12 items-center gap-3 rounded-full px-4 label-lg", active(path, n.href) && "bg-secondary-container")}>
                <n.icon className="size-5" />{n.label}{"count" in n && counts[n.count] > 0 && <Badge tone="error" className="ml-auto">{counts[n.count]}</Badge>}
              </Link>
            ))}
            <form action={signOut}><button className="state flex h-12 w-full items-center gap-3 rounded-full px-4 label-lg"><LogOut className="size-5" />Sign out</button></form>
          </div>
        </div>
      )}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 grid h-20 grid-cols-5 bg-surface-container pb-[env(safe-area-inset-bottom)] lg:hidden">
        {main.map((n) => {
          const on = active(path, n.href);
          return (
            <Link key={n.href} href={n.href} aria-current={on ? "page" : undefined} className="flex flex-col items-center justify-center gap-1">
              <span className={cn("relative flex h-8 w-14 items-center justify-center rounded-full transition-colors", on && "bg-secondary-container text-on-secondary-container")}>
                <n.icon className="size-5" />
              </span>
              <span className={cn("text-[11px] font-semibold", on ? "text-on-surface" : "text-on-surface-variant")}>{n.label}</span>
            </Link>
          );
        })}
        <button onClick={() => setMore((m) => !m)} aria-expanded={more} className="flex flex-col items-center justify-center gap-1">
          <span className={cn("relative flex h-8 w-14 items-center justify-center rounded-full", (more || restActive) && "bg-secondary-container")}>
            <MoreHorizontal className="size-5" />{counts.due > 0 && <span className="absolute top-0.5 right-3 size-2 rounded-full bg-error" />}
          </span>
          <span className="text-[11px] font-semibold text-on-surface-variant">More</span>
        </button>
      </nav>
    </>
  );
}
