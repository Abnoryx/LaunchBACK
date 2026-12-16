import { describe, expect, it } from "vitest";
import { passwordSchema } from "./account";

const err = (o: Record<string, string | undefined>) => {
  const r = passwordSchema.safeParse(o);
  return r.success ? null : Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]));
};

describe("change password form", () => {
  it("accepts a valid change", () => expect(err({ current: "old-password-1", next: "new-password-22", confirm: "new-password-22" })).toBeNull());
  it("needs the current password", () => expect(err({ next: "new-password-22", confirm: "new-password-22" })).toEqual({ current: "Enter your current password" }));
  it("needs 10+ characters", () => expect(err({ current: "x", next: "short", confirm: "short" })?.next).toBe("Use at least 10 characters"));
  it("caps length at 72 (bcrypt limit)", () => expect(err({ current: "x", next: "a".repeat(73), confirm: "a".repeat(73) })?.next).toBe("Keep it to 72 characters or fewer (emoji count as several)"));
  it("counts bytes, not letters", () => expect(err({ current: "x", next: "🔑".repeat(19), confirm: "🔑".repeat(19) })?.next).toMatch(/72 characters or fewer/));
  it("needs both new passwords to match", () => expect(err({ current: "x", next: "new-password-22", confirm: "new-password-23" })).toEqual({ confirm: "The two new passwords don't match" }));
  it("refuses the same password", () => expect(err({ current: "same-password-1", next: "same-password-1", confirm: "same-password-1" })).toEqual({ next: "Pick a password you aren't using now" }));
});
