"use client";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { IconButton } from "./button";

export function Dialog({ open, onOpenChange, title, description, children, trigger }: {
  open?: boolean; onOpenChange?: (o: boolean) => void; title: string; description?: string; children: React.ReactNode; trigger?: React.ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-scrim/40 data-[state=open]:animate-in" style={{ background: "color-mix(in srgb, var(--md-scrim) 40%, transparent)" }} />
        <D.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-2xl bg-surface-high p-6 shadow-xl sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[min(560px,calc(100vw-32px))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <D.Title className="headline-sm">{title}</D.Title>
              {description ? <D.Description className="body-md text-on-surface-variant">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
            </div>
            <D.Close asChild><IconButton label="Close"><X className="size-5" /></IconButton></D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
