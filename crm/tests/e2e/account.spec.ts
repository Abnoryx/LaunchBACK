import { test, expect } from "@playwright/test";
import { admin, ownerId } from "./helpers";

test("settings: change password checks the current one, then the new one works", async ({ page }) => {
  const id = await ownerId(), old = process.env.TEST_OWNER_PASSWORD!, next = "e2e-new-password-1";
  try {
    await page.goto("/settings#account");
    const acc = page.locator("#account");
    await acc.getByRole("button", { name: "Change password" }).click();
    await expect(acc.getByText("Enter your current password")).toBeVisible();
    await acc.getByLabel("Current password").fill("not-my-password");
    await acc.getByLabel("New password", { exact: true }).fill(next);
    await acc.getByLabel("New password again").fill(next);
    await acc.getByRole("button", { name: "Change password" }).click();
    await expect(acc.getByText("That's not your current password")).toBeVisible();
    await acc.getByLabel("Current password").fill(old);
    await acc.getByLabel("New password again").fill(next + "x");
    await acc.getByRole("button", { name: "Change password" }).click();
    await expect(acc.getByText("The two new passwords don't match")).toBeVisible();
    await acc.getByLabel("New password again").fill(next);
    await acc.getByRole("button", { name: "Change password" }).click();
    await expect(acc.getByText("Password changed.")).toBeVisible();
    await expect(page).toHaveURL(/\/settings/); // still signed in
    // the new password signs in, the old one doesn't
    const { createClient } = await import("@supabase/supabase-js");
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    expect((await c.auth.signInWithPassword({ email: process.env.TEST_OWNER_EMAIL!, password: old })).error).not.toBeNull();
    expect((await c.auth.signInWithPassword({ email: process.env.TEST_OWNER_EMAIL!, password: next })).error).toBeNull();
  } finally {
    await admin().auth.admin.updateUserById(id, { password: old }); // later specs sign in with the usual one
  }
});
