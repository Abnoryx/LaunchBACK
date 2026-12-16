"use client";
import { useTransition } from "react";
import Link from "next/link";
import { Check, Clock, Trash2 } from "lucide-react";
import { Menu, MenuTrigger, MenuContent, MenuItem } from "@/components/ui/menu";
import { IconButton } from "@/components/ui/button";
import { completeTask, snoozeTask, deleteTask } from "@/app/(app)/follow-ups/actions";
import { formatDate } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { offerUndo } from "@/components/ui/undo-bar";
import type { Task } from "@/lib/types";

export function TaskRow({ task, tz, creatorName, editSlot }: { task: Task; tz: string; creatorName?: string | null; editSlot?: React.ReactNode }) {
  const [pending, start] = useTransition();
  const overdue = !task.done_at && new Date(task.due_at) < new Date();
  return (
    <li className={cn("flex items-center gap-2 rounded-lg px-2 py-1.5", pending && "opacity-50")}>
      <button aria-label={task.done_at ? `Mark "${task.title}" not done` : `Complete "${task.title}"`} disabled={pending}
        onClick={() => start(async () => {
          const done = !task.done_at;
          const r = await completeTask(task.id, done);
          if (done && r.ok) offerUndo({ text: `Done: ${task.title}`, undo: () => completeTask(task.id, false) });
        })}
        className={cn("state flex size-10 shrink-0 items-center justify-center rounded-full")}>
        <span className={cn("flex size-5 items-center justify-center rounded-[6px] border-2", task.done_at ? "border-primary bg-primary text-on-primary" : "border-on-surface-variant")}>{task.done_at && <Check className="size-3.5" strokeWidth={3} />}</span>
      </button>
      <div className="min-w-0 flex-1">
        <p className={cn("body-md truncate font-medium", task.done_at && "text-on-surface-variant line-through")}>{task.title}</p>
        <p className={cn("body-sm text-on-surface-variant", overdue && "font-semibold text-error")}>
          {overdue ? "Overdue · " : ""}{formatDate(task.due_at, tz, true)}
          {creatorName && task.creator_id && <> · <Link href={`/leads/${task.creator_id}`} className="text-primary">{creatorName}</Link></>}
          {task.auto && " · auto"}
        </p>
      </div>
      {!task.done_at && (
        <Menu>
          <MenuTrigger asChild><IconButton label={`Snooze "${task.title}"`}><Clock className="size-4" /></IconButton></MenuTrigger>
          <MenuContent>{[[1, "1 day"], [3, "3 days"], [7, "1 week"]].map(([d, l]) => <MenuItem key={d} onSelect={() => start(async () => { await snoozeTask(task.id, d as number); })}>Snooze {l}</MenuItem>)}</MenuContent>
        </Menu>
      )}
      {editSlot}
      <IconButton label={`Delete "${task.title}"`} disabled={pending} onClick={() => start(async () => { await deleteTask(task.id); })}><Trash2 className="size-4" /></IconButton>
    </li>
  );
}
