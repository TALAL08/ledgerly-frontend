import { Search, X } from "lucide-react";

const inputClasses =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25";

export function ListSearchInput({
  id,
  value,
  onChange,
  placeholder,
  label = "Search",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
}) {
  return (
    <div className="flex-1">
      <label className="mb-1.5 block text-xs font-semibold" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          size={15}
        />
        <input
          autoComplete="off"
          className={`${inputClasses} pl-9 pr-9 [&::-webkit-search-cancel-button]:appearance-none`}
          id={id}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          type="search"
          value={value}
        />
        {value && (
          <button
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition hover:bg-muted"
            onClick={() => onChange("")}
            type="button"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

export function ListPagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="flex items-center justify-between border-t border-border/70 px-6 py-3">
      <p className="text-[11px] text-muted-foreground">
        {total} record{total === 1 ? "" : "s"} · page {Math.min(page, totalPages)} of {totalPages}
      </p>
      <div className="flex items-center gap-2">
        <button
          className="rounded-lg border border-input bg-card px-3 py-1.5 text-[11px] font-medium shadow-sm transition hover:bg-muted disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          type="button"
        >
          Previous
        </button>
        <button
          className="rounded-lg border border-input bg-card px-3 py-1.5 text-[11px] font-medium shadow-sm transition hover:bg-muted disabled:opacity-40"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          type="button"
        >
          Next
        </button>
      </div>
    </div>
  );
}
