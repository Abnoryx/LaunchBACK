import { timingSafeEqual } from "node:crypto";

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
export function cronAllowed(req: Request): boolean {
  const want = process.env.CRON_SECRET ? `Bearer ${process.env.CRON_SECRET}` : null;
  const got = req.headers.get("authorization") ?? "";
  return !!want && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
}
