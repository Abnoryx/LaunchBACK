import { it, expect } from "vitest";
import { admin, resetData } from "../e2e/helpers";
import { importCreators } from "@/lib/import";
import { mapRecord } from "@/lib/airtable";

it("matches existing creators beyond the API's 1000-row page (no duplicates on big bases)", async () => {
  const owner = await resetData(); const a = admin();
  const rows = Array.from({ length: 1005 }, (_, i) => ({ owner_id: owner, name: `Bulk ${i}`, handle: `bulk_${i}` }));
  for (let i = 0; i < rows.length; i += 500) expect((await a.from("creators").insert(rows.slice(i, i + 500))).error).toBeNull();

  // the import pages by id, so the row with the highest id is always on page 2
  const last = (await a.from("creators").select("handle").eq("owner_id", owner).order("id", { ascending: false }).limit(1).single()).data!.handle!;
  const m = mapRecord("Qualified Leads", { "Creator Name": "Bulk Last", Handle: `@${last}`, Followers: 5000 }, "recBulkLast000001")!;
  const s = await importCreators(a, owner, [m]);
  expect([s.created, s.updated]).toEqual([0, 1]);
  const { data } = await a.from("creators").select("name, followers, airtable_id").eq("owner_id", owner).eq("handle", last);
  expect(data).toEqual([{ name: "Bulk Last", followers: 5000, airtable_id: "recBulkLast000001" }]);
  await resetData();
}, 60_000);

it("Airtable sync (authoritative): Airtable's values win, blanks included; new stage names become stages; first table wins", async () => {
  const owner = await resetData(); const a = admin();
  const closed = (await a.from("stages").select("id").eq("owner_id", owner).eq("name", "Closed").single()).data!.id;
  await a.from("creators").insert({ owner_id: owner, name: "Old Name", handle: "sam.sync", email: "old@example.com", niche: "Golf", stage_id: closed, airtable_id: "recSam0000000001", airtable_table: "Qualified Leads" });
  const q = mapRecord("Qualified Leads", { "Creator Name": "Sam Sync", Handle: "sam.sync", "Lead Stage": "Hot Lead" }, "recSam0000000001")!;
  const m = mapRecord("Manual Check", { "Creator Name": "Sam Elsewhere", Handle: "sam.sync", "Check Status": "Pending" }, "recSam0000000002")!;
  const s = await importCreators(a, owner, [q, m], 0, { authoritative: true });
  expect([s.created, s.updated]).toEqual([0, 1]);
  const { data } = await a.from("creators").select("name, email, niche, closed_at, stages(name, kind)").eq("owner_id", owner).eq("handle", "sam.sync").single();
  expect(data).toEqual({ name: "Sam Sync", email: null, niche: null, closed_at: null, stages: { name: "Hot Lead", kind: "open" } });
  await resetData();
});
