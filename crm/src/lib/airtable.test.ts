import { describe, it, expect } from "vitest";
import { mapRecord, handleOf, pct, num, DedupeIndex } from "./airtable";
import { parseCsv } from "./csv";

// Invented sample rows shaped like the real tables (REST API returns fields by name).
describe("airtable mapping", () => {
  it("maps a Qualified Leads row", () => {
    const m = mapRecord("Qualified Leads", {
      "Creator Name": "Test Baker", Handle: "@Test.Baker", Platform: "Instagram", Followers: 80949, "Engagement Rate": 0.0822,
      "Profile URL": { label: "Profile", url: "https://instagram.com/test.baker" }, "Lead Stage": "Outreach Sent", Niche: "Baking",
      Email: "Test@Example.com", "Lead Score": 87, "Date Added": "2026-09-13T10:29:44.000Z", "Preferred Contact Method": ["Instagram DM ", "Email "],
      "Source Tool": "DataLikers", "Last Contacted": "2026-09-29T15:36:42.000Z", "Instagram PK": "123456", "Creator ID": "LB-0005",
      Notes: "long research", "DM Evidence": "conv-1", "Routing History": "moved",
    }, "recAAAAAAAAAAAAAA", "2026-09-01T00:00:00.000Z")!;
    expect(m).toMatchObject({
      airtable_id: "recAAAAAAAAAAAAAA", name: "Test Baker", handle: "test.baker", followers: 80949, engagement_rate: 0.0822,
      profile_url: "https://instagram.com/test.baker", stage: "Outreach Sent", email: "test@example.com", lead_score: 87,
      preferred_contact: ["Instagram DM", "Email"], instagram_pk: "123456", created_at: "2026-09-13T10:29:44.000Z", last_contacted_at: "2026-09-29T15:36:42.000Z",
    });
    expect(m.additional_info).toContain("Creator ID:\nLB-0005");
    expect(m.additional_info).toContain("DM evidence:\nconv-1");
  });

  it("maps Manual Check status to a stage and keeps review notes", () => {
    const base = { "Creator Name": "Rev", Handle: "rev", "Profile URL": "https://www.instagram.com/rev/", "What to Check": "affiliates?", Bio: "hi" };
    expect(mapRecord("Manual Check", { ...base, "Check Status": "Pending" })!.stage).toBe("Manual Check");
    expect(mapRecord("Manual Check", { ...base, "Check Status": "Rejected" })!.stage).toBe("Rejected");
    expect(mapRecord("Manual Check", { ...base, "Check Status": "Accepted" })!.stage).toBe("Lead Found");
    expect(mapRecord("Manual Check", base)!.notes).toContain("What to check:\naffiliates?");
  });

  it("maps Disqualified & Rejected with reason", () => {
    const m = mapRecord("Disqualified & Rejected", { "Creator Name": "Dee", Handle: "dee", "Disqualified-Rejected": "Rejected", Reason: "Already sells a course", URL: "https://instagram.com/dee" })!;
    expect(m).toMatchObject({ stage: "Rejected", lost_reason: "Already sells a course", profile_url: "https://instagram.com/dee" });
    expect(mapRecord("Disqualified & Rejected", { "Creator Name": "X" })!.stage).toBe("Disqualified");
  });

  it("skips rows with no name or handle; tolerates bad values", () => {
    expect(mapRecord("Qualified Leads", { Followers: 5 })).toBeNull();
    const m = mapRecord("Qualified Leads", { Handle: "only_handle", Followers: "lots", Email: "nope", "Engagement Rate": -1, "Lead Score": "n/a" })!;
    expect(m).toMatchObject({ name: "only_handle", followers: null, email: null, engagement_rate: null, lead_score: null, stage: "Lead Found" });
  });

  it("parses handles, numbers and percents from CSV-style strings", () => {
    expect(handleOf("https://www.instagram.com/Some.One/?hl=en")).toBe("some.one");
    expect(handleOf("has space")).toBeNull();
    expect(num("80,949")).toBe(80949); expect(num("37.4K")).toBe(37400); expect(num("1.2M")).toBe(1200000);
    expect(pct("8.22%")).toBeCloseTo(0.0822); expect(pct("0.05")).toBe(0.05);
    // a plain number above 1 is a percent, not a fraction: 2.44 means 2.44%, never 244%
    expect(pct(2.44)).toBeCloseTo(0.0244); expect(pct("5")).toBeCloseTo(0.05);
  });

  it("dedupes by airtable id, then Instagram PK, then handle", () => {
    const idx = new DedupeIndex([
      { id: "1", airtable_id: "recA", instagram_pk: null, handle: "a" },
      { id: "2", airtable_id: null, instagram_pk: "999", handle: "b" },
      { id: "3", airtable_id: null, instagram_pk: null, handle: "c" },
    ]);
    expect(idx.find({ airtable_id: "recA", instagram_pk: "999", handle: "c" })?.id).toBe("1");
    expect(idx.find({ airtable_id: "recZ", instagram_pk: "999", handle: "c" })?.id).toBe("2");
    expect(idx.find({ airtable_id: null, instagram_pk: null, handle: "c" })?.id).toBe("3");
    expect(idx.find({ airtable_id: "recQ", instagram_pk: "1", handle: "zz" })).toBeUndefined();
  });

  it("parses CSV with quotes, commas, newlines and BOM", () => {
    const rows = parseCsv('﻿Creator Name,Handle,Notes,Engagement Rate\r\n"Smith, Jo",jo,"line1\nline2 ""quoted""",4.5%\n\nAmy,amy,,\n');
    expect(rows).toEqual([
      { "Creator Name": "Smith, Jo", Handle: "jo", Notes: 'line1\nline2 "quoted"', "Engagement Rate": "4.5%" },
      { "Creator Name": "Amy", Handle: "amy", Notes: "", "Engagement Rate": "" },
    ]);
    expect(mapRecord("Qualified Leads", rows[0])!.engagement_rate).toBeCloseTo(0.045);
  });
});

it("notes what the import changed: bad handle, capped followers", () => {
  const m = mapRecord("Qualified Leads", { "Creator Name": "Odd", Handle: "bad handle!", Followers: "3000000000" })!;
  expect(m.handle).toBeNull(); expect(m.followers).toBe(2_000_000_000);
  expect(m.issues).toEqual(['handle "bad handle!" isn\'t a valid Instagram handle, saved without one', "followers over 2,000,000,000, saved as 2,000,000,000"]);
  expect(mapRecord("Qualified Leads", { "Creator Name": "Fine", Handle: "@fine" })!.issues).toBeUndefined();
});
