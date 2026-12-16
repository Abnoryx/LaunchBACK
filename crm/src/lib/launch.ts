// Launch plan and onboarding checklist: parsing what the owner types in Settings, and the dated follow-ups.
import { addDays } from "./terms";
export type PlanStep = { day: number; title: string };
export const STATUSES = ["building", "prelaunch", "live", "evergreen", "paused", "ended"] as const;
export const STATUS_LABEL: Record<(typeof STATUSES)[number], string> = { building: "Building", prelaunch: "Pre-launch", live: "Live", evergreen: "Evergreen", paused: "Paused", ended: "Ended" };

/** "-14 | Teaser story" per line -> steps, sorted by day. Errors name the line. */
export function parsePlan(text: string): { steps: PlanStep[] } | { error: string } {
  const steps: PlanStep[] = [];
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 60) return { error: "Keep the plan to 60 steps or fewer." };
  for (const [i, l] of lines.entries()) {
    const m = /^([+-]?\d{1,3})\s*\|\s*(.+)$/.exec(l);
    if (!m) return { error: `Line ${i + 1}: write it as "day | step", e.g. "-3 | Countdown story".` };
    const day = Number(m[1]), title = m[2].trim();
    if (day < -60 || day > 60) return { error: `Line ${i + 1}: the day must be between -60 and 60.` };
    if (title.length > 200) return { error: `Line ${i + 1}: keep the step under 200 characters.` };
    steps.push({ day, title });
  }
  return { steps: steps.sort((a, b) => a.day - b.day) };
}
export const planText = (steps: PlanStep[]) => steps.map((s) => `${s.day > 0 ? "+" : ""}${s.day} | ${s.title}`).join("\n");

export function parseChecklist(text: string): { items: string[] } | { error: string } {
  const items = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (items.length > 30) return { error: "Keep the checklist to 30 items or fewer." };
  const long = items.findIndex((i) => i.length > 200);
  if (long >= 0) return { error: `Line ${long + 1}: keep it under 200 characters.` };
  return { items };
}

/** Day labels relative to launch: "Day -3", "Launch day", "Day +2". */
export const dayLabel = (d: number) => (d === 0 ? "Launch day" : `Day ${d > 0 ? "+" : ""}${d}`);

/** Dated follow-ups for a launch on `launchOn` (YYYY-MM-DD): each due on its day, `hour` local time, via `toIso`. */
export function launchTasks(plan: PlanStep[], launchOn: string, dealName: string, toIso: (ymd: string) => string) {
  return plan.map((s) => ({ title: `${dealName}: ${dayLabel(s.day)} · ${s.title}`.slice(0, 200), due_at: toIso(addDays(launchOn, s.day)) }));
}
