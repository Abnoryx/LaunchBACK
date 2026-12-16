"use client";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { MoreVertical, ChevronRight, ChevronDown } from "lucide-react";
import { moveStage } from "@/app/(app)/leads/actions";
import { Menu, MenuTrigger, MenuContent, MenuItem, MenuLabel } from "@/components/ui/menu";
import { IconButton } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { Badge } from "@/components/ui/chip";
import { cn, compactNumber, timeAgo, formatDate } from "@/lib/utils";
import type { Stage } from "@/lib/types";

export type Card = { id: string; name: string; handle: string | null; followers: number | null; lead_score: number | null; stage_id: string | null; stage_changed_at: string; next_due: string | null };
const CAP = 60;

export function Board({ stages, cards, tz }: { stages: Stage[]; cards: Card[]; tz: string }) {
  const [optimistic, move] = useOptimistic(cards, (state, m: { id: string; stage: string }) => state.map((c) => (c.id === m.id ? { ...c, stage_id: m.stage, stage_changed_at: new Date().toISOString() } : c)));
  const [, start] = useTransition();
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => Object.fromEntries(stages.filter((s) => s.kind === "lost").map((s) => [s.id, true])));
  const [error, setError] = useState<string | null>(null);
  const row = useRef<HTMLDivElement>(null);
  // phones show one column at a time: start at the first stage that has leads, not at empty ones
  useEffect(() => {
    if (!window.matchMedia("(max-width: 639px)").matches) return;
    const first = stages.find((s) => cards.some((c) => c.stage_id === s.id));
    const el = first && row.current?.querySelector<HTMLElement>(`[data-stage="${first.id}"]`);
    if (el && row.current) row.current.scrollLeft = el.offsetLeft - row.current.offsetLeft - 16;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, on first view

  const doMove = (id: string, stage: string) => {
    const card = optimistic.find((c) => c.id === id);
    if (!card || card.stage_id === stage) return;
    setError(null);
    start(async () => { move({ id, stage }); const r = await moveStage(id, stage); if (r.error) setError(r.error); });
  };

  return (
    <>
      {error && <p role="alert" className="mb-3 rounded-md bg-error-container px-3 py-2 text-on-error-container">{error}</p>}
      <div ref={row} className="-mx-4 flex flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8" role="list" aria-label="Pipeline stages">
        {stages.map((s) => {
          const list = optimistic.filter((c) => c.stage_id === s.id);
          const isCollapsed = collapsed[s.id];
          return (
            <section key={s.id} data-stage={s.id} role="listitem" aria-label={`${s.name}, ${list.length} leads`}
              onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(s.id); } }}
              onDragLeave={() => setOver((o) => (o === s.id ? null : o))}
              onDrop={(e) => { e.preventDefault(); if (drag) doMove(drag, s.id); setDrag(null); setOver(null); }}
              className={cn("flex shrink-0 snap-start flex-col rounded-xl bg-surface-low transition-[width,background-color,outline-color] duration-200",
                isCollapsed ? "w-14" : "w-[85vw] max-w-[300px] sm:w-[288px]", over === s.id && "bg-secondary-container/60 outline-2 outline-primary outline-dashed")}>
              <header className={cn("flex items-center gap-2 p-3", isCollapsed && "flex-col")}>
                <button onClick={() => setCollapsed((c) => ({ ...c, [s.id]: !c[s.id] }))} aria-expanded={!isCollapsed} aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${s.name}`} className="state rounded-full p-1">
                  {isCollapsed ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
                </button>
                <h2 className={cn("title-md truncate", isCollapsed && "[writing-mode:vertical-rl]")}>{s.name}</h2>
                <Badge tone={s.kind === "won" ? "good" : "neutral"} className={cn(!isCollapsed && "ml-auto")}>{list.length}</Badge>
              </header>
              {!isCollapsed && (
                <ul className="flex min-h-24 flex-col gap-2 overflow-y-auto px-2 pb-2 lg:max-h-[calc(100dvh-220px)]">
                  {list.slice(0, CAP).map((c) => (
                    <li key={c.id} draggable onDragStart={(e) => { setDrag(c.id); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={() => { setDrag(null); setOver(null); }}
                      data-dragging={drag === c.id || undefined}
                      className="lead-card group flex cursor-grab items-center gap-2 rounded-lg bg-surface p-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.08)] active:cursor-grabbing">
                      <Avatar name={c.name} size={32} />
                      <Link href={`/leads/${c.id}`} className="min-w-0 flex-1" draggable={false}>
                        <p className="body-md truncate font-semibold">{c.name}</p>
                        <p className="body-sm truncate text-on-surface-variant">
                          {c.handle ? `@${c.handle}` : ""}{c.followers != null ? ` · ${compactNumber(c.followers)}` : ""}{c.lead_score != null ? ` · ${c.lead_score}` : ""}
                        </p>
                        <p className={cn("body-sm", c.next_due && new Date(c.next_due) < new Date() ? "font-semibold text-error" : "text-on-surface-variant")} suppressHydrationWarning>
                          {c.next_due ? `Follow up ${formatDate(c.next_due, tz)}${new Date(c.next_due) < new Date() ? " (overdue)" : ""}` : `${timeAgo(c.stage_changed_at)} in stage`}
                        </p>
                      </Link>
                      <Menu>
                        <MenuTrigger asChild><IconButton label={`Move ${c.name}`} className="size-8"><MoreVertical className="size-4" /></IconButton></MenuTrigger>
                        <MenuContent><MenuLabel>Move to</MenuLabel>{stages.filter((x) => x.id !== s.id).map((x) => <MenuItem key={x.id} onSelect={() => doMove(c.id, x.id)}>{x.name}</MenuItem>)}</MenuContent>
                      </Menu>
                    </li>
                  ))}
                  {list.length > CAP && <li className="py-2 text-center"><Link className="label-lg text-primary" href={`/leads?stage=${s.id}`}>View all {list.length}</Link></li>}
                  {list.length === 0 && <li className="body-sm rounded-lg border border-dashed border-outline-variant py-6 text-center text-on-surface-variant">Drop here</li>}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
