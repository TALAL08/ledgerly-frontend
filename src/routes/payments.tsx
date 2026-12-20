import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ModuleListPage } from "@/components/workspace/module-list-page";
import {
  fieldError,
  Field,
  FormFieldError,
  invalidInputClasses,
  RecordFormDialog,
  SelectInput,
  TextInput,
} from "@/components/workspace/record-form";
import { LIST_PAGE_SIZE, useListState } from "@/hooks/use-list-state";
import { createPageHead } from "@/lib/page-head";
import { fetchAllPages } from "@/services/api/fetchAllPages";
import { requireSession } from "@/services/auth/authSession";
import { paymentService } from "@/services/payment/paymentService";
import { customerService } from "@/services/customer/customerService";
import { vendorService } from "@/services/vendor/vendorService";
import { formatAmount, formatShortDate } from "@/utils/format";
import type { ListParams } from "@/types/common.types";
import type { PaymentCreateRequest, PaymentDto } from "@/types/payment.types";

export const Route = createFileRoute("/payments")({
  beforeLoad: () => requireSession("/payments"),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData({
        queryKey: ["payments", "list", firstPaymentPage],
        queryFn: () => paymentService.getAll(firstPaymentPage),
      }),
      context.queryClient.ensureQueryData(allCustomersQuery),
      context.queryClient.ensureQueryData(allVendorsQuery),
    ]),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Payments", "Record money received from customers and paid to vendors."),
  component: PaymentsRoute,
});

// Newest first, so a payment just taken on an order or recorded here is always on the first page.
const paymentSort: ListParams = { sortOrder: "desc" };
const firstPaymentPage: ListParams = { ...paymentSort, page: 1, pageSize: LIST_PAGE_SIZE };

// The payment form must offer every customer and vendor, not just the first page.
const allCustomersQuery = {
  queryKey: ["customers", "all"],
  queryFn: () => fetchAllPages((params) => customerService.getAll(params)),
};
const allVendorsQuery = {
  queryKey: ["vendors", "all"],
  queryFn: () => fetchAllPages((params) => vendorService.getAll(params)),
};

const methods = ["Bank transfer", "Card", "Cash", "Cheque"] as const;

const sourceLabel: Record<PaymentDto["source"], string> = {
  Order: "Taken on order",
  Invoice: "Recorded on document",
  Manual: "Payment records",
};

/** "INV-001, INV-002" (plus credit) so the list shows where each payment went. */
function appliedSummary(payment: PaymentDto): string {
  const numbers = payment.allocations.map((a) => a.documentNumber);
  const shown =
    numbers.length > 2
      ? `${numbers.slice(0, 2).join(", ")} +${numbers.length - 2}`
      : numbers.join(", ");
  const credit =
    payment.unallocatedAmount > 0 ? `${formatAmount(payment.unallocatedAmount)} unapplied` : "";
  return [shown && `Applied to ${shown}`, credit].filter(Boolean).join(" · ") || "Not applied";
}

type PaymentValues = {
  partyType: PaymentCreateRequest["partyType"];
  partyId: string;
  paymentDate: string;
  method: PaymentCreateRequest["method"];
  amount: string;
};

type PaymentErrors = Partial<Record<keyof PaymentValues, string>>;

function validatePayment(values: PaymentValues): PaymentErrors {
  const errors: PaymentErrors = {};
  if (!values.partyId) errors.partyId = `Choose a ${values.partyType.toLowerCase()}.`;
  if (!values.paymentDate) errors.paymentDate = "Payment date is required.";
  else if (values.paymentDate > new Date().toISOString().slice(0, 10))
    errors.paymentDate = "Payment date cannot be in the future.";
  if (!(Number(values.amount) > 0)) errors.amount = "Amount must be greater than zero.";
  return errors;
}

