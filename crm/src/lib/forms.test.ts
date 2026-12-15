import { describe, expect, it } from "vitest";
import { optNum } from "./forms";
import { initials, safeNext } from "./utils";

describe("optNum", () => {
  const followers = optNum(0, 2_000_000_000, "Followers", { int: true });
  it.each([["52,000", 52000], ["0", 0], [undefined, null]])("%s -> %s", (v, o) => expect(followers.parse(v)).toBe(o));
  it.each(["1e3", "0x10", "Infinity", "12.7", "-5", "abc"])("refuses %s", (v) => expect(followers.safeParse(v).success).toBe(false));
  it("allows decimals when not whole-only", () => expect(optNum(0, 100, "Engagement rate").parse("3.4")).toBe(3.4));
});

describe("safeNext (where sign-in sends you)", () => {
  it.each(["/payments", "/payments?tab=sales", "/leads/abc"])("keeps %s", (v) => expect(safeNext(v)).toBe(v));
  it.each(["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "/login", "", null, 42, "/a\nb"])("sends %s to /", (v) => expect(safeNext(v)).toBe("/"));
});

it("initials keep whole characters", () => {
  expect(initials("Zoë 💪 Fit")).toBe("Z💪");
  expect(initials("  ")).toBe("?");
});
