import { z } from "zod";
import type { ActionResult } from "./types";

/** FormData -> plain object; empty strings become undefined. */
export function formObject(form: FormData): Record<string, string | undefined> {
  const o: Record<string, string | undefined> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") o[k] = v.trim() === "" ? undefined : v.trim();
  return o;
}

export function zodErrors(e: z.ZodError): ActionResult {
  const fieldErrors: Record<string, string> = {};
  for (const i of e.issues) { const k = String(i.path[0] ?? "form"); fieldErrors[k] ??= i.message; }
  return { error: "Please fix the highlighted fields.", fieldErrors };
}

export const optNum = (min: number, max: number, label: string, opts: { int?: boolean } = {}) =>
  z.string().optional().transform((v, ctx) => {
    if (v === undefined) return null;
    const t = v.replace(/[,%\s]/g, "");
    const n = /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN; // plain numbers only: no "1e3", "0x10" or "Infinity"
    if (!Number.isFinite(n)) { ctx.addIssue({ code: "custom", message: `${label} must be a number, like 1200` }); return z.NEVER; }
    if (n < min || n > max) { ctx.addIssue({ code: "custom", message: `${label} must be between ${min.toLocaleString("en-US")} and ${max.toLocaleString("en-US")}` }); return z.NEVER; }
    if (opts.int && !Number.isInteger(n)) { ctx.addIssue({ code: "custom", message: `${label} must be a whole number` }); return z.NEVER; }
    return n;
  });
