import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { useEffect, useState } from "react";

import { PartyLink } from "@/components/common/party-link";
import { ProductLink } from "@/components/common/product-link";
import { Field } from "@/components/workspace/record-form";
import { purchaseService } from "@/services/purchase/purchaseService";
import { salesService } from "@/services/sales/salesService";
import {
  type DocumentKind,
  type DocumentViewData,
  fetchDocument,
  paymentMethods,
} from "@/services/workspace/documentView";
import { formatAmount, formatKg, formatShortDate } from "@/utils/format";

const inputClasses =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25";

export function documentStatusTone(status: string): string {
  if (["Paid", "Completed", "Received"].includes(status)) return "bg-success/10 text-success";
  if (status === "Overdue") return "bg-destructive/10 text-destructive";
  if (status === "Partially Paid") return "bg-warning/10 text-warning";
  return "bg-muted text-muted-foreground";
}

const paymentSourceLabel: Record<DocumentViewData["payments"][number]["source"], string> = {
  Order: "On order",
  Invoice: "Recorded here",
  Manual: "Payment records",
};

/** Lets any screen open the bill of a sale or purchase: call openBill, and render billDialog once. */
export function useBill() {
  const [bill, setBill] = useState<{ kind: DocumentKind; id: string } | null>(null);
  return {
    openBill: (kind: DocumentKind, id: string) => setBill({ kind, id }),
    billDialog: bill && (
      <BillDialog id={bill.id} key={bill.id} kind={bill.kind} onClose={() => setBill(null)} />
    ),
  };
}

