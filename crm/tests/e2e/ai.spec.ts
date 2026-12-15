import { test, expect } from "@playwright/test";
import { resetData, admin } from "./helpers";

const VALID = "sk-or-v1-mock-valid-0000000000", BROKE = "sk-or-v1-mock-broke-0000000000";

test("ask AI: setup, bad key, tool-backed answer, follow-up in thread, history, delete, key never shown", async ({ page, request }) => {
  const owner = await resetData(); const a = admin();
  const c = (await a.from("creators").insert({ owner_id: owner, name: "Owen Owes", handle: "owenowes" }).select("id").single()).data!.id;
  await a.from("sales").insert({ owner_id: owner, creator_id: c, gross_cents: 20000, fees_cents: 0, status: "paid", share_pct: 25 });

  await page.goto("/ai");
  await expect(page.getByText("Connect an AI model")).toBeVisible();
  await expect(page.getByLabel("Model")).toHaveValue("anthropic/claude-sonnet-5.5");
  await page.getByLabel("OpenRouter API key").fill("not-a-key");
  await page.getByRole("button", { name: "Save key" }).click();
  await expect(page.getByText(/Paste the key from openrouter.ai/)).toBeVisible();

  // a key the provider rejects for lack of credit -> friendly error, question kept
  await page.getByLabel("OpenRouter API key").fill(BROKE);
  await page.getByRole("button", { name: "Save key" }).click();
  await expect(page.getByPlaceholder("Ask about leads, deals, money owed…")).toBeVisible();
  await page.getByRole("button", { name: "Who owes me the most?" }).click();
  await expect(page.getByText(/out of credit/)).toBeVisible();
  await expect(page.getByLabel("Ask a question")).toHaveValue("Who owes me the most?");

  // start over with a working key
  const { error } = await a.from("secrets").delete().eq("owner_id", owner).eq("name", "openrouter"); expect(error).toBeNull();
  await page.goto("/ai");
  await page.getByLabel("OpenRouter API key").fill(VALID);
  await page.getByRole("button", { name: "Save key" }).click();
  await page.getByLabel("Ask a question").fill("Who owes me money?");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Thinking…")).toBeVisible();
  await expect(page).toHaveURL(/\/ai\?t=/);
  await expect(page.getByText(/Mock answer from data: .*Owen Owes.*\$50\.00/)).toBeVisible();
  await expect(page.getByText("Looked at money owed")).toBeVisible();

  // the request carried the tools and the system prompt, never the key in the page
  const last = await (await request.get("http://127.0.0.1:4010/__last")).json();
  expect(last.model).toBe("anthropic/claude-sonnet-5.5");
  expect(last.messages[0].content).toContain("Shadow Op");
  expect(last.messages.some((m: { role: string }) => m.role === "tool")).toBe(true);
  expect(await page.content()).not.toContain(VALID);

  // follow-up question stays in the same thread, with history sent along
  await page.getByLabel("Ask a question").fill("Any follow-ups due?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Looked at follow-ups")).toBeVisible();
  expect((await (await request.get("http://127.0.0.1:4010/__last")).json()).messages.filter((m: { role: string }) => m.role === "user")).toHaveLength(2);
  await expect(page.getByRole("link", { name: /Who owes me money\?/ })).toBeVisible();

  // dashboard "Ask your AI" box pre-fills the question (never auto-sends, so no surprise cost)
  await page.goto("/ai?q=prefilled%20question");
  await expect(page.getByLabel("Ask a question")).toHaveValue("prefilled question");

  // delete chat
  await page.getByRole("link", { name: /Who owes me money\?/ }).click();
  await page.getByRole("button", { name: "Delete chat" }).click();
  await expect(page).toHaveURL(/\/ai$/);
  await expect(page.getByRole("link", { name: /Who owes me money\?/ })).toHaveCount(0);
});
