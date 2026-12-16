import { describe, expect, it } from "vitest";
import { parsePlan, planText, parseChecklist, launchTasks, dayLabel } from "./launch";
import { addDays } from "./terms";

describe("launch plan", () => {
  it("parses and sorts 'day | step' lines and round-trips", () => {
    const r = parsePlan("+1 | Thank buyers\n\n-14|Teaser\n0 | Launch!");
    expect(r).toEqual({ steps: [{ day: -14, title: "Teaser" }, { day: 0, title: "Launch!" }, { day: 1, title: "Thank buyers" }] });
    if ("steps" in r) expect(planText(r.steps)).toBe("-14 | Teaser\n0 | Launch!\n+1 | Thank buyers");
  });
  it("explains bad lines", () => {
    expect(parsePlan("Teaser story")).toEqual({ error: 'Line 1: write it as "day | step", e.g. "-3 | Countdown story".' });
    expect(parsePlan("0 | ok\n90 | far")).toEqual({ error: "Line 2: the day must be between -60 and 60." });
    expect("error" in parsePlan(Array(61).fill("1 | x").join("\n"))).toBe(true);
    expect(parsePlan("")).toEqual({ steps: [] });
  });
  it("checklist lines", () => {
    expect(parseChecklist(" a \n\nb")).toEqual({ items: ["a", "b"] });
    expect(parseChecklist("x".repeat(201))).toEqual({ error: "Line 1: keep it under 200 characters." });
  });
  it("dates follow-ups around the launch day, across month ends", () => {
    expect(addDays("2027-01-02", -3)).toBe("2026-12-30");
    expect(dayLabel(0)).toBe("Launch day"); expect(dayLabel(-2)).toBe("Day -2"); expect(dayLabel(3)).toBe("Day +3");
    const t = launchTasks([{ day: -3, title: "Countdown" }, { day: 0, title: "Go" }], "2027-01-02", "Glute course", (d) => `${d}T15:00:00.000Z`);
    expect(t).toEqual([{ title: "Glute course: Day -3 · Countdown", due_at: "2026-12-30T15:00:00.000Z" }, { title: "Glute course: Launch day · Go", due_at: "2027-01-02T15:00:00.000Z" }]);
  });
});
