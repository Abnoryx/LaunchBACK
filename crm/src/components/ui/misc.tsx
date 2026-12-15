import { cn } from "@/lib/utils";
export function PageHeader({ title, sub, actions }: { title: string; sub?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 pb-5">
      <div className="min-w-0"><h1 className="headline-sm md:display-sm">{title}</h1>{sub && <p className="body-md mt-1 text-on-surface-variant">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
export function EmptyState({ icon, title, body, action, className }: { icon?: React.ReactNode; title: string; body?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-outline-variant px-6 py-12 text-center", className)}>
      {icon && <div className="mb-1 flex size-14 items-center justify-center rounded-2xl bg-secondary-container text-on-secondary-container">{icon}</div>}
      <p className="title-md">{title}</p>
      {body && <p className="body-md max-w-sm text-on-surface-variant">{body}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
export function Avatar({ name, size = 40, className }: { name: string; size?: number; className?: string }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const ini = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  return <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white", className)}
    style={{ width: size, height: size, fontSize: size * 0.36, background: `oklch(0.55 0.12 ${hue})` }}>{ini}</span>;
}
export function KV({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-outline-variant/60 py-2.5 last:border-0">
      <dt className="body-md text-on-surface-variant">{label}</dt><dd className="body-md min-w-0 truncate text-right font-medium">{children}</dd>
    </div>
  );
}
/** Outlined button-styled link that downloads a CSV from /api/export/{kind}. */
export function ExportLink({ kind, label = "Export CSV" }: { kind: "leads" | "sales" | "received" | "expenses"; label?: string }) {
  return (
    <a href={`/api/export/${kind}`} download className="state inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-outline px-5 text-sm font-semibold text-primary">
      <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></svg>
      {label}
    </a>
  );
}
