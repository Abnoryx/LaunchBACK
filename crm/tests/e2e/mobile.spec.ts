import { test, expect } from "@playwright/test";
import { resetData } from "./helpers";

for (const path of ["/", "/leads", "/pipeline", "/deals", "/payments", "/payments?tab=sales", "/follow-ups", "/conversations", "/ai", "/settings"]) {
  test(`mobile: ${path} loads without sideways scroll`, async ({ page }) => {
    await resetData();
    await page.goto(path);
    await expect(page.getByRole("navigation").last()).toBeVisible();
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(1);
  });
}
