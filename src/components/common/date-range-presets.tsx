import { allDates, datePresets, type DateRange } from "@/utils/date-ranges";

/** Quick date filters: Today, This week, This month… `allowAll` adds "All dates" for lists. */
export function DateRangePresets({
  value,
  onSelect,
  allowAll = false,
}: {
  value: DateRange;
  onSelect: (range: DateRange) => void;
  allowAll?: boolean;
}) {
  return (
    <div aria-label="Quick date filters" className="flex flex-wrap gap-2" role="group">
      {[...datePresets, ...(allowAll ? [allDates] : [])].map((preset) => {
        const range = preset.range();
        const active = range.from === value.from && range.to === value.to;
        return (
          <button
            aria-pressed={active}
            className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
              active
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
            }`}
            key={preset.label}
            onClick={() => onSelect(range)}
            type="button"
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}

/** Shown when a dated list has no rows, since older records may only be hidden by the dates. */
export function NoRecordsForDates({ onShowAll }: { onShowAll: () => void }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="text-sm font-semibold">Nothing found for these dates</p>
      <button
        className="mt-1 text-xs font-semibold text-primary hover:underline"
        onClick={onShowAll}
        type="button"
      >
        Show all dates
      </button>
    </div>
  );
}
