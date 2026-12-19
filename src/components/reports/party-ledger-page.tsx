import { useMutation, useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Loader2, Printer, RefreshCw } from "lucide-react";
import { useState } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { customerService } from "@/services/customer/customerService";
import { settingsService } from "@/services/settings/settingsService";
import { vendorService } from "@/services/vendor/vendorService";
import type { LedgerStatementDto } from "@/types/ledger-statement.types";
import {
  exportStatementExcel,
  exportStatementPdf,
  type LedgerPartyKind,
} from "@/utils/ledger-statement-export";
import { formatAmount, formatShortDate } from "@/utils/format";

const today = new Date();
const firstOfYear = new Date(today.getFullYear(), 0, 1);
const toIso = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export interface LedgerParty {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
}

const partyCopy: Record<
  LedgerPartyKind,
  { title: string; noun: string; plural: string; intro: string; debit: string; credit: string }
> = {
  customer: {
    title: "Customer ledger",
    noun: "customer",
    plural: "customers",
    intro: "A dated account statement per customer: invoices, payments, and running balance.",
    debit: "Total debit (invoices)",
    credit: "Total credit (payments)",
  },
  vendor: {
    title: "Vendor ledger",
    noun: "vendor",
    plural: "vendors",
    intro: "A dated account statement per vendor: purchase orders, payments, and running balance.",
    debit: "Total debit (purchases)",
    credit: "Total credit (payments)",
  },
};

const capitalize = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

export function PartyLedgerPage({ kind }: { kind: LedgerPartyKind }) {
  const copy = partyCopy[kind];
  const [selectedCustomer, setSelectedCustomer] = useState<LedgerParty | null>(null);
  const [from, setFrom] = useState(toIso(firstOfYear));
  const [to, setTo] = useState(toIso(today));
  const [fromError, setFromError] = useState<string | null>(null);
  const [toError, setToError] = useState<string | null>(null);
  const [statement, setStatement] = useState<LedgerStatementDto | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const customersQuery = useQuery({
    queryKey: [copy.plural, "ledger-picker"],
    queryFn: (): Promise<{ items: LedgerParty[] }> =>
      kind === "vendor"
        ? vendorService.getAll({ page: 1, pageSize: 100 })
        : customerService.getAll({ page: 1, pageSize: 100 }),
  });
  const settingsQuery = useQuery({
    queryKey: ["settings"],
    queryFn: () => settingsService.get(),
  });

  const statementMutation = useMutation({
    mutationFn: async (input: { customerId: string; from: string; to: string }) =>
      kind === "vendor"
        ? vendorService.getStatement(input.customerId, input.from, input.to)
        : customerService.getStatement(input.customerId, input.from, input.to),
    onSuccess: (data) => {
      setStatement(data);
      setActionError(null);
    },
    onError: (error: Error) => setActionError(error.message),
  });

  const customers = customersQuery.data?.items ?? [];
  const businessName = settingsQuery.data?.businessName || "Ledgerly";

  const exportError = (error: unknown): void => {
    if (error instanceof Error) setActionError(error.message);
    else setActionError("The statement could not be exported.");
  };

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
            <CustomerPicker
              customers={customers}
              noun={copy.noun}
              isLoading={customersQuery.isLoading}
              selected={selectedCustomer}
              onSelect={(customer) => {
                setSelectedCustomer(customer);
                setActionError(null);
              }}
            />
            <DateField
              error={fromError}
              id="ledger-from"
              label="From date"
              onChange={(value) => {
                setFrom(value);
                setFromError(null);
              }}
              value={from}
            />
            <DateField
              error={toError}
              id="ledger-to"
              label="To date"
              onChange={(value) => {
                setTo(value);
                setToError(null);
              }}
              value={to}
            />
            <div className="flex items-end">
              <button
                className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-[13px] font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
                disabled={statementMutation.isPending}
                onClick={() => {
                  const nextFromError = from ? null : "Start date is required.";
                  const nextToError = to ? null : "End date is required.";
                  setFromError(nextFromError);
                  setToError(nextToError);
                  if (nextFromError || nextToError || !selectedCustomer) return;
                  statementMutation.mutate({ customerId: selectedCustomer.id, from, to });
                }}
                type="button"
              >
                {statementMutation.isPending ? (
                  <Loader2 aria-hidden="true" className="animate-spin" size={15} />
                ) : null}
                Generate
              </button>
            </div>
          </div>
          {!selectedCustomer && (fromError || toError) && (
            <p className="mt-3 text-[12px] text-destructive" role="alert">
              Select a {copy.noun} to generate the ledger.
            </p>
          )}
          {actionError && (
            <p className="mt-3 text-[12px] text-destructive" role="alert">
              {actionError}
            </p>
          )}
        </section>

        {statement && (
          <StatementReport
            businessName={businessName}
            copy={copy}
            onExcel={() => {
              if (!statement) return;
              try {
                exportStatementExcel(statement, businessName, kind);
              } catch (error) {
                exportError(error);
              }
            }}
            onPdf={() => {
              if (!statement) return;
              try {
                exportStatementPdf(statement, businessName, kind);
              } catch (error) {
                exportError(error);
              }
            }}
            onRegenerate={() =>
              statementMutation.mutate({ customerId: statement.customer.id, from, to })
            }
            statement={statement}
          />
        )}

        {!statement && !statementMutation.isPending && (
          <section className="rounded-2xl border border-dashed border-border bg-card/60 px-6 py-16 text-center">
            <p className="text-sm font-semibold">No statement generated yet</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-6 text-muted-foreground">
              Pick a {copy.noun}, choose a start and end date, then select Generate to build the
              ledger.
            </p>
          </section>
        )}
      </div>
    </AppShell>
  );
}

