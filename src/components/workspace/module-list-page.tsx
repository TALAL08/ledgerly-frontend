import {
  ArrowDownLeft,
  ArrowUpRight,
  CirclePlus,
  Eye,
  ListChecks,
  Pencil,
  Trash2,
} from "lucide-react";
import { getConfiguredCurrency } from "@/services/api/apiConfig";

import { DateRangePresets, NoRecordsForDates } from "@/components/common/date-range-presets";
import { ListPagination, ListSearchInput } from "@/components/common/list-controls";
import { PartyLink } from "@/components/common/party-link";
import { ProductLink } from "@/components/common/product-link";
import { AppShell } from "@/components/layout/app-shell";
import type { WorkspaceListRow, WorkspacePageData } from "@/types/common.types";
import { allDates, type DateRange } from "@/utils/date-ranges";
import { formatAmount } from "@/utils/format";

export type WorkspaceModuleKey =
  | "customers"
  | "vendors"
  | "products"
  | "sales"
  | "purchases"
  | "customerPayments"
  | "vendorPayments";

const moduleCopy: Record<
  WorkspaceModuleKey,
  { title: string; description: string; amountLabel: string }
> = {
  customers: {
    title: "Customers",
    description: "Keep customer details and outstanding balances in one place.",
    amountLabel: "Balance due",
  },
  vendors: {
    title: "Vendors",
    description: "Track your suppliers, recent purchases, and amounts to pay.",
    amountLabel: "Balance due",
  },
  products: {
    title: "Products",
    description: "Keep an eye on your catalog, stock levels, and selling prices.",
    amountLabel: "Unit price",
  },
  sales: {
    title: "Sales",
    description: "Review customer invoices and follow the status of each sale.",
    amountLabel: "Total",
  },
  purchases: {
    title: "Purchases",
    description: "Track supplier orders and the stock expected into your business.",
    amountLabel: "Total",
  },
  customerPayments: {
    title: "Customer payments",
    description: "Record and review money received from customers.",
    amountLabel: "Received",
  },
  vendorPayments: {
    title: "Vendor payments",
    description: "Record and review money paid to vendors.",
    amountLabel: "Paid",
  },
};

function statusTone(status: string): string {
  if (["Paid", "Completed", "Received", "Active", "In stock"].includes(status)) {
    return "bg-success/10 text-success";
  }
  if (["Overdue", "Failed", "Out of stock"].includes(status)) {
    return "bg-destructive/10 text-destructive";
  }
  if (["Low stock"].includes(status)) return "bg-warning/10 text-warning";
  return "bg-muted text-muted-foreground";
}

export interface ModuleListCrud {
  onAdd: () => void;
  onView?: (id: string) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string, label: string) => void;
  addLabel: string;
}

