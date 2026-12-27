import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowUpRightFromSquare,
  CreditCard,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Wallet,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { ledgerPath, PartyLink, type PartyKind } from "@/components/common/party-link";
import { AppShell } from "@/components/layout/app-shell";
import { useBill } from "@/components/workspace/bill-dialog";
import { getConfiguredCurrency } from "@/services/api/apiConfig";
import type {
  DashboardActivityDto,
  DashboardBalanceDto,
  DashboardSummaryDto,
} from "@/types/common.types";
import { formatAmount } from "@/utils/format";

// Dates arrive as yyyy-mm-dd; parse them as local calendar days, not UTC midnight.
function parseDay(iso: string): Date {
  const [year = 0, month = 1, day = 1] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// Older API builds send no dates: count back from today (the last bar).
function lastSevenDays(): string[] {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
}

function statusClass(status: string): string {
  if (["Paid", "Completed", "Received"].includes(status)) {
    return "bg-success/10 text-success";
  }
  if (["Overdue", "Failed"].includes(status)) {
    return "bg-destructive/10 text-destructive";
  }
  return "bg-warning/10 text-warning";
}

type RecordPath = "/sales" | "/purchases" | "/payments/customers" | "/payments/vendors";

function activityPath(activity: DashboardActivityDto): RecordPath {
  if (activity.kind === "Sale") return "/sales";
  if (activity.kind === "Purchase") return "/purchases";
  return activity.partyType === "Vendor" ? "/payments/vendors" : "/payments/customers";
}

const BALANCES_PREVIEW = 10;

function signedPercent(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function formatUpdatedAt(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function DashboardPage({
  summary,
  onRefresh,
  refreshing = false,
}: {
  summary: DashboardSummaryDto;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const salesUp = summary.salesChangePercent >= 0;
  const updatedAt = formatUpdatedAt(summary.generatedAt);
  const maxSales = Math.max(...summary.weeklySalesAmount, 1);
  const dates =
    summary.weeklySalesDates?.length === summary.weeklySalesAmount.length
      ? summary.weeklySalesDates
      : lastSevenDays();
  const chartData = summary.weeklySalesAmount.map((amount, index) => {
    const date = parseDay(dates[index] ?? "");
    return {
      amount,
      label: date.toLocaleDateString([], { weekday: "short" }),
      fullDate: date.toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" }),
      isToday: index === summary.weeklySalesAmount.length - 1,
    };
  });
  const weekTotal = summary.weeklySalesAmount.reduce((sum, amount) => sum + amount, 0);
  const lastMonth = summary.previousPeriodFrom
    ? parseDay(summary.previousPeriodFrom).toLocaleDateString([], { month: "long" })
    : "last month";

  const metrics = [
    {
      label: "Sales this month",
      value: formatAmount(summary.monthlySales),
      detail:
        summary.previousPeriodSales === 0
          ? `No sales in ${lastMonth}`
          : `${signedPercent(summary.salesChangePercent)} vs ${lastMonth}`,
      trend: summary.salesChangePercent,
      good: "text-success",
      bad: "text-destructive",
      icon: Wallet,
      tone: "primary",
    },
    {
      label: "Purchases this month",
      value: formatAmount(summary.monthlyPurchases),
      detail:
        summary.previousPeriodPurchases === 0
          ? `No purchases in ${lastMonth}`
          : `${signedPercent(summary.purchasesChangePercent)} vs ${lastMonth}`,
      // Buying more or less is neither good nor bad.
      trend: summary.purchasesChangePercent,
      good: "text-muted-foreground",
      bad: "text-muted-foreground",
      icon: ShoppingCart,
      tone: "primary",
    },
    {
      label: "Customer receivables",
      value: formatAmount(summary.outstandingReceivables),
      detail: `${summary.overdueInvoices} invoices overdue`,
      icon: ReceiptText,
      tone: "warning",
    },
    {
      label: "Vendor payables",
      value: formatAmount(summary.vendorPayables),
      detail: `${summary.payableVendorCount} ${summary.payableVendorCount === 1 ? "vendor" : "vendors"} to pay`,
      icon: CreditCard,
      tone: "muted",
    },
  ] as const;

  const { openBill, billDialog } = useBill();

  return (
    <AppShell>
      <div className="space-y-7">
        <section className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">
              Business overview
            </p>
            <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
              Good to see you.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
              Your sales, purchases, dues, and payables at a glance.
            </p>
          </div>
          {onRefresh && (
            <div className="flex items-center gap-3">
              {updatedAt && (
                <span className="text-[11px] text-muted-foreground" aria-live="polite">
                  {refreshing ? "Refreshing…" : `Updated ${updatedAt}`}
                </span>
              )}
              <button
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold shadow-sm transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                disabled={refreshing}
                onClick={onRefresh}
                type="button"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={refreshing ? "animate-spin" : undefined}
                  size={15}
                />
                Refresh
              </button>
            </div>
          )}
        </section>

        <section aria-label="Business metrics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            const toneClass =
              metric.tone === "warning"
                ? "bg-warning/10 text-warning"
                : metric.tone === "primary"
                  ? "bg-primary/10 text-primary"
                  : "bg-muted text-muted-foreground";

            return (
              <article
                className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm"
                key={metric.label}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[12px] font-medium text-muted-foreground">{metric.label}</p>
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${toneClass}`}
                  >
                    <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
                  </span>
                </div>
                <p className="mt-4 text-[24px] font-semibold tracking-[-0.04em]">{metric.value}</p>
                <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  {"trend" in metric &&
                    metric.trend !== 0 &&
                    (metric.trend > 0 ? (
                      <ArrowUpRight aria-hidden="true" className={metric.good} size={14} />
                    ) : (
                      <ArrowDownRight aria-hidden="true" className={metric.bad} size={14} />
                    ))}
                  <span>{metric.detail}</span>
                </div>
              </article>
            );
          })}
        </section>

        <section className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(300px,0.8fr)]">
          <article className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[13px] font-semibold">Sales activity</p>
                <p className="mt-1 text-[11px] text-muted-foreground">A simple view of your week</p>
              </div>
              <span className="rounded-lg bg-primary/10 px-2.5 py-1.5 text-[10px] font-semibold text-primary">
                {getConfiguredCurrency()} · Last 7 days
              </span>
            </div>
            <div
              aria-label="Weekly sales chart"
              className="mt-7 flex h-[185px] items-end gap-2.5 border-b border-border/70 pb-0 sm:gap-4"
            >
              {chartData.map((point, index) => (
                <div
                  aria-label={`${point.fullDate}: ${formatAmount(point.amount)}`}
                  className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2 outline-none"
                  key={`${point.label}-${index}`}
                  role="img"
                  tabIndex={0}
                >
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      className={`relative w-full max-w-[42px] rounded-t-lg transition-all group-hover:bg-primary group-focus-visible:bg-primary ${point.isToday ? "bg-primary" : "bg-primary/20"}`}
                      style={{
                        height:
                          point.amount > 0
                            ? `${Math.max((point.amount / maxSales) * 100, 4)}%`
                            : "2px",
                      }}
                    >
                      <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1.5 text-center text-[11px] text-background opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        <span className="block font-semibold tabular-nums">
                          {formatAmount(point.amount)}
                        </span>
                        <span className="block text-[10px] opacity-75">{point.fullDate}</span>
                      </span>
                    </div>
                  </div>
                  <span
                    className={`mb-2 text-[10px] ${point.isToday ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                  >
                    {point.isToday ? "Today" : point.label}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                Last 7 days:{" "}
                <span className="font-semibold text-foreground">{formatAmount(weekTotal)}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${salesUp ? "text-success" : "text-destructive"}`}
              >
                {salesUp ? (
                  <ArrowUpRight aria-hidden="true" size={14} />
                ) : (
                  <ArrowDownRight aria-hidden="true" size={14} />
                )}{" "}
                <span
                  title={
                    summary.previousPeriodSales === undefined
                      ? undefined
                      : `This month so far: ${formatAmount(summary.monthlySales)} · ${lastMonth}: ${formatAmount(summary.previousPeriodSales)}`
                  }
                >
                  {summary.salesChangePercent > 0 ? "+" : ""}
                  {summary.salesChangePercent.toFixed(1)}% vs {lastMonth}
                </span>
              </span>
            </div>
          </article>

          <article className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[13px] font-semibold">Quick actions</p>
                <p className="mt-1 text-[11px] text-muted-foreground">Jump into a daily workflow</p>
              </div>
              <ArrowUpRightFromSquare
                aria-hidden="true"
                className="text-muted-foreground"
                size={16}
              />
            </div>
            <div className="mt-5 grid gap-2.5">
              <QuickAction
                to="/sales"
                icon={ReceiptText}
                title="Review sales"
                detail="Browse customer invoices"
              />
              <QuickAction
                to="/purchases"
                icon={ShoppingCart}
                title="Review purchases"
                detail="Browse vendor bills"
              />
              <QuickAction
                to="/payments/customers"
                icon={CreditCard}
                title="Customer payments"
                detail="Record money received"
              />
              <QuickAction
                to="/payments/vendors"
                icon={CreditCard}
                title="Vendor payments"
                detail="Record money paid"
              />
            </div>
          </article>
        </section>

        <section className="grid items-start gap-4 xl:grid-cols-2">
          <BalancesList
            count={summary.receivableCustomerCount}
            kind="customer"
            parties={summary.topReceivables}
            total={summary.outstandingReceivables}
          />
          <BalancesList
            count={summary.payableVendorCount}
            kind="vendor"
            parties={summary.topPayables}
            total={summary.vendorPayables}
          />
        </section>

        <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-[13px] font-semibold">Recent activity</h2>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Latest sales, purchases, and payments
              </p>
            </div>
            <Link
              className="text-[11px] font-semibold text-primary hover:underline"
              to="/audit-logs"
            >
              View activity
            </Link>
          </div>
          <div className="divide-y divide-border/60">
            {summary.recentActivity.map((activity) => {
              const Icon =
                activity.kind === "Sale"
                  ? ReceiptText
                  : activity.kind === "Purchase"
                    ? ShoppingCart
                    : CreditCard;

              return (
                <Link
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3.5 transition hover:bg-muted/50 sm:grid-cols-[minmax(0,1.2fr)_minmax(120px,0.8fr)_100px_125px] sm:px-6"
                  key={activity.id}
                  onClick={(event) => {
                    // Sales and purchases open their bill here; payments go to their screen.
                    if (activity.kind === "Payment") return;
                    event.preventDefault();
                    openBill(activity.kind, activity.id);
                  }}
                  to={activityPath(activity)}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                      <Icon aria-hidden="true" size={16} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-medium">{activity.reference}</p>
                      <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                        {activity.party}
                      </p>
                    </div>
                  </div>
                  <span className="hidden text-[11px] text-muted-foreground sm:block">
                    {activity.kind}
                  </span>
                  <span className="hidden text-[11px] text-muted-foreground sm:block">
                    {activity.date}
                  </span>
                  <span className="text-right">
                    <span className="block text-[12px] font-semibold">
                      {formatAmount(activity.amount)}
                    </span>
                    <span
                      className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ${statusClass(activity.status)}`}
                    >
                      {activity.status}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
      {billDialog}
    </AppShell>
  );
}

const balancesCopy = {
  customer: {
    title: "Customers with receivables",
    none: "No customer owes you money right now",
    one: "customer owes",
    many: "customers owe",
    bar: "bg-warning/70",
  },
  vendor: {
    title: "Vendors with payables",
    none: "You owe no vendor money right now",
    one: "vendor is owed",
    many: "vendors are owed",
    bar: "bg-primary/60",
  },
} as const;

/** Customers who owe you, or vendors you owe, largest first. Names open their ledger. */
function BalancesList({
  kind,
  parties,
  count,
  total,
}: {
  kind: PartyKind;
  parties: DashboardBalanceDto[];
  count: number;
  total: number;
}) {
  const copy = balancesCopy[kind];
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? parties : parties.slice(0, BALANCES_PREVIEW);
  const largest = parties[0]?.balance ?? 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-border/70 px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-[13px] font-semibold">{copy.title}</h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {count === 0
              ? copy.none
              : `${count} ${count === 1 ? copy.one : copy.many} ${formatAmount(total)} · largest first`}
          </p>
        </div>
        <Link
          className="text-[11px] font-semibold text-primary hover:underline"
          to={ledgerPath(kind)}
        >
          View all
        </Link>
      </div>

      {count > 0 && (
        <ol className="divide-y divide-border/60">
          {shown.map((party, index) => (
            <li
              className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 sm:grid-cols-[28px_minmax(0,1fr)_minmax(120px,0.6fr)_auto] sm:px-6"
              key={party.id}
            >
              <span className="text-[11px] font-semibold tabular-nums text-muted-foreground">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium">
                  <PartyLink id={party.id} kind={kind}>
                    {party.name}
                  </PartyLink>
                </p>
                {party.company && (
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
                    {party.company}
                  </p>
                )}
              </div>
              <div aria-hidden="true" className="hidden h-1.5 rounded-full bg-muted sm:block">
                <div
                  className={`h-full rounded-full ${copy.bar}`}
                  style={{
                    width: `${largest > 0 ? Math.max((party.balance / largest) * 100, 2) : 0}%`,
                  }}
                />
              </div>
              <span className="text-right text-[12px] font-semibold tabular-nums">
                {formatAmount(party.balance)}
              </span>
            </li>
          ))}
        </ol>
      )}

      {parties.length > BALANCES_PREVIEW && (
        <div className="flex items-center justify-between gap-3 border-t border-border/70 px-5 py-3 sm:px-6">
          <span className="text-[11px] text-muted-foreground">
            {expanded
              ? count > parties.length
                ? `Showing the ${parties.length} largest of ${count}`
                : `Showing all ${count}`
              : `Showing ${BALANCES_PREVIEW} of ${count}`}
          </span>
          <button
            className="text-[11px] font-semibold text-primary hover:underline"
            onClick={() => setExpanded((value) => !value)}
            type="button"
          >
            {expanded ? "Show less" : `Show ${count > parties.length ? "more" : "all"}`}
          </button>
        </div>
      )}
    </section>
  );
}

function QuickAction({
  to,
  icon: Icon,
  title,
  detail,
}: {
  to: RecordPath;
  icon: typeof ReceiptText;
  title: string;
  detail: string;
}) {
  return (
    <Link
      className="group flex items-center gap-3 rounded-xl border border-border/70 p-3 transition hover:border-primary/30 hover:bg-primary/5"
      to={to}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground/75 transition group-hover:bg-primary/10 group-hover:text-primary">
        <Icon aria-hidden="true" size={16} strokeWidth={1.8} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold">{title}</span>
        <span className="mt-0.5 block text-[10px] text-muted-foreground">{detail}</span>
      </span>
      <span
        aria-hidden="true"
        className="text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"
      >
        →
      </span>
    </Link>
  );
}
