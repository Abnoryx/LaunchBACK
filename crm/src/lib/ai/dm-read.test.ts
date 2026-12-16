import { describe, expect, it } from "vitest";
import { parseDmReading, matchCreator } from "./dm-read";

describe("reading a DM screenshot", () => {
  it("parses fenced JSON and cleans the fields", () => {
    const r = parseDmReading('Sure!\n```json\n{"handle":"@Ava.Fit","name":" Ava ","last_from":"them","summary":"  Asked   about price ","interest":"question","follow_up_days":2}\n```');
    expect(r).toEqual({ handle: "ava.fit", name: "Ava", last_from: "them", summary: "Asked about price", interest: "question", follow_up_days: 2 });
  });
  it("falls back safely on odd values", () => {
    expect(parseDmReading('{"handle":"not a handle!","last_from":"robot","interest":"maybe","follow_up_days":90,"summary":5}'))
      .toEqual({ handle: null, name: null, last_from: "me", summary: "", interest: "unclear", follow_up_days: null });
    expect(parseDmReading("no json here")).toBeNull();
    expect(parseDmReading("{broken")).toBeNull();
    expect(parseDmReading(null)).toBeNull();
    expect(parseDmReading(`{"summary":"${"x".repeat(300)}"}`)!.summary).toHaveLength(200);
  });
  it("matches by handle, then by a unique name", () => {
    const cs = [{ id: "1", handle: "ava.fit", name: "Ava" }, { id: "2", handle: null, name: "Leo" }, { id: "3", handle: "x", name: "Sam" }, { id: "4", handle: "y", name: "sam" }];
    const r = (o: object) => ({ handle: null, name: null, last_from: "me" as const, summary: "", interest: "unclear" as const, follow_up_days: null, ...o });
    expect(matchCreator(r({ handle: "ava.fit" }), cs)?.id).toBe("1");
    expect(matchCreator(r({ handle: "nobody", name: "LEO" }), cs)?.id).toBe("2");
    expect(matchCreator(r({ name: "Sam" }), cs)).toBeNull(); // two Sams: don't guess
    expect(matchCreator(r({}), cs)).toBeNull();
  });
});
