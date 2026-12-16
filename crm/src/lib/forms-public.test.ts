import { describe, expect, it } from "vitest";
import { cleanAnswers, checkFinished, followersNumber, srcTag } from "./forms-public";

describe("public forms", () => {
  it("keeps only known fields, trimmed and capped", () => {
    expect(cleanAnswers({ name: "  Ava ", handle: "@ava", q0: "Fitness", q5: "beyond", evil: "x", followers: 12 }, 2)).toEqual({ name: "Ava", handle: "@ava", q0: "Fitness" });
    expect(cleanAnswers({ q0: "x".repeat(3000) }, 1).q0).toHaveLength(2000);
    expect(cleanAnswers("nope", 1)).toEqual({});
    expect(cleanAnswers([1], 1)).toEqual({});
  });
  it("checks a finished form", () => {
    expect(checkFinished({ name: "Ava", handle: "@Ava.Fit" })).toEqual({});
    expect(checkFinished({ handle: "not valid!", email: "bad", followers: "lots" })).toEqual({ name: "Enter your name", handle: "Your Instagram username, like ava.fit", email: "That email doesn't look right", followers: "A number, like 12,000 or 12k" });
  });
  it("reads follower counts", () => {
    expect(followersNumber("12,000")).toBe(12000);
    expect(followersNumber("12k")).toBe(12000);
    expect(followersNumber("1.5M")).toBe(1500000);
    expect(followersNumber("lots")).toBeNull();
    expect(followersNumber(undefined)).toBeNull();
  });
});

describe("srcTag", () => {
  it("keeps short plain tags, lowercased", () => expect(srcTag(" IG-Bio ")).toBe("ig-bio"));
  it("drops anything else", () => {
    expect(srcTag("<script>")).toBeNull();
    expect(srcTag("a b")).toBeNull();
    expect(srcTag(5)).toBeNull();
    expect(srcTag("")).toBeNull();
  });
  it("caps the length", () => expect(srcTag("x".repeat(60))).toHaveLength(40));
});
