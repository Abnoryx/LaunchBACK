import { expect, it } from "vitest";
import { pickModels } from "./openrouter";

it("keeps the main providers' tool models and hides OpenRouter's negative 'varies' price", () => {
  const out = pickModels([
    { id: "openrouter/auto", name: "Auto", supported_parameters: ["tools"], pricing: { prompt: "-1" } },
    { id: "anthropic/claude-sonnet-5.5", name: "Claude", supported_parameters: ["tools"], pricing: { prompt: "0.000003" } },
    { id: "openai/gpt-x", name: "GPT", supported_parameters: ["tools"], pricing: { prompt: "-1" } },
    { id: "someone/tiny", name: "Tiny", supported_parameters: ["tools"], pricing: { prompt: "0.0000001" } },
    { id: "google/gemini", name: "Gemini", supported_parameters: [], pricing: { prompt: "0.000001" } },
    { id: "qwen/q:free", name: "Free", supported_parameters: ["tools"] },
  ]);
  expect(out).toEqual([{ id: "anthropic/claude-sonnet-5.5", name: "Claude", prompt: 3 }, { id: "openai/gpt-x", name: "GPT", prompt: 0 }]);
});
