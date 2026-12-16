import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { decrypt, encrypt, hintOf } from "./crypto";

export type SecretName = "openrouter" | "airtable" | "make_out" | "make_in" | "mcp" | "ig_app_secret" | "ig_verify_token" | "ig_access_token" | `whop:${string}` | `whop_api:${string}`;

export async function setSecret(ownerId: string, name: SecretName, value: string) {
  const { error } = await supabaseAdmin().from("secrets").upsert({
    owner_id: ownerId, name, value_enc: encrypt(value), hint: hintOf(value), updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function deleteSecret(ownerId: string, name: SecretName) {
  await supabaseAdmin().from("secrets").delete().eq("owner_id", ownerId).eq("name", name);
}

export async function getSecret(ownerId: string, name: SecretName): Promise<string | null> {
  const { data } = await supabaseAdmin().from("secrets").select("value_enc").eq("owner_id", ownerId).eq("name", name).maybeSingle();
  return data ? decrypt(data.value_enc) : null;
}

/** Safe-to-show status (never the value). */
export async function secretHints(ownerId: string): Promise<Record<string, string>> {
  const { data } = await supabaseAdmin().from("secrets").select("name, hint").eq("owner_id", ownerId);
  return Object.fromEntries((data ?? []).map((r) => [r.name, r.hint ?? "set"]));
}
