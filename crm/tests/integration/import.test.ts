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
