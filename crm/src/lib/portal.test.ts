import { expect, it } from "vitest";
import { newPortalToken, hashPortalToken, validPortalToken } from "./portal";

it("makes unguessable tokens and stores only a hash", () => {
  const a = newPortalToken(), b = newPortalToken();
  expect(a.token).not.toBe(b.token);
  expect(validPortalToken(a.token)).toBe(true);
  expect(a.hash).toBe(hashPortalToken(a.token));
  expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
  expect(validPortalToken("short")).toBe(false);
  expect(validPortalToken("x".repeat(31) + "/")).toBe(false);
});
