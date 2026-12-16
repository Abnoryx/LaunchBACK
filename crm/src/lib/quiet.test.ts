import { describe, expect, it } from "vitest";
import { quietBoard, replyRates, type Dm } from "./quiet";

const now = new Date("2026-12-16T12:00:00Z");
const ago = (days: number, h = 0) => new Date(now.getTime() - days * 86400000 - h * 3600000).toISOString();
const dm = (c: string, type: "dm.sent" | "dm.received", at: string, t: string | null = null): Dm => ({ creator_id: c, type, created_at: at, template_id: t });

describe("gone quiet", () => {
  it("buckets open creators whose last DM was yours", () => {
    const g = quietBoard([
      dm("a", "dm.sent", ago(0, 5)), // under a day: not quiet yet
      dm("b", "dm.sent", ago(1)), dm("c", "dm.sent", ago(3, 1)), dm("d", "dm.sent", ago(10)), dm("e", "dm.sent", ago(45)),
      dm("f", "dm.sent", ago(9)), dm("f", "dm.received", ago(2)), // they replied last: not on the board
      dm("g", "dm.sent", ago(20)), // closed lead
    ], new Set(["a", "b", "c", "d", "e", "f"]), now);
    expect(Object.fromEntries([...g].map(([k, v]) => [k, v.map((x) => x.creator_id)]))).toEqual({ 30: ["e"], 7: ["d"], 3: ["c"], 1: ["b"] });
    expect(g.get(7)![0].days).toBe(10);
  });
  it("reply rates per first opener and per niche", () => {
    const { opener, niche } = replyRates([
      dm("a", "dm.sent", ago(9), "t1"), dm("a", "dm.received", ago(8)),
      dm("b", "dm.sent", ago(9), "t1"), dm("b", "dm.sent", ago(5), "t2"), // follow-up with another opener doesn't count as t2
      dm("c", "dm.sent", ago(9), "t2"), dm("c", "dm.received", ago(3)), dm("c", "dm.received", ago(2)),
      dm("d", "dm.received", ago(9)), dm("d", "dm.sent", ago(8), "t1"), // they wrote first: skipped
      dm("e", "dm.sent", ago(1)),
    ], new Map([["a", "fitness"], ["b", "fitness"], ["c", " "], ["e", null]]));
    expect(Object.fromEntries(opener)).toEqual({ t1: { sent: 2, replied: 1 }, t2: { sent: 1, replied: 1 }, none: { sent: 1, replied: 0 } });
    expect(Object.fromEntries(niche)).toEqual({ fitness: { sent: 2, replied: 1 }, "No niche": { sent: 2, replied: 1 } });
  });
});
