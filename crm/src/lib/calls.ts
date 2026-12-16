export type Call = { id: string; creator_id: string; scheduled_at: string; status: "scheduled" | "done" | "no_show" | "cancelled"; duration_min: number | null; notes: string | null };
export const CALL_LABEL: Record<Call["status"], string> = { scheduled: "Booked", done: "Happened", no_show: "No-show", cancelled: "Cancelled" };

/** Share of booked calls that happened, out of those that are over (happened or no-show). Null when none are over. */
export function showRate(calls: { status: string }[]): { rate: number | null; done: number; noShow: number } {
  const done = calls.filter((c) => c.status === "done").length;
  const noShow = calls.filter((c) => c.status === "no_show").length;
  return { rate: done + noShow ? Math.round((done / (done + noShow)) * 100) : null, done, noShow };
}

/** Calls still marked booked whose time has passed: they need a Happened or No-show. */
export const needsOutcome = <T extends { status: string; scheduled_at: string }>(calls: T[], now = Date.now()) =>
  calls.filter((c) => c.status === "scheduled" && new Date(c.scheduled_at).getTime() < now);

/** A call can only be marked Happened or No-show once its time has come. */
export const outcomeTooEarly = (status: string, scheduledAt: string, now = Date.now()) =>
  (status === "done" || status === "no_show") && new Date(scheduledAt).getTime() > now;
