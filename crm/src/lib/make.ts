import "server-only";
import { getSecret } from "./secrets";

// Only real Make webhook URLs (no requests to arbitrary hosts). Tests point at a local mock via MAKE_TEST_HOOK_PREFIX.
const HOOK = /^https:\/\/hook\.[a-z0-9-]+\.make\.com\/[A-Za-z0-9_-]{10,100}$/;
export const validMakeUrl = (u: string) => HOOK.test(u) || (!!process.env.MAKE_TEST_HOOK_PREFIX && u.startsWith(process.env.MAKE_TEST_HOOK_PREFIX));

/** POST one event to the owner's Make webhook, if set. Never throws. */
export async function sendToMake(ownerId: string, payload: Record<string, unknown>): Promise<{ sent: boolean; status?: number }> {
  const url = await getSecret(ownerId, "make_out").catch(() => null);
  if (!url || !validMakeUrl(url)) return { sent: false };
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload), signal: AbortSignal.timeout(8000), redirect: "error" });
    return { sent: r.ok, status: r.status };
  } catch { return { sent: false }; }
}
