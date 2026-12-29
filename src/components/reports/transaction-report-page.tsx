import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Printer } from "lucide-react";
import { useState } from "react";

import { ItemCells, ItemHeadings, itemPrice } from "@/components/common/item-cells";
import { PartyLink } from "@/components/common/party-link";
import { AppShell } from "@/components/layout/app-shell";
import { useBill } from "@/components/workspace/bill-dialog";
import { transactionReportQueryOptions } from "@/services/workspace/queryOptions";
import type {
  TransactionReportDto,
  TransactionReportRowDto,
  TransactionReportType,
  TransactionTotalsDto,
} from "@/types/report.types";
import { formatAmount, formatShortDate } from "@/utils/format";

const copy: Record<TransactionReportType, { title: string; intro: string; party: string }> = {
  sales: {
    title: "Sales report",
    intro: "Every sales invoice in the period, with what has been received and what is still due.",
    party: "Customer",
  },
  purchases: {
    title: "Purchase report",
    intro: "Every purchase order in the period, with what has been paid and what is still owed.",
    party: "Vendor",
  },
  all: {
    title: "Sales & purchases",
    intro: "Sales and purchases side by side for the period, with the difference between them.",
    party: "Customer / vendor",
  },
};

const toIso = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

function defaultRange(): { from: string; to: string } {
  const today = new Date();
  return { from: toIso(new Date(today.getFullYear(), today.getMonth(), 1)), to: toIso(today) };
}

