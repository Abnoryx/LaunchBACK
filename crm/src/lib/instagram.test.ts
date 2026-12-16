import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { canReply, parseWebhook, sameToken, verifyMetaSignature, REPLY_WINDOW_MS } from "./instagram";

const SECRET = "0123456789abcdef0123456789abcdef";
const sign = (raw: string, s = SECRET) => "sha256=" + createHmac("sha256", s).update(raw).digest("hex");

describe("verifyMetaSignature", () => {
  const raw = JSON.stringify({ object: "instagram", entry: [] });
  it("accepts the right HMAC", () => expect(verifyMetaSignature(raw, sign(raw), SECRET)).toBe(true));
  it("rejects a changed body, another secret, bad or missing headers", () => {
    expect(verifyMetaSignature(raw + " ", sign(raw), SECRET)).toBe(false);
    expect(verifyMetaSignature(raw, sign(raw, "other-secret-0000000000000000000"), SECRET)).toBe(false);
    expect(verifyMetaSignature(raw, sign(raw).replace("sha256=", "sha1="), SECRET)).toBe(false);
    expect(verifyMetaSignature(raw, "sha256=abcd", SECRET)).toBe(false); // wrong length
    expect(verifyMetaSignature(raw, "sha256=zz", SECRET)).toBe(false); // not hex
    expect(verifyMetaSignature(raw, null, SECRET)).toBe(false);
    expect(verifyMetaSignature(raw, sign(raw, ""), "")).toBe(false); // no secret set
  });
});

describe("sameToken", () => {
  it("matches only the exact token", () => {
    expect(sameToken("lbv_abc", "lbv_abc")).toBe(true);
    expect(sameToken("lbv_abd", "lbv_abc")).toBe(false);
    expect(sameToken("lbv_ab", "lbv_abc")).toBe(false);
    expect(sameToken(null, "lbv_abc")).toBe(false);
  });
});

describe("canReply (24-hour window)", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  it("allows replies up to exactly 24 hours after their last message", () => {
    expect(canReply("2026-12-16T11:59:00Z", now)).toBe(true);
    expect(canReply(new Date(now - REPLY_WINDOW_MS).toISOString(), now)).toBe(true);
  });
  it("blocks after 24 hours, when they never wrote, and on junk", () => {
    expect(canReply(new Date(now - REPLY_WINDOW_MS - 1000).toISOString(), now)).toBe(false);
    expect(canReply(null, now)).toBe(false);
    expect(canReply("not a date", now)).toBe(false);
  });
});

describe("parseWebhook", () => {
  it("reads incoming messages, echoes and attachments; skips reads and deletes", () => {
    const ev = parseWebhook({ object: "instagram", entry: [{ id: "BIZ", messaging: [
      { sender: { id: "U1" }, recipient: { id: "BIZ" }, timestamp: 1765886400000, message: { mid: "m1", text: "hey" } },
      { sender: { id: "BIZ" }, recipient: { id: "U1" }, timestamp: 1765886460000, message: { mid: "m2", text: "hi!", is_echo: true } },
      { sender: { id: "U2" }, recipient: { id: "BIZ" }, timestamp: 1765886500000, message: { mid: "m3", attachments: [{ type: "image" }] } },
      { sender: { id: "U1" }, recipient: { id: "BIZ" }, read: { mid: "m2" } },
      { sender: { id: "U1" }, recipient: { id: "BIZ" }, message: { mid: "m1", is_deleted: true } },
    ] }] });
    expect(ev).toEqual([
      { igUserId: "U1", direction: "in", mid: "m1", text: "hey", sentAt: new Date(1765886400000).toISOString() },
      { igUserId: "U1", direction: "out", mid: "m2", text: "hi!", sentAt: new Date(1765886460000).toISOString() },
      { igUserId: "U2", direction: "in", mid: "m3", text: "[attachment]", sentAt: new Date(1765886500000).toISOString() },
    ]);
  });
  it("ignores bodies that aren't webhook payloads", () => {
    expect(parseWebhook(null)).toEqual([]);
    expect(parseWebhook({ entry: "x" })).toEqual([]);
    expect(parseWebhook({ entry: [{ id: "BIZ", messaging: [null] }] })).toEqual([]);
  });
});
