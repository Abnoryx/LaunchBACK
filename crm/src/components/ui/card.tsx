import { cn } from "@/lib/utils";
export function Card({ className, tone = "low", ...p }: React.HTMLAttributes<HTMLDivElement> & { tone?: "low" | "high" | "outlined" | "primary" }) {
  return <div {...p} className={cn("rounded-xl",
    tone === "low" && "bg-surface-low", tone === "high" && "bg-surface-high",
    tone === "outlined" && "border border-outline-variant bg-surface",
    tone === "primary" && "bg-primary-container text-white", className)} />;
}
export function CardHeader({ title, action, sub }: { title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
      <div className="min-w-0"><h2 className="title-md truncate">{title}</h2>{sub && <p className="body-sm text-on-surface-variant">{sub}</p>}</div>
      {action}
    </div>
  );
}