function StatementReport({
  statement,
  copy,
  onPdf,
  onExcel,
  onRegenerate,
}: {
  statement: LedgerStatementDto;
  businessName: string;
  copy: (typeof partyCopy)[LedgerPartyKind];
  onPdf: () => void;
  onExcel: () => void;
  onRegenerate: () => void;
}) {
  return (
    <>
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
          <table className="w-full min-w-[720px] text-left">
            <thead className="bg-muted/45">
              <tr className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Reference No.</th>
                <th className="px-4 py-3 font-semibold">Description</th>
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
                    {row.reference || "—"}
                  </td>
                  <td className="px-4 py-3 text-[12px]">{row.description}</td>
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
                    colSpan={6}
                  >
                    No transactions in the selected period.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-muted/30">
                <td className="px-5 py-3 text-[12px] font-semibold" colSpan={3}>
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

function CustomerPicker({
  customers,
  noun,
  isLoading,
  selected,
  onSelect,
}: {
  customers: LedgerParty[];
  noun: string;
  isLoading: boolean;
  selected: LedgerParty | null;
  onSelect: (customer: LedgerParty) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <label className="text-[11px] font-medium text-muted-foreground" htmlFor="ledger-customer">
        {capitalize(noun)}
      </label>
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger asChild>
          <button
            className="mt-1.5 flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 text-left text-[13px] shadow-sm transition hover:bg-muted/40 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isLoading}
            id="ledger-customer"
            type="button"
          >
            <span className={selected ? "" : "text-muted-foreground"}>
              {selected
                ? selected.company
                  ? `${selected.name} (${selected.company})`
                  : selected.name
                : isLoading
                  ? `Loading ${noun}s…`
                  : `Select a ${noun}`}
            </span>
            <span aria-hidden="true" className="text-muted-foreground">
              ▾
            </span>
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[min(340px,var(--radix-popover-trigger-width))] p-0"
        >
          <Command>
            <CommandInput placeholder={`Search ${noun}s…`} />
            <CommandList>
              <CommandEmpty>No {noun} found.</CommandEmpty>
              <CommandGroup>
                {customers.map((customer) => (
                  <CommandItem
                    key={customer.id}
                    onSelect={() => {
                      onSelect(customer);
                      setOpen(false);
                    }}
                    value={`${customer.name} ${customer.company ?? ""}`}
                  >
                    <span className="truncate">
                      {customer.name}
                      {customer.company ? (
                        <span className="text-muted-foreground"> · {customer.company}</span>
                      ) : null}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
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