function PaymentsRoute() {
  const queryClient = useQueryClient();
  const list = useListState(paymentSort);
  const { data } = useSuspenseQuery({
    queryKey: ["payments", "list", list.params],
    queryFn: () => paymentService.getAll(list.params),
  });
  const { data: customers } = useSuspenseQuery(allCustomersQuery);
  const { data: vendors } = useSuspenseQuery(allVendorsQuery);

  const [formOpen, setFormOpen] = useState(false);
  const [values, setValues] = useState({
    partyType: "Customer" as PaymentCreateRequest["partyType"],
    partyId: "",
    paymentDate: new Date().toISOString().slice(0, 10),
    method: "Bank transfer" as PaymentCreateRequest["method"],
    amount: "",
  });
  const [errors, setErrors] = useState<PaymentErrors>({});
  const [viewId, setViewId] = useState<string | null>(null);
  const viewing = data.items.find((payment) => payment.id === viewId) ?? null;

  const record = useMutation({
    mutationFn: (request: PaymentCreateRequest) => paymentService.create(request),
    onSuccess: async () => {
      setFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["payments"] });
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      await queryClient.invalidateQueries({ queryKey: ["vendors"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      // The payment is applied to open invoices/orders, so their paid amounts change too.
      await queryClient.invalidateQueries({ queryKey: ["sales"] });
      await queryClient.invalidateQueries({ queryKey: ["purchases"] });
      await queryClient.invalidateQueries({ queryKey: ["reports"] });
    },
  });

  function openAdd() {
    setValues({
      partyType: "Customer",
      partyId: "",
      paymentDate: new Date().toISOString().slice(0, 10),
      method: "Bank transfer",
      amount: "",
    });
    setErrors({});
    setFormOpen(true);
  }

  function bind<K extends "partyId" | "paymentDate" | "amount" | "method" | "partyType">(key: K) {
    return {
      value: values[key] as string,
      className: errors[key] ? invalidInputClasses : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const next = event.target.value;
        setValues((previous) => {
          const updated = { ...previous, [key]: next };
          setErrors((prev) => ({ ...prev, [key]: validatePayment(updated)[key] }));
          return updated;
        });
      },
    };
  }

  const parties = values.partyType === "Customer" ? customers : vendors;

  function submit() {
    const nextErrors = validatePayment(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    record.mutate({
      partyId: values.partyId,
      partyType: values.partyType,
      paymentDate: values.paymentDate,
      method: values.method,
      amount: Number(values.amount) || 0,
    });
  }

  return (
    <>
      <ModuleListPage
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: "Search by customer or vendor name, or reference",
        }}
        pagination={{ page: list.page, pageSize: list.pageSize, onPageChange: list.setPage }}
        crud={{
          addLabel: "Record payment",
          onAdd: openAdd,
          onView: setViewId,
        }}
        data={{
          total: data.total,
          partyColumn: "Customer",
          rows: data.items.map((payment) => ({
            id: payment.id,
            primary: payment.reference,
            secondary: payment.method,
            party: payment.partyName,
            // Payments to vendors are listed here too; label them so they aren't read as customers.
            partyDetail: payment.partyType === "Vendor" ? "Vendor" : undefined,
            reference: appliedSummary(payment),
            activity: formatShortDate(payment.paymentDate),
            status: payment.status,
            amount: payment.amount,
          })),
        }}
        module="payments"
      />

      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewId(null)}>
        <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto">
          {viewing && (
            <>
              <DialogHeader>
                <DialogTitle className="text-[17px] tracking-[-0.02em]">
                  {viewing.reference}
                </DialogTitle>
                <DialogDescription className="text-xs leading-5">
                  {viewing.partyName} · {formatShortDate(viewing.paymentDate)} · {viewing.method} ·{" "}
                  {sourceLabel[viewing.source]}
                  {viewing.sourceDocumentNumber ? ` (${viewing.sourceDocumentNumber})` : ""}
                </DialogDescription>
              </DialogHeader>
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/45">
                  <tr className="text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                    <th className="px-3 py-2 font-semibold">Applied to</th>
                    <th className="px-3 py-2 font-semibold">Date</th>
                    <th className="px-3 py-2 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {viewing.allocations.map((allocation) => (
                    <tr key={allocation.documentId ?? "opening"}>
                      <td className="px-3 py-2 font-medium">{allocation.documentNumber}</td>
                      <td className="px-3 py-2">
                        {allocation.documentDate ? formatShortDate(allocation.documentDate) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatAmount(allocation.amount)}
                      </td>
                    </tr>
                  ))}
                  {viewing.unallocatedAmount > 0 && (
                    <tr>
                      <td className="px-3 py-2 font-medium" colSpan={2}>
                        {viewing.partyType === "Customer" ? "Customer credit" : "Vendor advance"}{" "}
                        (not yet applied)
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatAmount(viewing.unallocatedAmount)}
                      </td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-semibold">
                    <td className="px-3 py-2" colSpan={2}>
                      Payment total
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatAmount(viewing.amount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </>
          )}
        </DialogContent>
      </Dialog>

      <RecordFormDialog
        description="Record money received from a customer or paid to a vendor."
        error={record.error?.message ?? null}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) {
            record.reset();
            setErrors({});
          }
        }}
        onSubmit={submit}
        open={formOpen}
        pending={record.isPending}
        pendingLabel="Recording…"
        submitLabel="Record payment"
        title="Record a payment"
      >
        <Field id="payment-party-type" label="Payment with">
          <SelectInput
            id="payment-party-type"
            onChange={(event) =>
              setValues((previous) => ({
                ...previous,
                partyType: event.target.value as PaymentCreateRequest["partyType"],
                partyId: "",
              }))
            }
            value={values.partyType}
          >
            <option value="Customer">Received from a customer</option>
            <option value="Vendor">Paid to a vendor</option>
          </SelectInput>
        </Field>
        <Field id="payment-party" label={values.partyType === "Customer" ? "Customer" : "Vendor"}>
          <SelectInput id="payment-party" {...bind("partyId")}>
            <option value="">Choose a {values.partyType.toLowerCase()}…</option>
            {parties.map((party) => (
              <option key={party.id} value={party.id}>
                {party.company ? `${party.name} · ${party.company}` : party.name}
              </option>
            ))}
          </SelectInput>
          <FormFieldError id="payment-party-error" message={fieldError(errors.partyId)} />
        </Field>
        <Field id="payment-date" label="Payment date">
          <TextInput id="payment-date" type="date" {...bind("paymentDate")} />
          <FormFieldError id="payment-date-error" message={fieldError(errors.paymentDate)} />
        </Field>
        <Field id="payment-method" label="Method">
          <SelectInput id="payment-method" {...bind("method")}>
            {methods.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </SelectInput>
        </Field>
        <Field id="payment-amount" label="Amount">
          <TextInput id="payment-amount" min="0.01" step="0.01" type="number" {...bind("amount")} />
          <FormFieldError id="payment-amount-error" message={fieldError(errors.amount)} />
        </Field>
      </RecordFormDialog>
    </>
  );
}
