import "server-only";

export const OPENROUTER = () => process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1";
export type ChatMsg =
  | { role: "system" | "user"; content: string }
  | { role: "user"; content: ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[] }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };
export type ToolCall = { id: string; type: "function"; function: { name: string; arguments: string } };

export class AiError extends Error {}
const FRIENDLY: Record<number, string> = {
  401: "OpenRouter rejected the API key. Replace it in Settings → AI.",
  402: "Your OpenRouter account is out of credit. Add credit on openrouter.ai, then try again.",
  403: "OpenRouter refused this request (the model may be blocked for your key).",
  404: "That model isn't available on OpenRouter any more. Pick another in Settings → AI.",
  429: "OpenRouter is rate-limiting requests. Wait a moment and try again.",
};

export async function chat(key: string, model: string, messages: ChatMsg[], tools: unknown[]) {
  let res: Response;
  try {
    res = await fetch(`${OPENROUTER()}/chat/completions`, {
      method: "POST", signal: AbortSignal.timeout(60_000),
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-title": "launchback", ...(process.env.APP_URL ? { "http-referer": process.env.APP_URL } : {}) },
      body: JSON.stringify({ model, messages, ...(tools.length ? { tools, tool_choice: "auto" } : {}), max_tokens: 1200 }),
    });
  } catch {
    throw new AiError("Couldn't reach OpenRouter. Check your connection and try again.");
  }
  if (!res.ok) throw new AiError(FRIENDLY[res.status] ?? `OpenRouter error (${res.status}). Try again.`);
  const json = await res.json().catch(() => null);
  const msg = json?.choices?.[0]?.message;
  if (!msg) throw new AiError(json?.error?.message ? `OpenRouter: ${String(json.error.message).slice(0, 200)}` : "OpenRouter returned an empty answer.");
  return msg as { content: string | null; tool_calls?: ToolCall[] };
}

export type ModelOpt = { id: string; name: string; prompt: number };
/** Tool-capable models from OpenRouter's public list (cached for a day). */
export async function listModels(): Promise<ModelOpt[]> {
  try {
    const r = await fetch(`${OPENROUTER()}/models`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return [];
    const { data } = await r.json();
    return pickModels(data);
  } catch { return []; }
}

type RawModel = { id: string; name: string; supported_parameters?: string[]; pricing?: { prompt?: string } };
/** The main providers' tool-capable models, so the list stays short. A negative price (OpenRouter's "varies") shows no price. */
const PROVIDERS = ["anthropic/", "openai/", "google/", "x-ai/", "meta-llama/", "mistralai/", "deepseek/", "qwen/"];
export function pickModels(data: RawModel[]): ModelOpt[] {
  return data
    .filter((m) => m.supported_parameters?.includes("tools") && !m.id.endsWith(":batch") && !m.id.endsWith(":free") && PROVIDERS.some((p) => m.id.startsWith(p)))
    .map((m) => { const p = Number(m.pricing?.prompt ?? 0) * 1e6; return { id: m.id, name: m.name, prompt: Number.isFinite(p) && p > 0 ? p : 0 }; })
    .sort((a, b) => a.id.localeCompare(b.id));
}