export interface ModuleListSearch {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

/** Only for lists of dated records, such as payments. */
export interface ModuleListDates {
  value: DateRange;
  onChange: (value: DateRange) => void;
}

export interface ModuleListPagination {
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function ModuleListPage({
  module,
  data,
  crud,
  search,
  dates,
  pagination,
}: {
  module: WorkspaceModuleKey;
  data: WorkspacePageData;
  crud?: ModuleListCrud;
  search?: ModuleListSearch;
  dates?: ModuleListDates;
  pagination?: ModuleListPagination;
}) {
  const copy = moduleCopy[module];
  const dated = Boolean(dates?.value.from || dates?.value.to);

  return (
    <AppShell>
      <div className="space-y-7">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">
              Business records
            </p>
            <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
              {copy.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              {copy.description}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {crud && (
              <button
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                onClick={crud.onAdd}
                type="button"
              >
                <CirclePlus aria-hidden="true" size={16} />
                {crud.addLabel}
              </button>
            )}
          </div>
        </section>

        <section aria-label={`${copy.title} overview`} className="grid gap-3 sm:grid-cols-3">
          <MetricCard
            icon={ListChecks}
            label="Records"
            value={String(data.total)}
            detail={dated ? "For the selected dates" : "Total saved"}
          />
          <MetricCard
            icon={CirclePlus}
            label="Currency"
            value={getConfiguredCurrency()}
            detail="Business currency"
          />
        </section>

        {search && (
          <section className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
            <ListSearchInput
              id={`${module}-search`}
              onChange={search.onChange}
              placeholder={search.placeholder}
              value={search.value}
            />
            {dates && (
              <>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(["from", "to"] as const).map((key) => (
                    <div key={key}>
                      <label
                        className="mb-1.5 block text-xs font-semibold"
                        htmlFor={`${module}-${key}`}
                      >
                        {key === "from" ? "From" : "To"}
                      </label>
                      <input
                        className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25"
                        id={`${module}-${key}`}
                        onChange={(event) =>
                          dates.onChange({ ...dates.value, [key]: event.target.value })
                        }
                        type="date"
                        value={dates.value[key]}
                      />
                    </div>
                  ))}
                </div>
                <DateRangePresets allowAll onSelect={dates.onChange} value={dates.value} />
              </>
            )}
          </section>
        )}

        <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-[13px] font-semibold">{copy.title} list</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">{data.total} records</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <ArrowUpRight aria-hidden="true" size={13} /> Amounts shown in{" "}
              {getConfiguredCurrency()}
            </span>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-muted/45">
                <tr className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  <th className="px-6 py-3 font-semibold">Record</th>
                  {data.partyColumn && (
                    <th className="px-4 py-3 font-semibold">{data.partyColumn}</th>
                  )}
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Latest activity</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 text-right font-semibold">
                    {copy.amountLabel} · {getConfiguredCurrency()}
                  </th>
                  {crud && (crud.onEdit || crud.onDelete || crud.onView) && (
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {data.rows.map((row) => (
                  <tr className="transition hover:bg-muted/35" key={row.id}>
                    <td className="px-6 py-4">
                      <p className="text-[12px] font-semibold">
                        <RowName data={data} row={row} />
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">{row.secondary}</p>
                    </td>
                    {data.partyColumn && (
                      <td className="px-4 py-4">
                        <p className="text-[12px] font-medium">
                          <RowParty row={row} />
                        </p>
                        {(row.partyDetail || row.direction) && (
                          <p className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                            <DirectionBadge direction={row.direction} />
                            {row.partyDetail}
                          </p>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-4 text-[11px] text-muted-foreground">{row.reference}</td>
                    <td className="px-4 py-4 text-[11px] text-muted-foreground">{row.activity}</td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusTone(row.status)}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td
                      className={`px-6 py-4 text-right text-[12px] font-semibold tabular-nums ${amountTone(row.direction)}`}
                    >
                      <SignedAmount row={row} />
                    </td>
                    {crud && (crud.onEdit || crud.onDelete || crud.onView) && (
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {crud.onView && (
                            <button
                              aria-label={`View ${row.primary}`}
                              className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                              onClick={() => crud.onView?.(row.id)}
                              type="button"
                            >
                              <Eye size={14} />
                            </button>
                          )}
                          {crud.onEdit && crud.onDelete && (
                            <>
                              <button
                                aria-label={`Edit ${row.primary}`}
                                className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                                onClick={() => crud.onEdit?.(row.id)}
                                type="button"
                              >
                                <Pencil size={14} />
                              </button>
                              <button
                                aria-label={`Delete ${row.primary}`}
                                className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => crud.onDelete?.(row.id, row.primary)}
                                type="button"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-border/60 md:hidden">
            {data.rows.map((row) => (
              <article className="space-y-3 px-5 py-4" key={row.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-semibold">
                      <RowName data={data} row={row} />
                    </p>
                    {data.partyColumn && row.party && (
                      <p className="mt-1 flex items-center gap-1.5 text-[11px] font-medium">
                        <span className="truncate">
                          <RowParty row={row} />
                        </span>
                        <DirectionBadge direction={row.direction} />
                        {row.partyDetail && (
                          <span className="shrink-0 text-[10px] font-normal text-muted-foreground">
                            {row.partyDetail}
                          </span>
                        )}
                      </p>
                    )}
                    <p className="mt-1 truncate text-[10px] text-muted-foreground">
                      {row.secondary}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusTone(row.status)}`}
                  >
                    {row.status}
                  </span>
                </div>
                <div className="flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] text-muted-foreground">
                      {row.reference} · {row.activity}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">{copy.amountLabel}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-[12px] font-semibold tabular-nums ${amountTone(row.direction)}`}
                    >
                      <SignedAmount row={row} />
                    </p>
                    {crud && (crud.onEdit || crud.onDelete || crud.onView) && (
                      <div className="flex items-center gap-1">
                        {crud.onView && (
                          <button
                            aria-label={`View ${row.primary}`}
                            className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                            onClick={() => crud.onView?.(row.id)}
                            type="button"
                          >
                            <Eye size={14} />
                          </button>
                        )}
                        {crud.onEdit && crud.onDelete && (
                          <>
                            <button
                              aria-label={`Edit ${row.primary}`}
                              className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                              onClick={() => crud.onEdit?.(row.id)}
                              type="button"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              aria-label={`Delete ${row.primary}`}
                              className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => crud.onDelete?.(row.id, row.primary)}
                              type="button"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {data.rows.length === 0 && dates && dated && (
            <NoRecordsForDates onShowAll={() => dates.onChange(allDates.range())} />
          )}
          {data.rows.length === 0 &&
            !dated &&
            (search?.value.trim() ? (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-semibold">No matches</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Nothing matches “{search.value.trim()}”. Try another name.
                </p>
              </div>
            ) : (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-semibold">Nothing here yet</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  New records will appear here once you add them.
                </p>
              </div>
            ))}

          {pagination && data.total > pagination.pageSize && (
            <ListPagination
              onPageChange={pagination.onPageChange}
              page={pagination.page}
              pageSize={pagination.pageSize}
              total={data.total}
            />
          )}
        </section>
      </div>
    </AppShell>
  );
}

/** On customer and vendor lists the record itself is the party, so its name opens the ledger; a product opens its purchases. */
function RowName({ row, data }: { row: WorkspaceListRow; data: WorkspacePageData }) {
  if (row.productId) return <ProductLink id={row.productId}>{row.primary}</ProductLink>;
  if (data.partyColumn || !row.ledger) return <>{row.primary}</>;
  return <PartyLink {...row.ledger}>{row.primary}</PartyLink>;
}

function RowParty({ row }: { row: WorkspaceListRow }) {
  if (!row.ledger) return <>{row.party || "—"}</>;
  return <PartyLink {...row.ledger}>{row.party}</PartyLink>;
}

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof ListChecks;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <article className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] text-muted-foreground">{label}</p>
        <p className="mt-0.5 truncate text-[14px] font-semibold">{value}</p>
        <p className="mt-0.5 text-[9px] text-muted-foreground">{detail}</p>
      </div>
    </article>
  );
}

/** "In" for money received (customer payments), "Out" for money paid (vendor payments). */
function DirectionBadge({ direction }: { direction: WorkspaceListRow["direction"] }) {
  if (!direction) return null;
  const incoming = direction === "in";
  const Icon = incoming ? ArrowDownLeft : ArrowUpRight;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
        incoming ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
      }`}
      title={incoming ? "Money received" : "Money paid"}
    >
      <Icon aria-hidden="true" size={10} strokeWidth={2.5} />
      {incoming ? "In" : "Out"}
    </span>
  );
}

function amountTone(direction: WorkspaceListRow["direction"]): string {
  if (direction === "in") return "text-success";
  if (direction === "out") return "text-destructive";
  return "";
}

function SignedAmount({ row }: { row: WorkspaceListRow }) {
  const sign = row.direction === "in" ? "+" : row.direction === "out" ? "−" : "";
  return (
    <>
      {sign && <span aria-hidden="true">{sign} </span>}
      {formatAmount(row.amount)}
      {row.direction && (
        <span className="sr-only">{row.direction === "in" ? " received" : " paid"}</span>
      )}
    </>
  );
}
