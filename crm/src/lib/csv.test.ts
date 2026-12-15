import { it, expect } from "vitest";
import { parseCsv, toCsv } from "./csv";

it("toCsv quotes, escapes, neutralises formulas and round-trips through parseCsv", () => {
  const out = toCsv(["Name", "Note", "Amount"], [["Ava, Jr", 'said "hi"\nbye', 12.5], ["=HYPERLINK(\"x\")", "-5 off", -5], [null, undefined, 0]]);
  expect(out).toBe('Name,Note,Amount\r\n"Ava, Jr","said ""hi""\nbye",12.5\r\n"\'=HYPERLINK(""x"")",\'-5 off,-5\r\n,,0\r\n');
  expect(parseCsv(out)).toEqual([
    { Name: "Ava, Jr", Note: 'said "hi"\nbye', Amount: "12.5" },
    { Name: "'=HYPERLINK(\"x\")", Note: "'-5 off", Amount: "-5" },
    { Name: "", Note: "", Amount: "0" },
  ]);
});
