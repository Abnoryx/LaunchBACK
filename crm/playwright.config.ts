import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });
const PORT = Number(process.env.E2E_PORT ?? 3100);
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, storageState: "tests/.auth/owner.json" }, dependencies: ["setup"], testIgnore: /auth\.setup\.ts|mobile\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"], storageState: "tests/.auth/owner.json" }, dependencies: ["setup"], testMatch: /mobile\.spec\.ts|smoke\.spec\.ts|shots\.spec\.ts/ },
  ],
  webServer: [{ command: "node tests/mock-openrouter.mjs", url: "http://127.0.0.1:4010/api/v1/models", reuseExistingServer: true },
    { command: "node tests/mock-airtable.mjs", url: "http://127.0.0.1:4011/__health", reuseExistingServer: true },
    { command: "node tests/mock-instagram.mjs", url: "http://127.0.0.1:4012/__health", reuseExistingServer: true }, {
    command: process.env.E2E_PROD ? `npx next start -p ${PORT}` : `npx next dev -p ${PORT}`,
    url: `http://127.0.0.1:${PORT}/login`, reuseExistingServer: true, timeout: 180_000,
    env: { OPENROUTER_BASE_URL: "http://127.0.0.1:4010/api/v1", AIRTABLE_API_URL: "http://127.0.0.1:4011/v0", MAKE_TEST_HOOK_PREFIX: "http://127.0.0.1:4011/make-hook/", INSTAGRAM_GRAPH_URL: "http://127.0.0.1:4012/v23.0" },
  }],
});