const presets: { label: string; range: () => { from: string; to: string } }[] = [
  { label: "This month", range: defaultRange },
  {
    label: "Last month",
    range: () => {
      const today = new Date();
      return {
        from: toIso(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
        to: toIso(new Date(today.getFullYear(), today.getMonth(), 0)),
      };
    },
  },
  {
    label: "This year",
    range: () => {
      const today = new Date();
      return { from: toIso(new Date(today.getFullYear(), 0, 1)), to: toIso(today) };
    },
  },
];

export function TransactionReportPage({ type }: { type: TransactionReportType }) {
  const text = copy[type];
  const [draft, setDraft] = useState(defaultRange);
  const [applied, setApplied] = useState(draft);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const report = useQuery(transactionReportQueryOptions(type, applied.from, applied.to));

  function apply(range: { from: string; to: string }) {
    if (!range.from || !range.to) {
      setRangeError("Choose both a start and an end date.");
      return;
    }
    if (range.from > range.to) {
      setRangeError("The start date cannot be after the end date.");
      return;
    }
    setRangeError(null);
    setDraft(range);
    setApplied(range);
  }

  const data = report.data;

  return (
    <AppShell>
      <div className="print-area report-print space-y-7">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">Reports</p>
          <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
            {text.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{text.intro}</p>
        </section>

        <section
          aria-label="Report filters"
          className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm print:hidden"
        >
          <form
            className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
            onSubmit={(event) => {
              event.preventDefault();
              apply(draft);
            }}
          >
            <DateField
              id="report-from"
              label="From date"
              onChange={(from) => setDraft((current) => ({ ...current, from }))}
              value={draft.from}
            />
            <DateField
              id="report-to"
              label="To date"
              onChange={(to) => setDraft((current) => ({ ...current, to }))}
              value={draft.to}
            />
            <div className="flex items-end">
              <button
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[13px] font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
                disabled={report.isFetching}
                type="submit"
              >
                {report.isFetching ? (
                  <Loader2 aria-hidden="true" className="animate-spin" size={15} />
                ) : null}
                Apply
              </button>
            </div>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {presets.map((preset) => (
              <button
                className="rounded-full border border-border bg-background px-3 py-1 text-[11px] font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
                key={preset.label}
                onClick={() => apply(preset.range())}
                type="button"
              >
                {preset.label}
              </button>
            ))}
          </div>
          {(rangeError || report.error) && (
            <p className="mt-3 text-[12px] text-destructive" role="alert">
              {rangeError ?? report.error?.message}
            </p>
          )}
        </section>

        {data && <ReportBody data={data} partyLabel={text.party} title={text.title} type={type} />}
        {!data && report.isPending && (
          <section className="rounded-2xl border border-border/80 bg-card px-6 py-16 text-center text-xs text-muted-foreground">
            Loading report…
          </section>
        )}
      </div>
    </AppShell>
  );
}

function ReportBody({
  data,
  type,
  title,
  partyLabel,
}: {
  data: TransactionReportDto;
  type: TransactionReportType;
  title: string;
  partyLabel: string;
}) {
  const { summary } = data;
  const { openBill, billDialog } = useBill();
  // The sales report has no product columns; its bills open with a click.
  const showItems = type !== "sales";
  const columns = 9 + (type === "all" ? 1 : 0) + (showItems ? 4 : 0);
  return (
    <>
      {billDialog}
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-[12px] text-muted-foreground">
          {formatShortDate(data.from)} {data.from.slice(0, 4)} – {formatShortDate(data.to)}{" "}
          {data.to.slice(0, 4)} · {data.rows.length}{" "}
          {data.rows.length === 1 ? "document" : "documents"}
        </p>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-[12px] font-medium shadow-sm transition hover:bg-muted"
            onClick={() => window.print()}
            type="button"
          >
            <Printer aria-hidden="true" size={14} /> Print
          </button>
          <button
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-[12px] font-medium shadow-sm transition hover:bg-muted"
            onClick={() => downloadCsv(data, title, partyLabel)}
            type="button"
          >
            <Download aria-hidden="true" size={14} /> CSV
          </button>
        </div>
      </section>

      <section aria-label="Report summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {type === "all" ? (
          <>
            <Tile label={`Sales (${summary.sales.count})`} value={summary.sales.net} />
            <Tile label={`Purchases (${summary.purchases.count})`} value={summary.purchases.net} />
            <Tile label="Received − paid" value={summary.sales.paid - summary.purchases.paid} />
            <Tile highlight label="Sales − purchases" value={summary.difference} />
          </>
        ) : (
          <TotalsTiles
            paidLabel={type === "sales" ? "Received" : "Paid"}
            totals={type === "sales" ? summary.sales : summary.purchases}
          />
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className={`w-full text-left ${showItems ? "min-w-[1280px]" : "min-w-[820px]"}`}>
            <thead className="bg-muted/45">
              <tr className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-5 py-3 font-semibold">Date</th>
                {type === "all" && <th className="px-4 py-3 font-semibold">Type</th>}
                <th className="px-4 py-3 font-semibold">Number</th>
                <th className="px-4 py-3 font-semibold">{partyLabel}</th>
                {showItems && <ItemHeadings />}
                {showItems && (
                  <th className="px-4 py-3 text-right font-semibold">Labour &amp; packing</th>
                )}
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 text-right font-semibold">Discount</th>
                <th className="px-4 py-3 text-right font-semibold">Net</th>
                <th className="px-4 py-3 text-right font-semibold">Paid</th>
                <th className="px-4 py-3 text-right font-semibold">Balance</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {data.rows.map((row) => (
                <ReportRow
                  key={row.id}
                  onOpen={() => openBill(row.kind, row.id)}
                  row={row}
                  showItems={showItems}
                  showKind={type === "all"}
                />
              ))}
              {data.rows.length === 0 && (
                <tr>
                  <td
                    className="px-5 py-10 text-center text-[12px] text-muted-foreground"
                    colSpan={columns}
                  >
                    Nothing recorded in the selected period.
                  </td>
                </tr>
              )}
            </tbody>
            {data.rows.length > 0 && (
              <tfoot>
                {(type === "all" ? (["sales", "purchases"] as const) : ([type] as const)).map(
                  (key) => {
                    const totals = summary[key];
                    return (
                      <tr className="border-t-2 border-border bg-muted/30" key={key}>
                        <td className="px-5 py-3 text-[12px] font-semibold" colSpan={columns - 4}>
                          {key === "sales" ? "Sales total" : "Purchases total"}
                        </td>
                        <td className="px-4 py-3 text-right text-[12px] font-semibold tabular-nums">
                          {formatAmount(totals.net)}
                        </td>
                        <td className="px-4 py-3 text-right text-[12px] font-semibold tabular-nums">
                          {formatAmount(totals.paid)}
                        </td>
                        <td className="px-4 py-3 text-right text-[12px] font-semibold tabular-nums">
                          {formatAmount(totals.balance)}
                        </td>
                        <td />
                      </tr>
                    );
                  },
                )}
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </>
  );
}

function ReportRow({
  row,
  showKind,
  showItems,
  onOpen,
}: {
  row: TransactionReportRowDto;
  showKind: boolean;
  showItems: boolean;
  onOpen: () => void;
}) {
  return (
    <tr className="transition hover:bg-muted/35">
      <td className="px-5 py-3 text-[12px]">{formatShortDate(row.date)}</td>
      {showKind && (
        <td className="px-4 py-3">
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              row.kind === "Sale" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
            }`}
          >
            {row.kind === "Sale" ? "Sale" : "Purchase"}
          </span>
        </td>
      )}
      <td className="px-4 py-3 text-[11px]">
        <button
          className="text-left font-semibold underline-offset-2 transition hover:text-primary hover:underline"
          onClick={onOpen}
          title="Open bill"
          type="button"
        >
          {row.number}
        </button>
      </td>
      <td className="px-4 py-3 text-[12px]">
        <PartyLink id={row.partyId} kind={row.kind === "Sale" ? "customer" : "vendor"}>
          {row.party}
        </PartyLink>
      </td>
      {showItems && <ItemCells items={row.items} />}
      {showItems && (
        <td className="px-4 py-3 text-right text-[12px] tabular-nums">
          {row.labourPackingCost ? formatAmount(row.labourPackingCost) : ""}
        </td>
      )}
      <td className="px-4 py-3 text-right text-[12px] tabular-nums">{formatAmount(row.total)}</td>
      <td className="px-4 py-3 text-right text-[12px] tabular-nums">
        {row.discount === 0 ? "" : formatAmount(row.discount)}
      </td>
      <td className="px-4 py-3 text-right text-[12px] font-semibold tabular-nums">
        {formatAmount(row.net)}
      </td>
      <td className="px-4 py-3 text-right text-[12px] tabular-nums">{formatAmount(row.paid)}</td>
      <td className="px-4 py-3 text-right text-[12px] tabular-nums">{formatAmount(row.balance)}</td>
      <td className="px-5 py-3">
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusTone(row.status)}`}
        >
          {row.status}
        </span>
      </td>
    </tr>
  );
}

function statusTone(status: string): string {
  if (status === "Paid") return "bg-success/10 text-success";
  if (status === "Overdue") return "bg-destructive/10 text-destructive";
  if (status === "Partially Paid") return "bg-warning/10 text-warning";
  return "bg-muted text-muted-foreground";
}

function TotalsTiles({ totals, paidLabel }: { totals: TransactionTotalsDto; paidLabel: string }) {
  return (
    <>
      <Tile label="Documents" text={String(totals.count)} />
      <Tile label="Net total" value={totals.net} />
      <Tile label={paidLabel} value={totals.paid} />
      <Tile highlight label="Outstanding" value={totals.balance} />
    </>
  );
}

function Tile({
  label,
  value,
  text,
  highlight,
}: {
  label: string;
  value?: number;
  text?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm ${highlight ? "border-primary/30 bg-primary/5" : "border-border/80 bg-card"}`}
    >
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-[15px] font-semibold tabular-nums">
        {text ?? formatAmount(value ?? 0)}
      </p>
    </div>
  );
}

function DateField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className="text-[11px] font-medium text-muted-foreground" htmlFor={id}>
        {label}
      </label>
      <input
        className="mt-1.5 h-10 w-full rounded-xl border border-border bg-background px-3 text-[13px] shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type="date"
        value={value}
      />
    </div>
  );
}

function downloadCsv(data: TransactionReportDto, title: string, partyLabel: string): void {
  const cell = (value: string | number): string => {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  const header = [
    "Date",
    "Type",
    "Number",
    partyLabel,
    "Product",
    "Kg",
    "Price",
    "Labour & packing",
    "Total",
    "Discount",
    "Net",
    "Paid",
    "Balance",
    "Status",
  ];
  const lines = [
    header,
    ...data.rows.map((row) => [
      row.date,
      row.kind,
      row.number,
      row.party,
      row.items.map((item) => item.product).join("; "),
      row.items.map((item) => item.weightKg || "").join("; "),
      row.items.map(itemPrice).join("; "),
      row.labourPackingCost ?? 0,
      row.total,
      row.discount,
      row.net,
      row.paid,
      row.balance,
      row.status,
    ]),
  ].map((line) => line.map(cell).join(","));
  const blob = new Blob([`\uFEFF${lines.join("\r\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${data.from}-to-${data.to}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}
