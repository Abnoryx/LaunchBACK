import { createHash, randomBytes } from "node:crypto";

/** A private creator-page link: the token goes in the URL, only its SHA-256 is stored. */
export function newPortalToken() {
  const token = randomBytes(24).toString("base64url");
  return { token, hash: hashPortalToken(token) };
}
export const hashPortalToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const validPortalToken = (t: string) => /^[A-Za-z0-9_-]{32}$/.test(t);
