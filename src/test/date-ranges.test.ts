import { describe, expect, it } from "vitest";

import { datePresets, todayRange } from "@/utils/date-ranges";

const rangeOf = (label: string, now: Date) =>
  datePresets.find((preset) => preset.label === label)?.range(now);

describe("date presets", () => {
  it("uses the local calendar date for today, also just after midnight", () => {
    expect(todayRange(new Date(2026, 11, 29, 0, 30))).toEqual({
      from: "2026-12-29",
      to: "2026-12-29",
    });
  });

  it("starts the week on Monday", () => {
    expect(rangeOf("This week", new Date(2026, 11, 28))?.from).toBe("2026-12-28"); // Monday
    expect(rangeOf("This week", new Date(2027, 0, 3))).toEqual({
      from: "2026-12-28",
      to: "2027-01-03", // Sunday, across the year end
    });
  });

  it("covers the full Monday to Sunday before this week", () => {
    const lastWeek = { from: "2026-12-21", to: "2026-12-27" };
    expect(rangeOf("Last week", new Date(2026, 11, 28))).toEqual(lastWeek); // Monday
    expect(rangeOf("Last week", new Date(2027, 0, 3))).toEqual(lastWeek); // Sunday
    expect(rangeOf("Last week", new Date(2027, 0, 4))).toEqual({
      from: "2026-12-28",
      to: "2027-01-03", // across the year end
    });
  });

  it("covers the whole of last year", () => {
    expect(rangeOf("Last year", new Date(2027, 0, 1))).toEqual({
      from: "2026-01-01",
      to: "2026-12-31",
    });
  });

  it("covers this month, last month and this year", () => {
    const now = new Date(2027, 0, 15);
    expect(rangeOf("This month", now)).toEqual({ from: "2027-01-01", to: "2027-01-15" });
    expect(rangeOf("Last month", now)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(rangeOf("This year", now)).toEqual({ from: "2027-01-01", to: "2027-01-15" });
  });
});
