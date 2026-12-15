import { test, expect } from "@playwright/test";

test("installable: manifest + icons are public and valid, iPhone icon linked, Settings explains how to install", async ({ page, playwright, baseURL }) => {
  const anon = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  const res = await anon.get("/manifest.webmanifest");
  expect(res.status()).toBe(200);
  const m = await res.json();
  expect(m).toMatchObject({ name: "launchback", start_url: "/", display: "standalone" });
  for (const [src, size] of [["/icons/icon-192.png", 192], ["/icons/icon-512.png", 512], ["/icons/maskable-512.png", 512], ["/icons/apple-touch-icon.png", 180]] as const) {
    const r = await anon.get(src);
    expect(r.status(), src).toBe(200);
    const png = await r.body(); // PNG width/height live at bytes 16-23
    expect([png.readUInt32BE(16), png.readUInt32BE(20)], src).toEqual([size, size]);
  }
  expect(m.icons.some((i: { purpose: string }) => i.purpose === "maskable")).toBe(true);
  await anon.dispose();

  await page.goto("/settings");
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", /apple-touch-icon\.png/);
  await expect(page.locator("#app")).toContainText(/Install app|Add to Home/);
  // ask Chrome itself whether it would offer to install the app
  const cdp = await page.context().newCDPSession(page);
  const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
  expect(installabilityErrors).toEqual([]);
});
