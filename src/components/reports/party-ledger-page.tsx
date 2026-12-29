import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ArrowLeft, FileSpreadsheet, Loader2, Printer, RefreshCw } from "lucide-react";
import { useState } from "react";

import { DateRangePresets } from "@/components/common/date-range-presets";
import { ItemCells, ItemHeadings } from "@/components/common/item-cells";
import { ledgerPath } from "@/components/common/party-link";
import { AppShell } from "@/components/layout/app-shell";
import { type LedgerParty, PartyBalances } from "@/components/reports/party-balances";
import { useBill } from "@/components/workspace/bill-dialog";
import { PartySelect } from "@/components/workspace/party-select";
import { fetchAllPages } from "@/services/api/fetchAllPages";
import { customerService } from "@/services/customer/customerService";
import { settingsService } from "@/services/settings/settingsService";
import { vendorService } from "@/services/vendor/vendorService";
import type { LedgerStatementDto } from "@/types/ledger-statement.types";
import {
  exportStatementExcel,
  exportStatementPdf,
  type LedgerPartyKind,
} from "@/utils/ledger-statement-export";
import { type DateRange, todayRange } from "@/utils/date-ranges";
import { formatAmount, formatShortDate } from "@/utils/format";

const partyCopy: Record<
  LedgerPartyKind,
  { title: string; noun: string; plural: string; intro: string; debit: string; credit: string }
> = {
  customer: {
    title: "Customer ledger",
    noun: "customer",
    plural: "customers",
    intro:
      "What every customer owes. Open a name for their dated statement: invoices, payments, and running balance.",
    debit: "Total debit (invoices)",
    credit: "Total credit (payments)",
  },
  vendor: {
    title: "Vendor ledger",
    noun: "vendor",
    plural: "vendors",
    intro:
      "What you owe every vendor. Open a name for their dated statement: purchases with kg and price, payments, and running balance.",
    debit: "Total debit (purchases)",
    credit: "Total credit (payments)",
  },
};

const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

/** Without a party: everyone's balance. With one (from the address): that party's statement. */
export function PartyLedgerPage({
  kind,
  partyId,
}: {
  kind: LedgerPartyKind;
  partyId?: string | undefined;
}) {
  const copy = partyCopy[kind];
  const navigate = useNavigate();
  const [{ from, to }, setDates] = useState(() => todayRange());
  // The range the statement on screen was built for; the inputs may already show another one.
  const [range, setRange] = useState({ from, to });
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [exportFailure, setExportFailure] = useState<string | null>(null);

  const customersQuery = useQuery({
    queryKey: [copy.plural, "ledger-picker"],
    // Every party, not just the first page, so the search can find all of them.
    queryFn: (): Promise<LedgerParty[]> =>
      kind === "vendor"
        ? fetchAllPages((params) => vendorService.getAll(params))
        : fetchAllPages((params) => customerService.getAll(params)),
  });
  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: () => settingsService.get(),
  });
  const statementQuery = useQuery({
    queryKey: [copy.plural, "statement", partyId, range],
    queryFn: () =>
      (kind === "vendor" ? vendorService : customerService).getStatement(
        partyId as string,
        range.from,
        range.to,
      ),
    enabled: Boolean(partyId),
  });
  const statement = partyId ? statementQuery.data : undefined;

  function openParty(id: string) {
    setExportFailure(null);
    void navigate({ to: ledgerPath(kind), search: id ? { party: id } : {} });
  }

  function generate() {
    const error =
      !from || !to
        ? "Choose both a start and an end date."
        : from > to
          ? "The start date cannot be after the end date."
          : null;
    setRangeError(error);
    if (error) return;
    if (from === range.from && to === range.to) void statementQuery.refetch();
    else setRange({ from, to });
  }

  function applyPreset(next: DateRange) {
    setRangeError(null);
    setDates(next);
    setRange(next);
  }

  const customers = customersQuery.data ?? [];
  const businessName = settingsQuery.data?.businessName || "Ledgerly";

  function runExport(action: () => void) {
    try {
      setExportFailure(null);
      action();
    } catch (error) {
      setExportFailure(
        error instanceof Error ? error.message : "The statement could not be exported.",
      );
    }
  }

  const actionError =
    rangeError ?? exportFailure ?? statementQuery.error?.message ?? customersQuery.error?.message;

  return (
    <AppShell>
      <div className="space-y-7">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">Reports</p>
          <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
            {copy.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{copy.intro}</p>
        </section>

        <section
          aria-label="Statement filters"
          className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm"
        >
          <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div>
              <label
                className="text-[11px] font-medium text-muted-foreground"
                htmlFor="ledger-customer"
              >
                {capitalize(copy.noun)}
              </label>
              <div className="mt-1.5">
                <PartySelect
                  emptyLabel={`All ${copy.plural}`}
                  id="ledger-customer"
                  loading={customersQuery.isLoading}
                  noun={copy.noun}
                  onChange={openParty}
                  parties={customers}
                  placeholder={`All ${copy.plural}`}
                  value={partyId ?? ""}
                />
              </div>
            </div>
            <DateField
              error={null}
              id="ledger-from"
              label="From date"
              onChange={(value) => setDates((current) => ({ ...current, from: value }))}
              value={from}
            />
            <DateField
              error={null}
              id="ledger-to"
              label="To date"
              onChange={(value) => setDates((current) => ({ ...current, to: value }))}
              value={to}
            />
            <div className="flex items-end">
              <button
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[13px] font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
                disabled={!partyId || statementQuery.isFetching}
                onClick={generate}
                type="button"
              >
                {statementQuery.isFetching ? (
                  <Loader2 aria-hidden="true" className="animate-spin" size={15} />
                ) : null}
                Generate
              </button>
            </div>
          </div>
          <div className="mt-3">
            <DateRangePresets onSelect={applyPreset} value={range} />
          </div>
          {actionError && (
            <p className="mt-3 text-[12px] text-destructive" role="alert">
              {actionError}
            </p>
          )}
        </section>

        {partyId && (
          <button
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary hover:underline"
            onClick={() => openParty("")}
            type="button"
          >
            <ArrowLeft aria-hidden="true" size={14} /> All {copy.plural}
          </button>
        )}

        {statement && (
          <StatementReport
            copy={copy}
            kind={kind}
            onExcel={() => runExport(() => exportStatementExcel(statement, businessName, kind))}
            onPdf={() => runExport(() => exportStatementPdf(statement, businessName, kind))}
            onRegenerate={generate}
            statement={statement}
          />
        )}

        {!partyId && customersQuery.data && <PartyBalances kind={kind} parties={customers} />}

        {((partyId && statementQuery.isPending) || (!partyId && customersQuery.isPending)) && (
          <section className="rounded-2xl border border-border/80 bg-card px-6 py-16 text-center text-xs text-muted-foreground">
            Loading…
          </section>
        )}
      </div>
    </AppShell>
  );
}

