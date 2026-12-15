import { it, expect, beforeAll } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { admin, resetData } from "../e2e/helpers";

const me = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
let owner = "";
const order = async () => ((await admin().from("stages").select("name, position").eq("owner_id", owner).order("position")).data ?? []).map((s) => s.name);
const id = async (name: string) => (await admin().from("stages").select("id").eq("owner_id", owner).eq("name", name).single()).data!.id as string;

beforeAll(async () => {
  owner = await resetData();
  await me.auth.signInWithPassword({ email: process.env.TEST_OWNER_EMAIL!, password: process.env.TEST_OWNER_PASSWORD! });
});

it("moves a stage one place and stops at the ends", async () => {
  await me.rpc("move_stage", { p_id: await id("Lead Found"), p_dir: 1 });
  expect((await order()).slice(0, 3)).toEqual(["Manual Check", "Outreach Sent", "Lead Found"]);
  await me.rpc("move_stage", { p_id: await id("Manual Check"), p_dir: -1 });
  expect((await order())[0]).toBe("Manual Check");
});

it("two moves at the same time (two tabs) both happen", async () => {
  await resetData();
  const [a, b] = await Promise.all([
    me.rpc("move_stage", { p_id: await id("Lead Found"), p_dir: 1 }),
    me.rpc("move_stage", { p_id: await id("Qualified"), p_dir: -1 }),
  ]);
  expect(a.error).toBeNull(); expect(b.error).toBeNull();
  const o = await order();
  // whichever ran first, Lead Found went down one and Qualified went up one
  expect(o.indexOf("Lead Found")).toBe(2);
  expect(o.indexOf("Qualified")).toBe(3);
  const pos = ((await admin().from("stages").select("position").eq("owner_id", owner)).data ?? []).map((s) => s.position);
  expect(new Set(pos).size).toBe(pos.length);
});

it("refuses other people's stages and bad directions", async () => {
  expect((await me.rpc("move_stage", { p_id: "00000000-0000-4000-8000-000000000000", p_dir: 1 })).error?.message).toMatch(/not found/);
  expect((await me.rpc("move_stage", { p_id: await id("Closed"), p_dir: 2 })).error?.message).toMatch(/bad direction/);
});
