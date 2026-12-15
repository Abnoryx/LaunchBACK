import { cn } from "@/lib/utils";
export type StageKind = "open" | "won" | "lost";
export function StageChip({ name, kind, className }: { name: string; kind: StageKind; className?: string }) {
  return <span className={cn("inline-flex h-6 items-center rounded-md px-2 label-md whitespace-nowrap",
    kind === "won" && "bg-primary-container text-white",
    kind === "lost" && "bg-error-container text-on-error-container",
    kind === "open" && "bg-secondary-container text-on-secondary-container", className)}>{name}</span>;
}
export function Badge({ children, tone = "neutral", className }: { children: React.ReactNode; tone?: "neutral" | "warn" | "error" | "good"; className?: string }) {
  return <span className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
    tone === "neutral" && "bg-surface-highest text-on-surface-variant", tone === "warn" && "bg-[#ffddb3] text-[#2a1800]",
    tone === "error" && "bg-error text-on-error", tone === "good" && "bg-primary text-on-primary", className)}>{children}</span>;
}