function StatementReport({
  statement,
  kind,
  copy,
  onPdf,
  onExcel,
  onRegenerate,
}: {
  statement: LedgerStatementDto;
  kind: LedgerPartyKind;
  copy: (typeof partyCopy)[LedgerPartyKind];
  onPdf: () => void;
  onExcel: () => void;
  onRegenerate: () => void;
}) {
  const { openBill, billDialog } = useBill();
  // Vendors' bills list what was bought: product, kg and price per kg.
  const showItems = kind === "vendor";
  const labelSpan = showItems ? 6 : 3;
  return (
    <>
      {billDialog}
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[17px] font-semibold">
            {statement.customer.name}
            {statement.customer.company ? (
              <span className="ml-2 text-[13px] font-normal text-muted-foreground">
                {statement.customer.company}
              </span>
            ) : null}
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {formatShortDate(statement.from)} – {formatShortDate(statement.to)} ·{" "}
            {statement.rows.length} {statement.rows.length === 1 ? "entry" : "entries"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-[12px] font-medium shadow-sm transition hover:bg-muted"
            onClick={onRegenerate}
            type="button"
          >
            <RefreshCw aria-hidden="true" size={14} /> Regenerate
          </button>
          <button
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-[12px] font-medium shadow-sm transition hover:bg-muted"
            onClick={onPdf}
            type="button"
          >
            <Printer aria-hidden="true" size={14} /> PDF
          </button>
          <button
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-[12px] font-medium shadow-sm transition hover:bg-muted"
            onClick={onExcel}
            type="button"
          >
            <FileSpreadsheet aria-hidden="true" size={14} /> Excel
          </button>
        </div>
      </section>

      <section
        aria-label={`${capitalize(copy.noun)} details`}
        className="grid gap-3 md:grid-cols-3"
      >
        <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
          <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {capitalize(copy.noun)}
          </p>
          <p className="mt-1.5 text-[13px] font-semibold">{statement.customer.name}</p>
          {statement.customer.company && (
            <p className="text-[11px] text-muted-foreground">{statement.customer.company}</p>
          )}
          {statement.customer.phone && (
            <p className="text-[11px] text-muted-foreground">{statement.customer.phone}</p>
          )}
        </div>
        <BalanceCard label="Opening balance" amount={statement.openingBalance} tone="neutral" />
        <BalanceCard label="Closing balance" amount={statement.closingBalance} tone="strong" />
      </section>

      <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className={`w-full text-left ${showItems ? "min-w-[1080px]" : "min-w-[720px]"}`}>
            <thead className="bg-muted/45">
              <tr className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Reference No.</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                {showItems && <ItemHeadings />}
                <th className="px-4 py-3 text-right font-semibold">Debit</th>
                <th className="px-4 py-3 text-right font-semibold">Credit</th>
                <th className="px-5 py-3 text-right font-semibold">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              <tr className="bg-muted/30">
                <td className="px-5 py-3 text-[11px] text-muted-foreground" colSpan={2}>
                  Opening balance
                </td>
                <td className="px-4 py-3 text-[11px] text-muted-foreground">
                  Before {formatShortDate(statement.from)}
                </td>
                {showItems && <td colSpan={3} />}
                <td className="px-4 py-3" />
                <td className="px-4 py-3" />
                <td className="px-5 py-3 text-right text-[12px] font-semibold tabular-nums">
                  {formatAmount(statement.openingBalance)}
                </td>
              </tr>
              {statement.rows.map((row, index) => (
                <tr
                  className="transition hover:bg-muted/35"
                  key={`${row.date}-${row.reference}-${index}`}
                >
                  <td className="px-5 py-3 text-[12px]">{formatShortDate(row.date)}</td>
                  <td className="px-4 py-3 text-[11px] text-muted-foreground">
                    {row.documentId ? (
                      <button
                        className="font-semibold text-foreground underline-offset-2 transition hover:text-primary hover:underline"
                        onClick={() =>
                          openBill(
                            kind === "vendor" ? "Purchase" : "Sale",
                            row.documentId as string,
                          )
                        }
                        title="Open bill"
                        type="button"
                      >
                        {row.reference}
                      </button>
                    ) : (
                      row.reference || "—"
                    )}
                  </td>
                  <td className="px-4 py-3 text-[12px]">{row.description}</td>
                  {showItems && <ItemCells items={row.items} />}
                  <td className="px-4 py-3 text-right text-[12px] tabular-nums">
                    {row.debit === 0 ? "" : formatAmount(row.debit)}
                  </td>
                  <td className="px-4 py-3 text-right text-[12px] tabular-nums">
                    {row.credit === 0 ? "" : formatAmount(row.credit)}
                  </td>
                  <td className="px-5 py-3 text-right text-[12px] font-semibold tabular-nums">
                    {formatAmount(row.balance)}
                  </td>
                </tr>
              ))}
              {statement.rows.length === 0 && (
                <tr>
                  <td
                    className="px-5 py-10 text-center text-[12px] text-muted-foreground"
                    colSpan={labelSpan + 3}
                  >
                    No transactions in the selected period.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/30">
                <td className="px-5 py-3 text-[12px] font-semibold" colSpan={labelSpan}>
                  Totals
                </td>
                <td className="px-4 py-3 text-right text-[12px] font-semibold tabular-nums">
                  {formatAmount(statement.totalDebit)}
                </td>
                <td className="px-4 py-3 text-right text-[12px] font-semibold tabular-nums">
                  {formatAmount(statement.totalCredit)}
                </td>
                <td className="px-5 py-3 text-right text-[13px] font-bold tabular-nums">
                  {formatAmount(statement.closingBalance)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section aria-label="Ledger summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryTile label="Opening balance" value={statement.openingBalance} />
        <SummaryTile label={copy.debit} value={statement.totalDebit} />
        <SummaryTile label={copy.credit} value={statement.totalCredit} />
        <SummaryTile highlight label="Closing balance" value={statement.closingBalance} />
      </section>
    </>
  );
}

function BalanceCard({
  label,
  amount,
  tone,
}: {
  label: string;
  amount: number;
  tone: "neutral" | "strong";
}) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm ${
        tone === "strong" ? "border-primary/30 bg-primary/5" : "border-border/80 bg-card"
      }`}
    >
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p
        className={`mt-1.5 text-[19px] font-semibold tabular-nums ${tone === "strong" ? "text-primary" : ""}`}
      >
        {formatAmount(amount)}
      </p>
    </div>
  );
}

function SummaryTile({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm ${highlight ? "border-primary/30 bg-primary/5" : "border-border/80 bg-card"}`}
    >
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-[15px] font-semibold tabular-nums">{formatAmount(value)}</p>
    </div>
  );
}

function DateField({
  label,
  id,
  value,
  onChange,
  error,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (value: string) => void;
  error: string | null;
}) {
  return (
    <div>
      <label className="text-[11px] font-medium text-muted-foreground" htmlFor={id}>
        {label}
      </label>
      <input
        className={`mt-1.5 h-10 w-full rounded-xl border bg-background px-3 text-[13px] shadow-sm outline-none transition focus:ring-2 focus:ring-primary/20 ${
          error
            ? "border-destructive focus:border-destructive"
            : "border-border focus:border-primary"
        }`}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        type="date"
        value={value}
      />
      {error && (
        <p className="mt-1 text-[11px] text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
