import { expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { admin, resetData } from "../e2e/helpers";

it("logs inserts, real updates and deletes; owners can read but not change the log", async () => {
  const owner = await resetData(), a = admin();
  await a.from("audit_log").delete().eq("owner_id", owner); // service role may clean up; owners can't (below)
  const me = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await me.auth.signInWithPassword({ email: process.env.TEST_OWNER_EMAIL!, password: process.env.TEST_OWNER_PASSWORD! });
  const c = (await me.from("creators").insert({ name: "Audit Ava", handle: "audit_ava" }).select("id").single()).data!;
  await me.from("creators").update({ name: "Audit Ava R." }).eq("id", c.id);
  await me.from("creators").update({ name: "Audit Ava R." }).eq("id", c.id); // no real change: not logged
  await a.from("creators").update({ followers: 1200 }).eq("id", c.id); // server change: no actor
  await me.from("creators").delete().eq("id", c.id);
  const { data } = await me.from("audit_log").select("action, actor, table_name, row_id, changes").eq("row_id", c.id).order("id");
  expect(data!.map((r) => r.action)).toEqual(["insert", "update", "update", "delete"]);
  expect(data![0].changes).toMatchObject({ name: "Audit Ava", handle: "audit_ava" });
  expect(data![0].changes).not.toHaveProperty("owner_id");
  expect(data![1]).toMatchObject({ changes: { name: ["Audit Ava", "Audit Ava R."] } });
  expect(data![1].actor).not.toBeNull();
  expect(data![2]).toMatchObject({ actor: null, changes: { followers: [null, 1200] } });
  // read-only for owners
  expect((await me.from("audit_log").insert({ owner_id: owner, table_name: "x", action: "insert" })).error).not.toBeNull();
  await me.from("audit_log").delete().eq("row_id", c.id);
  await me.from("audit_log").update({ action: "insert" }).eq("row_id", c.id);
  const after = (await a.from("audit_log").select("action").eq("row_id", c.id).order("id")).data!;
  expect(after.map((r) => r.action)).toEqual(["insert", "update", "update", "delete"]);
});
