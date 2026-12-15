// Creates (or resets the password of) the single owner login. Sign-up is disabled in Supabase.
// Usage: npx tsx scripts/create-owner.mts you@example.com 'a-long-password'
import { config } from "dotenv"; config({ path: ".env.local" });
import { createClient } from "@supabase/supabase-js";
const [email, password] = process.argv.slice(2);
if (!email || !password || password.length < 10) { console.error("usage: create-owner <email> <password (10+ chars)>"); process.exit(1); }
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { data: list } = await sb.auth.admin.listUsers();
const existing = list?.users.find((u) => u.email === email);
const res = existing
  ? await sb.auth.admin.updateUserById(existing.id, { password })
  : await sb.auth.admin.createUser({ email, password, email_confirm: true });
if (res.error) { console.error(res.error.message); process.exit(1); }
console.log(existing ? "password updated for" : "created", email);
