"use client";
import { useTransition } from "react";
import { ChevronDown, Check } from "lucide-react";
import { Menu, MenuTrigger, MenuContent, MenuItem, MenuLabel } from "@/components/ui/menu";
import { StageChip } from "@/components/ui/chip";
import { moveStage } from "@/app/(app)/leads/actions";
import type { Stage } from "@/lib/types";

export function StageMenu({ creatorId, stages, current, variant = "chip" }: { creatorId: string; stages: Stage[]; current?: Stage; variant?: "chip" | "button" }) {
  const [pending, start] = useTransition();
  return (
    <Menu>
      <MenuTrigger asChild>
        <button aria-label={`Stage: ${current?.name ?? "none"}. Change stage`} disabled={pending}
          className={variant === "chip" ? "inline-flex items-center gap-1 rounded-md disabled:opacity-50" : "state inline-flex h-9 items-center gap-2 rounded-full border border-outline px-4 label-lg text-primary disabled:opacity-50"}>
          {variant === "chip" ? <StageChip name={current?.name ?? "No stage"} kind={current?.kind ?? "open"} /> : <>Move stage</>}
          <ChevronDown className="size-4 text-on-surface-variant" aria-hidden />
        </button>
      </MenuTrigger>
      <MenuContent>
        <MenuLabel>Move to</MenuLabel>
        {stages.map((s) => (
          <MenuItem key={s.id} onSelect={() => start(async () => { await moveStage(creatorId, s.id); })}>
            <span className="w-4">{s.id === current?.id && <Check className="size-4" />}</span>{s.name}
            {s.kind !== "open" && <span className="ml-auto body-sm text-on-surface-variant">{s.kind}</span>}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