function BillDialog({
  kind,
  id,
  onClose,
}: {
  kind: DocumentKind;
  id: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const moduleKey = kind === "Sale" ? "sales" : "purchases";
  const viewQuery = useQuery({
    queryKey: [moduleKey, "detail", id],
    queryFn: () => fetchDocument(kind, id),
  });
  const view = viewQuery.data;

  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState<string>(paymentMethods[0]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const invalidate = () =>
    Promise.all(
      ["sales", "purchases", "dashboard", "reports", "customers", "vendors", "payments"].map(
        (key) => queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );

  const payMutation = useMutation({
    mutationFn: async () => {
      const body = { paymentDate: payDate, method: payMethod, amount: Number(payAmount) };
      if (kind === "Sale") await salesService.recordPayment(id, body);
      else await purchaseService.recordPayment(id, body);
    },
    onSuccess: async () => {
      setPayAmount("");
      await invalidate();
    },
  });

  const receiveMutation = useMutation({
    mutationFn: () => purchaseService.receive(id),
    onSuccess: invalidate,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      aria-label="Bill detail"
      aria-modal="true"
      onClick={(event) => event.target === event.currentTarget && onClose()}
      role="dialog"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-card p-6 shadow-xl">
        {viewQuery.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {viewQuery.error instanceof Error && (
          <p className="text-sm text-destructive" role="alert">
            {viewQuery.error.message}
          </p>
        )}
        {view && (
          <>
            <div className="print-area bill-print space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">
                    {kind === "Sale" ? "Sales invoice" : "Purchase order"}
                  </p>
                  <h2 className="mt-1 text-xl font-semibold tracking-[-0.02em]">{view.number}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <PartyLink id={view.partyId} kind={kind === "Sale" ? "customer" : "vendor"}>
                      {view.partyName}
                    </PartyLink>
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${documentStatusTone(view.status)}`}
                >
                  {view.status}
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-muted-foreground">Date</dt>
                  <dd className="font-semibold">{formatShortDate(view.issueDate)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Due</dt>
                  <dd className="font-semibold">{formatShortDate(view.dueDate)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Method</dt>
                  <dd className="font-semibold">{view.paymentMethod || "—"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Weight note</dt>
                  <dd className="font-semibold">{view.weightNote || "—"}</dd>
                </div>
                {kind === "Purchase" && (
                  <div>
                    <dt className="text-muted-foreground">Condition</dt>
                    <dd className="font-semibold">{view.condition || "—"}</dd>
                  </div>
                )}
              </dl>

              {view.description && (
                <p className="rounded-xl bg-muted/50 px-4 py-3 text-xs leading-5">
                  {view.description}
                </p>
              )}

              {view.items.length > 0 && (
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/45">
                    <tr className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                      <th className="px-3 py-2 font-semibold">Product</th>
                      <th className="px-3 py-2 text-right font-semibold">Qty</th>
                      <th className="px-3 py-2 text-right font-semibold">Weight (kg)</th>
                      <th className="px-3 py-2 text-right font-semibold">Price</th>
                      <th className="px-3 py-2 text-right font-semibold">Line total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {view.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-medium">
                          <ProductLink id={item.productId} onClick={onClose}>
                            {item.productName}
                          </ProductLink>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{item.quantity}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {item.weightKg > 0 ? formatKg(item.weightKg) : "—"}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatAmount(item.unitPrice)}
                          {kind === "Purchase" && (
                            <span className="text-muted-foreground">
                              {item.pricedByWeight ? " /kg" : " /bag"}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {formatAmount(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div className="ml-auto max-w-[240px] space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="tabular-nums">
                    {formatAmount(view.total - view.labourPackingCost)}
                  </span>
                </div>
                {kind === "Purchase" && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Labour &amp; packing</span>
                    <span className="tabular-nums">{formatAmount(view.labourPackingCost)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Discount</span>
                  <span className="tabular-nums">− {formatAmount(view.discount)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-1 font-semibold">
                  <span>Grand total</span>
                  <span className="tabular-nums">{formatAmount(view.grandTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Amount paid</span>
                  <span className="tabular-nums">{formatAmount(view.amountPaid)}</span>
                </div>
                <div className="flex justify-between font-semibold text-primary">
                  <span>{kind === "Sale" ? "Receivable" : "Payable"}</span>
                  <span className="tabular-nums">{formatAmount(view.remaining)}</span>
                </div>
              </div>

              {view.payments.length > 0 && (
                <div className="no-print space-y-2">
                  <p className="text-xs font-semibold">Payments applied</p>
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/45">
                      <tr className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                        <th className="px-3 py-2 font-semibold">Payment</th>
                        <th className="px-3 py-2 font-semibold">Date</th>
                        <th className="px-3 py-2 font-semibold">Method</th>
                        <th className="px-3 py-2 font-semibold">Entered</th>
                        <th className="px-3 py-2 text-right font-semibold">Applied</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {view.payments.map((payment) => (
                        <tr key={payment.paymentId}>
                          <td className="px-3 py-2 font-medium">{payment.reference}</td>
                          <td className="px-3 py-2">{formatShortDate(payment.paymentDate)}</td>
                          <td className="px-3 py-2">{payment.method}</td>
                          <td className="px-3 py-2 text-muted-foreground">
                            {paymentSourceLabel[payment.source]}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold tabular-nums">
                            {formatAmount(payment.appliedAmount)}
                            {payment.appliedAmount !== payment.paymentAmount && (
                              <span className="block text-[10px] font-normal text-muted-foreground">
                                of {formatAmount(payment.paymentAmount)}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {view.remaining > 0 && !view.deletedAt && (
              <div className="no-print mt-5 space-y-3 rounded-xl border border-border bg-muted/30 p-4">
                <p className="text-xs font-semibold">Record a payment</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field id="pay-amount" label={`Amount (max ${formatAmount(view.remaining)})`}>
                    <input
                      className={inputClasses}
                      id="pay-amount"
                      max={view.remaining}
                      min="0.01"
                      onChange={(event) => setPayAmount(event.target.value)}
                      step="0.01"
                      type="number"
                      value={payAmount}
                    />
                  </Field>
                  <Field id="pay-date" label="Date">
                    <input
                      className={inputClasses}
                      id="pay-date"
                      onChange={(event) => setPayDate(event.target.value)}
                      type="date"
                      value={payDate}
                    />
                  </Field>
                  <Field id="pay-method" label="Method">
                    <select
                      className={inputClasses}
                      id="pay-method"
                      onChange={(event) => setPayMethod(event.target.value)}
                      value={payMethod}
                    >
                      {paymentMethods.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                {payMutation.error instanceof Error && (
                  <p className="text-xs text-destructive" role="alert">
                    {payMutation.error.message}
                  </p>
                )}
                <button
                  className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                  disabled={payMutation.isPending || !(Number(payAmount) > 0)}
                  onClick={() => payMutation.mutate()}
                  type="button"
                >
                  {payMutation.isPending ? "Recording…" : "Record payment"}
                </button>
              </div>
            )}

            {receiveMutation.error instanceof Error && (
              <p className="no-print mt-3 text-xs text-destructive" role="alert">
                {receiveMutation.error.message}
              </p>
            )}

            <div className="no-print mt-6 flex flex-wrap justify-end gap-2">
              <button
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-sm transition hover:bg-muted"
                onClick={() => window.print()}
                type="button"
              >
                <Printer aria-hidden="true" size={15} />
                Print slip
              </button>
              {kind === "Purchase" && view.status !== "Received" && !view.deletedAt && (
                <button
                  className="inline-flex h-10 items-center rounded-lg bg-success px-4 text-sm font-semibold text-white transition hover:bg-success/90 disabled:opacity-60"
                  disabled={receiveMutation.isPending}
                  onClick={() => receiveMutation.mutate()}
                  type="button"
                >
                  {receiveMutation.isPending ? "Receiving…" : "Mark received"}
                </button>
              )}
              <button
                className="inline-flex h-10 items-center rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-sm transition hover:bg-muted"
                onClick={onClose}
                type="button"
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
