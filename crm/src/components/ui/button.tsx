"use client";
import { forwardRef } from "react";
import { useFormStatus } from "react-dom";
import { useActionPending } from "./action-form";
import { cn } from "@/lib/utils";
import { LoaderCircle } from "lucide-react";

const variants = {
  filled: "bg-primary text-on-primary shadow-sm hover:shadow",
  tonal: "bg-secondary-container text-on-secondary-container",
  outlined: "border border-outline text-primary",
  text: "text-primary",
  danger: "bg-error text-on-error",
} as const;
const sizes = { sm: "h-9 px-4 text-[13px]", md: "h-10 px-5 text-sm", lg: "h-14 px-7 text-base" } as const;

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants; size?: keyof typeof sizes;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "filled", size = "md", className, ...p }, ref) {
  return (
    <button ref={ref} {...p} className={cn(
      "state inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-full font-semibold tracking-[0.1px]",
      "transition-[border-radius,box-shadow,transform] duration-200 ease-[var(--ease-emphasized)] active:rounded-lg",
      "disabled:pointer-events-none disabled:opacity-40", variants[variant], sizes[size], className)} />
  );
});

export function SubmitButton({ children, pendingText, ...p }: ButtonProps & { pendingText?: string }) {
  const { pending: native } = useFormStatus();
  const ctx = useActionPending();
  const pending = native || ctx;
  return (
    <Button type="submit" disabled={pending || p.disabled} aria-busy={pending} {...p}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {pending ? pendingText ?? children : children}
    </Button>
  );
}

export const IconButton = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "standard" | "tonal" | "filled" }>(
  function IconButton({ label, tone = "standard", className, ...p }, ref) {
    return (
      <button ref={ref} aria-label={label} title={label} {...p} className={cn(
        "state inline-flex size-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition-[border-radius] active:rounded-lg disabled:opacity-40",
        tone === "tonal" && "bg-secondary-container text-on-secondary-container",
        tone === "filled" && "bg-primary text-on-primary", className)} />
    );
  });
