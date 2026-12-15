import { cn } from "@/lib/utils";
import { forwardRef } from "react";

const box = "w-full rounded-sm border border-outline bg-transparent px-3 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-2 focus:border-primary focus:outline-none aria-[invalid=true]:border-error disabled:opacity-50";

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("flex flex-col gap-1", className)}>
      <span className="label-md text-on-surface-variant">{label}</span>
      {children}
      {error ? <span role="alert" className="body-sm text-error">{error}</span> : hint ? <span className="body-sm text-on-surface-variant">{hint}</span> : null}
    </label>
  );
}
export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} {...p} className={cn(box, "h-11", className)} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...p }, ref) {
  return <textarea ref={ref} rows={3} {...p} className={cn(box, "py-2", className)} />;
});
export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, ...p }, ref) {
  return <select ref={ref} {...p} className={cn(box, "h-11 bg-surface", className)} />;
});
export function FormError({ message }: { message?: string | null }) {
  if (!message) return null;
  return <p role="alert" className="rounded-md bg-error-container px-3 py-2 body-md text-on-error-container">{message}</p>;
}
