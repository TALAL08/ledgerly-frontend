/** Inclusive dates as yyyy-MM-dd. Empty strings mean no limit. */
export interface DateRange {
  from: string;
  to: string;
}

/** The calendar date where the user is, not the UTC date. */
export const toIsoDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export function todayRange(now = new Date()): DateRange {
  const today = toIsoDate(now);
  return { from: today, to: today };
}

const range = (from: Date, to: Date): DateRange => ({ from: toIsoDate(from), to: toIsoDate(to) });

export interface DatePreset {
  label: string;
  range: (now?: Date) => DateRange;
}

/** Weeks start on Monday. */
const daysSinceMonday = (date: Date) => (date.getDay() + 6) % 7;

export const datePresets: DatePreset[] = [
  { label: "Today", range: todayRange },
  {
    label: "This week",
    range: (now = new Date()) =>
      range(new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysSinceMonday(now)), now),
  },
  {
    label: "Last week",
    range: (now = new Date()) => {
      const monday = now.getDate() - daysSinceMonday(now);
      return range(
        new Date(now.getFullYear(), now.getMonth(), monday - 7),
        new Date(now.getFullYear(), now.getMonth(), monday - 1),
      );
    },
  },
  {
    label: "This month",
    range: (now = new Date()) => range(new Date(now.getFullYear(), now.getMonth(), 1), now),
  },
  {
    label: "Last month",
    range: (now = new Date()) =>
      range(
        new Date(now.getFullYear(), now.getMonth() - 1, 1),
        new Date(now.getFullYear(), now.getMonth(), 0),
      ),
  },
  {
    label: "This year",
    range: (now = new Date()) => range(new Date(now.getFullYear(), 0, 1), now),
  },
  {
    label: "Last year",
    range: (now = new Date()) =>
      range(new Date(now.getFullYear() - 1, 0, 1), new Date(now.getFullYear() - 1, 11, 31)),
  },
];

/** For lists, which can also show everything. Reports always need a start and an end date. */
export const allDates: DatePreset = { label: "All dates", range: () => ({ from: "", to: "" }) };
