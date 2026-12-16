import { z } from "zod";

/** Change-password form. 10+ characters, same rule as scripts/create-owner.mts. */
export const passwordSchema = z.object({
  current: z.string({ error: "Enter your current password" }).min(1, "Enter your current password"),
  next: z.string({ error: "Enter a new password" }).min(10, "Use at least 10 characters").refine((v) => new TextEncoder().encode(v).length <= 72, "Keep it to 72 characters or fewer (emoji count as several)"),
  confirm: z.string({ error: "Type the new password again" }),
}).superRefine((v, ctx) => {
  if (v.confirm !== v.next) ctx.addIssue({ code: "custom", path: ["confirm"], message: "The two new passwords don't match" });
  else if (v.next === v.current) ctx.addIssue({ code: "custom", path: ["next"], message: "Pick a password you aren't using now" });
});
