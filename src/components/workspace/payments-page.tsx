import {
  type QueryClient,
  useMutation,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBill } from "@/components/workspace/bill-dialog";
import { DeleteRecordDialog } from "@/components/workspace/delete-record-dialog";
import { ModuleListPage } from "@/components/workspace/module-list-page";
import { PartySelect } from "@/components/workspace/party-select";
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
import { fetchAllPages } from "@/services/api/fetchAllPages";
import { paymentService } from "@/services/payment/paymentService";
import { customerService } from "@/services/customer/customerService";
import { vendorService } from "@/services/vendor/vendorService";
import { type DateRange, todayRange } from "@/utils/date-ranges";
import { formatAmount, formatShortDate } from "@/utils/format";
import type { ListParams } from "@/types/common.types";
import { useDeleteRecord } from "@/components/workspace/use-delete-record";
import type { PaymentDto, PaymentUpdateRequest } from "@/types/payment.types";

type PartyType = PaymentDto["partyType"];

const screenCopy = {
  Customer: {
    module: "customerPayments",
    noun: "customer",
    addLabel: "Record customer payment",
    addTitle: "Record a customer payment",
    addDescription: "Record money received from a customer.",
    editDescription: "Correct the details of this customer payment.",
  },
  Vendor: {
    module: "vendorPayments",
    noun: "vendor",
    addLabel: "Record vendor payment",
    addTitle: "Record a vendor payment",
    addDescription: "Record money paid to a vendor.",
    editDescription: "Correct the details of this vendor payment.",
  },
} as const;

// Newest first, so a payment just taken on an order or recorded here is always on the first page.
const paymentFilter = (partyType: PartyType, dates: DateRange): ListParams => ({
  sortOrder: "desc",
  partyType,
  from: dates.from || undefined,
  to: dates.to || undefined,
});

const paymentListQuery = (params: ListParams) => ({
  queryKey: ["payments", "list", params],
  queryFn: () => paymentService.getAll(params),
});

type PartyOption = { id: string; name: string; company: string | null };

// The payment form must offer every customer or vendor, not just the first page.
const allPartiesQuery = (partyType: PartyType) => ({
  queryKey: [partyType === "Customer" ? "customers" : "vendors", "all"],
  queryFn: (): Promise<PartyOption[]> =>
    partyType === "Customer"
      ? fetchAllPages((params) => customerService.getAll(params))
      : fetchAllPages((params) => vendorService.getAll(params)),
});

export function loadPaymentsPage(queryClient: QueryClient, partyType: PartyType) {
  return Promise.all([
    queryClient.ensureQueryData(
      paymentListQuery({
        ...paymentFilter(partyType, todayRange()),
        page: 1,
        pageSize: LIST_PAGE_SIZE,
      }),
    ),
    queryClient.ensureQueryData(allPartiesQuery(partyType)),
  ]);
}

const methods = ["Bank transfer", "Card", "Cash", "Cheque"] as const;

const sourceLabel: Record<PaymentDto["source"], string> = {
  Order: "Taken on order",
  Invoice: "Recorded on document",
  Manual: "Recorded on this screen",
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
  partyId: string;
  paymentDate: string;
  method: PaymentDto["method"];
  amount: string;
};

type PaymentErrors = Partial<Record<keyof PaymentValues, string>>;

const today = () => new Date().toISOString().slice(0, 10);

function emptyPayment(): PaymentValues {
  return { partyId: "", paymentDate: today(), method: "Bank transfer", amount: "" };
}

/** Payments taken on a sale or purchase stay with that document's customer or vendor. */
function isBound(payment: PaymentDto): boolean {
  return payment.source !== "Manual" && payment.sourceDocumentId !== null;
}

function validatePayment(
  values: PaymentValues,
  noun: string,
  partyRequired: boolean,
): PaymentErrors {
  const errors: PaymentErrors = {};
  if (partyRequired && !values.partyId) errors.partyId = `Choose a ${noun}.`;
  if (!values.paymentDate) errors.paymentDate = "Payment date is required.";
  else if (values.paymentDate > today())
    errors.paymentDate = "Payment date cannot be in the future.";
  if (!(Number(values.amount) > 0)) errors.amount = "Amount must be greater than zero.";
  return errors;
}

