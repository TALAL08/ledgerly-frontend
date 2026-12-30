import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import { useState } from "react";

import { DateRangePresets, NoRecordsForDates } from "@/components/common/date-range-presets";
import { itemKg, itemPrice } from "@/components/common/item-cells";
import { PartyLink } from "@/components/common/party-link";
import { ProductLink } from "@/components/common/product-link";
import { AppShell } from "@/components/layout/app-shell";
import { DateField, Tile } from "@/components/reports/transaction-report-page";
import { useBill } from "@/components/workspace/bill-dialog";
import { PartySelect } from "@/components/workspace/party-select";
import { fetchAllPages } from "@/services/api/fetchAllPages";
import { productService } from "@/services/product/productService";
import { productPurchasesQueryOptions } from "@/services/workspace/queryOptions";
import type { ProductPurchaseReportDto } from "@/types/report.types";
import { downloadCsvFile } from "@/utils/csv";
import { allDates, todayRange } from "@/utils/date-ranges";
import { formatAmount, formatKg, formatShortDate } from "@/utils/format";

const buttonClasses =
  "inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-[12px] font-medium shadow-sm transition hover:bg-muted";

/** Purchase lines of the product in the address, or of every product when there is none. */
export function ProductPurchasesPage({ productId }: { productId?: string | undefined }) {
  const navigate = useNavigate();
  const [dates, setDates] = useState(() => todayRange());
  const invalidRange = Boolean(dates.from && dates.to && dates.from > dates.to);
  const products = useQuery({
    queryKey: ["products", "all"],
    queryFn: () => fetchAllPages((params) => productService.getAll(params)),
  });
  const report = useQuery({
    ...productPurchasesQueryOptions(productId, dates.from, dates.to),
    enabled: !invalidRange,
  });
  const productName = products.data?.find((product) => product.id === productId)?.name;
  const error = invalidRange
    ? "The start date cannot be after the end date."
    : (report.error?.message ?? products.error?.message);

  return (
    <AppShell>
      <div className="print-area report-print space-y-7">
        <section>
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">Reports</p>
          <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
            {productName ? `Purchases of ${productName}` : "Product purchases"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Every time a product was bought: vendor, kg, price and amount. Labour &amp; packing is
            shown separately and is not part of the amount; discounts are not included.
          </p>
        </section>

        <section
          aria-label="Report filters"
          className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm print:hidden"
        >
          <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <label
                className="text-[11px] font-medium text-muted-foreground"
                htmlFor="report-product"
              >
                Product
              </label>
              <div className="mt-1.5">
                <PartySelect
                  emptyLabel="All products"
                  id="report-product"
                  loading={products.isLoading}
                  noun="product"
                  onChange={(id) =>
                    void navigate({
                      to: "/reports/product-purchases",
                      search: id ? { product: id } : {},
                    })
                  }
                  parties={products.data ?? []}
                  placeholder="All products"
                  value={productId ?? ""}
                />
              </div>
            </div>
            <DateField
              id="report-from"
              label="From date"
              onChange={(from) => setDates((current) => ({ ...current, from }))}
              value={dates.from}
            />
            <DateField
              id="report-to"
              label="To date"
              onChange={(to) => setDates((current) => ({ ...current, to }))}
              value={dates.to}
            />
          </div>
          <div className="mt-3">
            <DateRangePresets allowAll onSelect={setDates} value={dates} />
          </div>
          {error && (
            <p className="mt-3 text-[12px] text-destructive" role="alert">
              {error}
            </p>
          )}
        </section>

        {!invalidRange && report.data && (
          <ReportBody
            data={report.data}
            dated={Boolean(dates.from || dates.to)}
            onShowAll={() => setDates(allDates.range())}
            period={
              dates.from || dates.to
                ? `${dates.from || "Start"} – ${dates.to || "now"}`
                : "All dates"
            }
            showProduct={!productId}
          />
        )}
        {!invalidRange && report.isPending && (
          <section className="rounded-2xl border border-border/80 bg-card px-6 py-16 text-center text-xs text-muted-foreground">
            Loading report…
          </section>
        )}
      </div>
    </AppShell>
  );
}

function ReportBody({
  data: { rows, summary },
  dated,
  onShowAll,
  period,
  showProduct,
}: {
  data: ProductPurchaseReportDto;
  dated: boolean;
  onShowAll: () => void;
  period: string;
  showProduct: boolean;
}) {
  const { openBill, billDialog } = useBill();

  function exportCsv() {
    downloadCsvFile("product-purchases.csv", [
      [
        "Date",
        "Number",
        "Vendor",
        "Product",
        "Quantity",
        "Kg",
        "Price",
        "Priced per",
        "Amount",
        "Labour & packing",
      ],
      ...rows.map((row) => [
        row.date,
        row.number,
        row.party,
        row.product,
        row.quantity,
        row.weightKg || "",
        row.price,
        row.priceUnit,
        row.amount,
        row.labourPackingCost ?? 0,
      ]),
    ]);
  }

  return (
    <>
      {billDialog}
      <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p className="text-[12px] text-muted-foreground">{period}</p>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button className={buttonClasses} onClick={() => window.print()} type="button">
            <Printer aria-hidden="true" size={14} /> Print
          </button>
          <button className={buttonClasses} onClick={exportCsv} type="button">
            <Download aria-hidden="true" size={14} /> CSV
          </button>
        </div>
      </section>

      <section aria-label="Report summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Purchases" text={String(summary.purchases)} />
        <Tile label="Total kg" text={formatKg(summary.weightKg)} />
        <Tile
          label="Average price per kg"
          text={summary.averagePricePerKg === null ? "—" : formatAmount(summary.averagePricePerKg)}
        />
        <Tile highlight label="Amount" value={summary.amount} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left">
            <thead className="bg-muted/45">
              <tr className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                <th className="px-5 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Number</th>
                <th className="px-4 py-3 font-semibold">Vendor</th>
                {showProduct && <th className="px-4 py-3 font-semibold">Product</th>}
                <th className="px-4 py-3 text-right font-semibold">Quantity</th>
                <th className="px-4 py-3 text-right font-semibold">Kg</th>
                <th className="px-4 py-3 text-right font-semibold">Price</th>
                <th className="px-4 py-3 text-right font-semibold">Amount</th>
                <th className="px-5 py-3 text-right font-semibold">Labour &amp; packing</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((row) => (
                <tr
                  className="text-[12px] transition hover:bg-muted/35"
                  key={`${row.documentId}-${row.productId}`}
                >
                  <td className="whitespace-nowrap px-5 py-3">{formatShortDate(row.date)}</td>
                  <td className="px-4 py-3 text-[11px]">
                    <button
                      className="text-left font-semibold underline-offset-2 transition hover:text-primary hover:underline"
                      onClick={() => openBill("Purchase", row.documentId)}
                      title="Open bill"
                      type="button"
                    >
                      {row.number}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <PartyLink id={row.partyId} kind="vendor">
                      {row.party}
                    </PartyLink>
                  </td>
                  {showProduct && (
                    <td className="px-4 py-3">
                      <ProductLink id={row.productId}>{row.product}</ProductLink>
                    </td>
                  )}
                  <td className="px-4 py-3 text-right tabular-nums">{row.quantity}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{itemKg(row)}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{itemPrice(row)}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatAmount(row.amount)}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {row.labourPackingCost ? formatAmount(row.labourPackingCost) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-border bg-muted/30 text-[12px] font-semibold">
                  <td className="px-5 py-3" colSpan={showProduct ? 4 : 3}>
                    Total
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{summary.quantity}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatKg(summary.weightKg)}
                  </td>
                  <td />
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatAmount(summary.amount)}
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    {formatAmount(summary.labourPackingCost ?? 0)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {rows.length === 0 &&
          (dated ? (
            <NoRecordsForDates onShowAll={onShowAll} />
          ) : (
            <p className="px-6 py-14 text-center text-sm font-semibold">No purchases yet</p>
          ))}
      </section>
    </>
  );
}