/** One screen per side of the business: money in from customers, or money out to vendors. */
export function PaymentsPage({ partyType }: { partyType: PartyType }) {
  const copy = screenCopy[partyType];
  const queryClient = useQueryClient();
  const [dates, setDates] = useState(() => todayRange());
  const list = useListState(paymentFilter(partyType, dates));
  const { data } = useSuspenseQuery(paymentListQuery(list.params));
  const { data: parties } = useSuspenseQuery(allPartiesQuery(partyType));

  const [formOpen, setFormOpen] = useState(false);
  // The payment being edited; null while recording a new one.
  const [editing, setEditing] = useState<PaymentDto | null>(null);
  const [values, setValues] = useState<PaymentValues>(emptyPayment);
  const [errors, setErrors] = useState<PaymentErrors>({});
  const [viewId, setViewId] = useState<string | null>(null);
  const viewing = data.items.find((payment) => payment.id === viewId) ?? null;
  const partyLocked = editing !== null && isBound(editing);

  async function refreshAccounts() {
    // Payments are applied to open invoices and orders, so balances, paid amounts, reports and the
    // activity log all change with them.
    await Promise.all(
      [
        "payments",
        "customers",
        "vendors",
        "sales",
        "purchases",
        "dashboard",
        "reports",
        "audit-logs",
      ].map((key) => queryClient.invalidateQueries({ queryKey: [key] })),
    );
  }

  const save = useMutation({
    mutationFn: (request: PaymentUpdateRequest) =>
      editing
        ? paymentService.update(editing.id, request)
        : paymentService.create({ ...request, partyId: request.partyId ?? "", partyType }),
    onSuccess: async () => {
      setFormOpen(false);
      await refreshAccounts();
    },
  });

  const deletion = useDeleteRecord();
  const { openBill, billDialog } = useBill();
  const remove = useMutation({
    mutationFn: (id: string) => paymentService.delete(id),
    onSuccess: async () => {
      deletion.close();
      // Deleting the only row of the last page would leave an empty page behind.
      if (data.items.length === 1 && list.page > 1) list.setPage(list.page - 1);
      await refreshAccounts();
    },
  });

  function openForm(payment: PaymentDto | null) {
    save.reset();
    setEditing(payment);
    setValues(
      payment
        ? {
            partyId: payment.partyId ?? "",
            paymentDate: payment.paymentDate,
            method: payment.method,
            amount: String(payment.amount),
          }
        : emptyPayment(),
    );
    setErrors({});
    setFormOpen(true);
  }

  function change(key: keyof PaymentValues, value: string) {
    const updated = { ...values, [key]: value } as PaymentValues;
    setValues(updated);
    setErrors((previous) => ({
      ...previous,
      [key]: validatePayment(updated, copy.noun, !partyLocked)[key],
    }));
  }

  function bind(key: keyof PaymentValues) {
    return {
      value: values[key],
      className: errors[key] ? invalidInputClasses : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        change(key, event.target.value),
    };
  }

  function submit() {
    const nextErrors = validatePayment(values, copy.noun, !partyLocked);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    save.mutate({
      partyId: values.partyId || null,
      paymentDate: values.paymentDate,
      method: values.method,
      amount: Number(values.amount),
    });
  }

  return (
    <>
      <ModuleListPage
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: `Search by ${copy.noun} name, or reference`,
        }}
        dates={{
          value: dates,
          onChange: (next) => {
            setDates(next);
            list.setPage(1);
          },
        }}
        pagination={{ page: list.page, pageSize: list.pageSize, onPageChange: list.setPage }}
        crud={{
          addLabel: copy.addLabel,
          onAdd: () => openForm(null),
          onView: setViewId,
          onEdit: (id) => openForm(data.items.find((payment) => payment.id === id) ?? null),
          onDelete: (id, label) => {
            remove.reset();
            deletion.openFor(id, label);
          },
        }}
        data={{
          total: data.total,
          partyColumn: partyType,
          rows: data.items.map((payment) => ({
            id: payment.id,
            primary: payment.reference,
            secondary: payment.method,
            party: payment.partyName,
            ledger: {
              kind: partyType === "Vendor" ? "vendor" : "customer",
              id: payment.partyId,
            },
            direction: payment.partyType === "Vendor" ? "out" : "in",
            reference: appliedSummary(payment),
            activity: formatShortDate(payment.paymentDate),
            status: payment.status,
            amount: payment.amount,
          })),
        }}
        module={copy.module}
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
                      <td className="px-3 py-2 font-medium">
                        {allocation.documentId ? (
                          <button
                            className="underline-offset-2 transition hover:text-primary hover:underline"
                            onClick={() => {
                              setViewId(null);
                              openBill(
                                partyType === "Vendor" ? "Purchase" : "Sale",
                                allocation.documentId as string,
                              );
                            }}
                            title="Open bill"
                            type="button"
                          >
                            {allocation.documentNumber}
                          </button>
                        ) : (
                          allocation.documentNumber
                        )}
                      </td>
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
        description={editing ? copy.editDescription : copy.addDescription}
        error={save.error?.message ?? null}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) {
            save.reset();
            setErrors({});
          }
        }}
        onSubmit={submit}
        open={formOpen}
        pending={save.isPending}
        pendingLabel={editing ? "Saving…" : "Recording…"}
        submitLabel={editing ? "Save changes" : "Record payment"}
        title={editing ? `Edit ${editing.reference}` : copy.addTitle}
      >
        {partyLocked ? (
          <Field
            hint={`Taken on ${editing.sourceDocumentNumber ?? "a document"}. To change the ${copy.noun}, edit that document.`}
            id="payment-party"
            label={partyType}
          >
            <TextInput disabled id="payment-party" value={editing.partyName} />
          </Field>
        ) : (
          <Field id="payment-party" label={partyType}>
            <PartySelect
              id="payment-party"
              invalid={Boolean(errors.partyId)}
              noun={copy.noun}
              onChange={(id) => change("partyId", id)}
              parties={parties}
              placeholder={`Choose a ${copy.noun}…`}
              value={values.partyId}
            />
            <FormFieldError id="payment-party-error" message={fieldError(errors.partyId)} />
          </Field>
        )}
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

      {billDialog}

      <DeleteRecordDialog
        description={`The amount is added back to what is owed, and any ${
          partyType === "Customer" ? "invoice" : "purchase"
        } it paid becomes outstanding again. This cannot be undone.`}
        error={remove.error?.message ?? null}
        onDelete={() => deletion.target && remove.mutate(deletion.target.id)}
        onOpenChange={(open) => !open && deletion.close()}
        open={deletion.open}
        pending={remove.isPending}
        recordLabel={deletion.target?.label ?? "payment"}
      />
    </>
  );
}
