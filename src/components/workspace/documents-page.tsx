import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { CirclePlus, Eye, Pencil, Trash2 } from "lucide-react";
import { useDeferredValue, useState } from "react";

import { DateRangePresets, NoRecordsForDates } from "@/components/common/date-range-presets";
import { ItemCells, ItemHeadings } from "@/components/common/item-cells";
import { ListSearchInput } from "@/components/common/list-controls";
import { AppShell } from "@/components/layout/app-shell";
import { PartyLink } from "@/components/common/party-link";
import { documentStatusTone as statusTone, useBill } from "@/components/workspace/bill-dialog";
import { DeleteRecordDialog, useDeleteRecord } from "@/components/workspace/delete-record-dialog";
import { paymentMethods, purchaseReportItems } from "@/services/workspace/documentView";
import { PartySelect } from "@/components/workspace/party-select";
import {
  fieldError,
  Field,
  FormFieldError,
  invalidInputClasses,
} from "@/components/workspace/record-form";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { DocumentViewData } from "@/services/workspace/documentView";
import type { ListParams } from "@/types/common.types";
import { allDates, type DateRange, todayRange } from "@/utils/date-ranges";
import { formatAmount, formatShortDate } from "@/utils/format";

export interface DocumentLine {
  key: string;
  productId: string;
  quantity: string;
  weightKg: string;
  unitPrice: string;
  /** Amount = kg × price. False for sales and for purchases recorded per bag before that. */
  pricedByWeight: boolean;
}

export interface DocumentFormValues {
  partyId: string;
  description: string;
  issueDate: string;
  dueDate: string;
  discount: string;
  labourPackingCost: string;
  paidAmount: string;
  paymentMethod: string;
  weightNote: string;
  condition: string;
  descriptionTotal: string;
  items: DocumentLine[];
}

export interface DocumentsPageConfig {
  moduleKey: "sales" | "purchases";
  title: string;
  description: string;
  entityLabel: string;
  addLabel: string;
  partyLabel: string;
  partyType: "Customer" | "Vendor";
  partyRequired: boolean;
  /** Show product, kg and price per kg columns in the list. */
  showItems?: boolean;
  /** Purchases record payment terms such as "2 MONTH AND 15 DAYS". */
  showCondition?: boolean;
  /** Purchases can carry a labour and packing cost on top of the products. */
  showLabourPackingCost?: boolean;
  /** One product per document. Older ones with several keep their lines, which can be removed. */
  singleProduct?: boolean;
  allowDescriptionOnly: boolean;
  remainingLabel: "Receivable" | "Payable";
  fetchParties: () => Promise<Array<{ id: string; name: string; company?: string | null }>>;
  fetchProducts: () => Promise<
    Array<{ id: string; name: string; unitPrice: number; stockQuantity: number }>
  >;
  fetchList: (params: ListParams) => Promise<{ items: DocumentViewData[]; total: number }>;
  create: (body: unknown) => Promise<unknown>;
  update: (id: string, body: unknown) => Promise<unknown>;
  softDelete: (id: string) => Promise<void>;
}

// "Credit" is only for the order itself: nothing is paid now and the full amount stays owed.
const CREDIT = "Credit";
const orderPaymentMethods = [CREDIT, ...paymentMethods] as const;
const pageSize = 10;

const inputClasses =
  "h-10 w-full rounded-lg border border-input bg-card px-3 text-sm shadow-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25";

function newLine(pricedByWeight: boolean): DocumentLine {
  return {
    key: crypto.randomUUID(),
    productId: "",
    quantity: "1",
    weightKg: "",
    unitPrice: "",
    pricedByWeight,
  };
}

function lineTotalOf(line: DocumentLine): number {
  const units = Number(line.pricedByWeight ? line.weightKg : line.quantity) || 0;
  return Math.round(units * (Number(line.unitPrice) || 0) * 100) / 100;
}

function emptyValues(byWeight: boolean): DocumentFormValues {
  return {
    partyId: "",
    description: "",
    issueDate: todayRange().from,
    dueDate: "",
    discount: "",
    labourPackingCost: "0",
    paidAmount: "",
    paymentMethod: CREDIT,
    weightNote: "",
    condition: "",
    descriptionTotal: "",
    items: [newLine(byWeight)],
  };
}

interface DocumentFieldErrors {
  partyId?: string;
  description?: string;
  descriptionTotal?: string;
  discount?: string;
  labourPackingCost?: string;
  paidAmount?: string;
  lines: Record<
    string,
    Partial<Record<"productId" | "quantity" | "weightKg" | "unitPrice", string>>
  >;
}

function emptyFieldErrors(): DocumentFieldErrors {
  return { lines: {} };
}

export function DocumentsPage({ config }: { config: DocumentsPageConfig }) {
  const queryClient = useQueryClient();
  const deleteState = useDeleteRecord();
  const { openBill, billDialog } = useBill();
  const kind = config.moduleKey === "sales" ? "Sale" : "Purchase";
  // Purchases are bought by weight, so their price is per kg.
  const byWeight = kind === "Purchase";
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const [partyId, setPartyId] = useState("");
  const [status, setStatus] = useState("All");
  const [{ from, to }, setDates] = useState(() => todayRange());
  const [page, setPage] = useState(1);

  function changeDates(next: DateRange) {
    setDates(next);
    setPage(1);
  }

  // Deferred so the current rows stay on screen while a new search or filter loads.
  const listParams: ListParams = useDeferredValue({
    search: debouncedSearch || undefined,
    partyId: partyId || undefined,
    status: status === "All" ? undefined : status,
    from: from || undefined,
    to: to || undefined,
    page,
    pageSize,
    sortBy: "date",
    sortOrder: "desc",
  });

  const listQuery = useSuspenseQuery({
    queryKey: [config.moduleKey, "list", listParams],
    queryFn: () => config.fetchList(listParams),
  });
  const rows = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [descriptionOnlyMode, setDescriptionOnlyMode] = useState(false);
  const [values, setValues] = useState<DocumentFormValues>(() => emptyValues(byWeight));
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<DocumentFieldErrors>(emptyFieldErrors);

  // Used by the list's customer/vendor filter and by the form.
  const partiesQuery = useQuery({
    queryKey: [config.moduleKey, "party-options"],
    queryFn: config.fetchParties,
  });
  const partyOptions = [...(partiesQuery.data ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const productsQuery = useQuery({
    queryKey: [config.moduleKey, "product-options"],
    queryFn: config.fetchProducts,
    enabled: formOpen,
  });

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: [config.moduleKey] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    await queryClient.invalidateQueries({ queryKey: ["reports"] });
    await queryClient.invalidateQueries({ queryKey: ["customers"] });
    await queryClient.invalidateQueries({ queryKey: ["vendors"] });
    await queryClient.invalidateQueries({ queryKey: ["payments"] });
  };

  const saveMutation = useMutation({
    mutationFn: async (body: unknown) => {
      if (editingId) return config.update(editingId, body);
      return config.create(body);
    },
    onSuccess: async () => {
      setFormOpen(false);
      setFormError(null);
      await invalidate();
    },
    onError: (error: Error) => setFormError(error.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => config.softDelete(id),
    onSuccess: async () => {
      deleteState.close();
      await invalidate();
    },
  });

  function openAdd() {
    setEditingId(null);
    setDescriptionOnlyMode(false);
    setValues(emptyValues(byWeight));
    setFormError(null);
    setFieldErrors(emptyFieldErrors());
    setFormOpen(true);
  }

  function openEdit(id: string) {
    const doc = rows.find((row) => row.id === id);
    if (!doc) return;
    setEditingId(id);
    setDescriptionOnlyMode(doc.items.length === 0);
    setValues({
      partyId: doc.partyId ?? "",
      description: doc.description,
      issueDate: doc.issueDate,
      dueDate: doc.dueDate,
      discount: doc.discount ? String(doc.discount) : "",
      labourPackingCost: String(doc.labourPackingCost),
      // The form edits only this order's own payment; money applied from other payments is kept.
      paidAmount: doc.amountReceivedOnOrder ? String(doc.amountReceivedOnOrder) : "",
      paymentMethod: doc.paymentMethod || CREDIT,
      weightNote: doc.weightNote,
      condition: doc.condition,
      descriptionTotal: doc.items.length === 0 ? String(doc.total) : "",
      items: doc.items.map((item) => ({
        key: crypto.randomUUID(),
        productId: item.productId,
        quantity: String(item.quantity),
        weightKg: item.weightKg ? String(item.weightKg) : "",
        unitPrice: String(item.unitPrice),
        pricedByWeight: item.pricedByWeight,
      })),
    });
    setFormError(null);
    setFieldErrors(emptyFieldErrors());
    setFormOpen(true);
  }

  const itemsTotal = values.items.reduce((sum, line) => sum + lineTotalOf(line), 0);
  const discount = Number(values.discount) || 0;
  const labourPackingCost = config.showLabourPackingCost
    ? Number(values.labourPackingCost) || 0
    : 0;
  const grandTotal =
    (descriptionOnlyMode ? Number(values.descriptionTotal) || 0 : itemsTotal) +
    labourPackingCost -
    discount;
  const isCredit = values.paymentMethod === CREDIT;
  const paidAmount = isCredit ? 0 : Number(values.paidAmount) || 0;
  const editingDoc = editingId ? rows.find((row) => row.id === editingId) : undefined;
  // Payments recorded on the invoice or applied from Payment Records stay applied when editing.
  const otherApplied = editingDoc
    ? Math.max(0, editingDoc.amountPaid - editingDoc.amountReceivedOnOrder)
    : 0;
  const remaining = grandTotal - paidAmount - otherApplied;

  function validateForm(v: DocumentFormValues, descriptionOnly: boolean): DocumentFieldErrors {
    const errors: DocumentFieldErrors = { lines: {} };
    if (config.partyRequired && !v.partyId)
      errors.partyId = `Select a ${config.partyLabel.toLowerCase()}.`;
    if (descriptionOnly) {
      if (!v.description.trim()) errors.description = "Description is required.";
      if (!(Number(v.descriptionTotal) > 0))
        errors.descriptionTotal = "Total amount must be greater than zero.";
    } else {
      for (const line of v.items) {
        const lineErrors: DocumentFieldErrors["lines"][string] = {};
        if (!line.productId) lineErrors.productId = "Select a product.";
        if (!(Number(line.quantity) > 0)) lineErrors.quantity = "Quantity must be at least 1.";
        if (line.pricedByWeight && !(Number(line.weightKg) > 0))
          lineErrors.weightKg = "Enter the kg.";
        if (!(Number(line.unitPrice) > 0))
          lineErrors.unitPrice = "Price must be greater than zero.";
        if (Object.values(lineErrors).some(Boolean)) errors.lines[line.key] = lineErrors;
      }
    }
    if (Number(v.discount) < 0) errors.discount = "Discount cannot be negative.";
    if (Number(v.labourPackingCost) < 0)
      errors.labourPackingCost = "Labour & packing cost cannot be negative.";
    if (Number(v.paidAmount) < 0) errors.paidAmount = "Amount cannot be negative.";
    else if (Number(v.paidAmount) > 0 && Number(v.paidAmount) > grandTotal - otherApplied + 0.001)
      errors.paidAmount =
        otherApplied > 0
          ? `At most ${formatAmount(Math.max(0, grandTotal - otherApplied))} after ${formatAmount(otherApplied)} already applied from other payments.`
          : "Amount cannot exceed the grand total.";
    return errors;
  }

  function submitForm() {
    const items = values.items
      .filter((line) => line.productId)
      .map((line) => ({
        productId: line.productId,
        quantity: Number(line.quantity) || 0,
        weightKg: line.weightKg === "" ? undefined : Number(line.weightKg),
        unitPrice: Number(line.unitPrice) || 0,
        pricedByWeight: line.pricedByWeight,
      }));

    const nextErrors = validateForm(values, descriptionOnlyMode);
    setFieldErrors(nextErrors);
    const lineErrors = Object.values(nextErrors.lines).some((line) =>
      Object.values(line).some(Boolean),
    );

    if (
      Object.keys(nextErrors.lines).length > 0 ||
      lineErrors ||
      nextErrors.paidAmount ||
      nextErrors.labourPackingCost
    )
      return;

    saveMutation.mutate({
      partyId: values.partyId || undefined,
      description: values.description.trim(),
      issueDate: values.issueDate,
      dueDate: values.dueDate || undefined,
      discount: Number(values.discount) || 0,
      paidAmount: isCredit ? 0 : Number(values.paidAmount) || 0,
      paymentMethod: values.paymentMethod,
      weightNote: values.weightNote.trim(),
      ...(config.showLabourPackingCost ? { labourPackingCost } : {}),
      ...(config.showCondition ? { condition: values.condition.trim() } : {}),
      totalAmount: descriptionOnlyMode ? Number(values.descriptionTotal) || 0 : undefined,
      items: descriptionOnlyMode ? [] : items,
    });
  }

  return (
    <AppShell>
      <div className="space-y-7">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.17em] text-primary">
              Business records
            </p>
            <h1 className="mt-2 text-[29px] font-semibold tracking-[-0.045em] sm:text-[34px]">
              {config.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              {config.description}
            </p>
          </div>
          <button
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
            onClick={openAdd}
            type="button"
          >
            <CirclePlus aria-hidden="true" size={16} />
            {config.addLabel}
          </button>
        </section>

        <section className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-sm">
          <ListSearchInput
            id="doc-search"
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder={`Search by number, ${config.partyLabel.toLowerCase()} name, or description`}
            value={search}
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold" htmlFor="doc-party">
                {config.partyLabel}
              </label>
              <PartySelect
                emptyLabel={`All ${config.partyLabel.toLowerCase()}s`}
                id="doc-party"
                loading={partiesQuery.isLoading}
                noun={config.partyLabel.toLowerCase()}
                onChange={(id) => {
                  setPartyId(id);
                  setPage(1);
                }}
                parties={partyOptions}
                placeholder={`All ${config.partyLabel.toLowerCase()}s`}
                value={partyId}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold" htmlFor="doc-status">
                Status
              </label>
              <select
                className={inputClasses}
                id="doc-status"
                onChange={(event) => {
                  setStatus(event.target.value);
                  setPage(1);
                }}
                value={status}
              >
                {["All", "Paid", "Partially Paid", "Unpaid", "Overdue"].map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold" htmlFor="doc-from">
                From
              </label>
              <input
                className={inputClasses}
                id="doc-from"
                onChange={(event) => changeDates({ from: event.target.value, to })}
                type="date"
                value={from}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold" htmlFor="doc-to">
                To
              </label>
              <input
                className={inputClasses}
                id="doc-to"
                onChange={(event) => changeDates({ from, to: event.target.value })}
                type="date"
                value={to}
              />
            </div>
          </div>
          <DateRangePresets allowAll onSelect={changeDates} value={{ from, to }} />
        </section>

        {saveMutation.isError && !formOpen && (
          <div
            className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-xs text-destructive"
            role="alert"
          >
            {saveMutation.error.message}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table
              className={`w-full text-left ${config.showItems ? "min-w-[1180px]" : "min-w-[860px]"}`}
            >
              <thead className="bg-muted/45">
                <tr className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  <th className="px-6 py-3 font-semibold">Number</th>
                  <th className="px-4 py-3 font-semibold">{config.partyLabel}</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  {config.showItems && <ItemHeadings />}
                  {config.showLabourPackingCost && (
                    <th className="px-4 py-3 text-right font-semibold">Labour &amp; packing</th>
                  )}
                  {config.showCondition && <th className="px-4 py-3 font-semibold">Condition</th>}
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Grand total</th>
                  <th className="px-4 py-3 text-right font-semibold">{config.remainingLabel}</th>
                  <th className="px-6 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {rows.map((row) => (
                  <tr className="transition hover:bg-muted/35" key={row.id}>
                    <td className="px-6 py-4 text-[12px] font-semibold">
                      <button
                        className="text-left font-semibold underline-offset-2 transition hover:text-primary hover:underline"
                        onClick={() => openBill(kind, row.id)}
                        type="button"
                      >
                        {row.number}
                      </button>
                      {row.deletedAt && (
                        <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[9px] font-medium text-muted-foreground">
                          Deleted
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-[11px] text-muted-foreground">
                      <PartyLink kind={byWeight ? "vendor" : "customer"} id={row.partyId}>
                        {row.partyName}
                      </PartyLink>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-[11px] text-muted-foreground">
                      {formatShortDate(row.issueDate)}
                    </td>
                    {config.showItems && <ItemCells items={purchaseReportItems(row.items)} />}
                    {config.showLabourPackingCost && (
                      <td className="whitespace-nowrap px-4 py-4 text-right text-[12px] tabular-nums">
                        {row.labourPackingCost ? formatAmount(row.labourPackingCost) : "—"}
                      </td>
                    )}
                    {config.showCondition && (
                      <td className="max-w-[180px] truncate px-4 py-4 text-[11px] text-muted-foreground">
                        {row.condition || "—"}
                      </td>
                    )}
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusTone(row.status)}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right text-[12px] font-semibold tabular-nums">
                      {formatAmount(row.grandTotal)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-right text-[12px] font-semibold tabular-nums">
                      {formatAmount(row.remaining)}
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          aria-label={`View ${row.number}`}
                          className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                          onClick={() => openBill(kind, row.id)}
                          type="button"
                        >
                          <Eye size={14} />
                        </button>
                        {!row.deletedAt && (
                          <>
                            <button
                              aria-label={`Edit ${row.number}`}
                              className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                              onClick={() => openEdit(row.id)}
                              type="button"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              aria-label={`Delete ${row.number}`}
                              className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => deleteState.openFor(row.id, row.number)}
                              type="button"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rows.length === 0 && (from || to) && (
            <NoRecordsForDates onShowAll={() => changeDates(allDates.range())} />
          )}
          {rows.length === 0 && !from && !to && (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-semibold">Nothing here yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                New records will appear here once you add them.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border/70 px-6 py-3">
            <p className="text-[11px] text-muted-foreground">
              {total} record{total === 1 ? "" : "s"} · page {page} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                className="rounded-lg border border-input bg-card px-3 py-1.5 text-[11px] font-medium shadow-sm transition hover:bg-muted disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                type="button"
              >
                Previous
              </button>
              <button
                className="rounded-lg border border-input bg-card px-3 py-1.5 text-[11px] font-medium shadow-sm transition hover:bg-muted disabled:opacity-40"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                type="button"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </div>

      {billDialog}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-card p-6 shadow-xl">
            <h2 className="text-[17px] font-semibold tracking-[-0.02em]">
              {editingId ? `Edit ${config.entityLabel}` : config.addLabel}
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {config.allowDescriptionOnly
                ? `Add product lines, or save a description-only ${config.entityLabel.toLowerCase()} with a total amount.`
                : config.singleProduct
                  ? "Fill in the details and choose the product."
                  : "Fill in the details and add at least one product line."}
            </p>

            {formError && (
              <div
                className="mt-3 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-xs text-destructive"
                role="alert"
              >
                {formError}
              </div>
            )}

            <form
              className="mt-4 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                submitForm();
              }}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  hint={config.partyRequired ? "" : "Optional — leave empty for walk-in sales."}
                  id="doc-form-party"
                  label={config.partyLabel}
                >
                  <PartySelect
                    emptyLabel={
                      config.partyRequired
                        ? undefined
                        : `No ${config.partyLabel.toLowerCase()} (walk-in)`
                    }
                    id="doc-form-party"
                    invalid={Boolean(fieldErrors.partyId)}
                    loading={partiesQuery.isLoading}
                    noun={config.partyLabel.toLowerCase()}
                    onChange={(id) => {
                      setValues((v) => ({ ...v, partyId: id }));
                      setFieldErrors((prev) => ({ ...prev }));
                    }}
                    parties={partyOptions}
                    placeholder={
                      config.partyRequired
                        ? `Select a ${config.partyLabel.toLowerCase()}…`
                        : `No ${config.partyLabel.toLowerCase()} (walk-in)`
                    }
                    value={values.partyId}
                  />
                  <FormFieldError id="doc-party-error" message={fieldError(fieldErrors.partyId)} />
                </Field>
                <Field id="doc-method" label="Payment method">
                  <select
                    className={inputClasses}
                    id="doc-method"
                    onChange={(event) => {
                      const method = event.target.value;
                      setValues((v) => ({
                        ...v,
                        paymentMethod: method,
                        paidAmount: method === CREDIT ? "" : v.paidAmount,
                      }));
                      if (method === CREDIT)
                        setFieldErrors(({ paidAmount: _cleared, ...rest }) => rest);
                    }}
                    value={values.paymentMethod}
                  >
                    {orderPaymentMethods.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field id="doc-issue" label="Date">
                  <input
                    className={inputClasses}
                    id="doc-issue"
                    onChange={(event) =>
                      setValues((v) => ({ ...v, issueDate: event.target.value }))
                    }
                    required
                    type="date"
                    value={values.issueDate}
                  />
                </Field>
                <Field hint="Optional." id="doc-due" label="Due date">
                  <input
                    className={inputClasses}
                    id="doc-due"
                    onChange={(event) => setValues((v) => ({ ...v, dueDate: event.target.value }))}
                    type="date"
                    value={values.dueDate}
                  />
                </Field>
              </div>

              <div className={config.showCondition ? "grid gap-4 sm:grid-cols-2" : undefined}>
                <Field hint="Optional." id="doc-weight-note" label="Weight note">
                  <input
                    className={inputClasses}
                    id="doc-weight-note"
                    onChange={(event) =>
                      setValues((v) => ({ ...v, weightNote: event.target.value }))
                    }
                    placeholder="e.g. 3 crates, approx. 24 kg"
                    value={values.weightNote}
                  />
                </Field>
                {config.showCondition && (
                  <Field
                    hint="Payment terms, e.g. credit period."
                    id="doc-condition"
                    label="Condition"
                  >
                    <input
                      className={inputClasses}
                      id="doc-condition"
                      list="doc-condition-options"
                      maxLength={200}
                      onChange={(event) =>
                        setValues((v) => ({ ...v, condition: event.target.value }))
                      }
                      placeholder="e.g. 2 MONTH AND 15 DAYS"
                      value={values.condition}
                    />
                    <datalist id="doc-condition-options">
                      {["CASH", "1 MONTH", "2 MONTH", "3 MONTH", "4 MONTH", "CLEAR"].map(
                        (option) => (
                          <option key={option} value={option} />
                        ),
                      )}
                    </datalist>
                  </Field>
                )}
              </div>

              {config.allowDescriptionOnly && (
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    checked={descriptionOnlyMode}
                    onChange={(event) => setDescriptionOnlyMode(event.target.checked)}
                    type="checkbox"
                  />
                  Description-only sale (no product lines)
                </label>
              )}

              {descriptionOnlyMode ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="doc-desc" label="Description">
                    <input
                      className={`${inputClasses} ${fieldErrors.description ? invalidInputClasses : ""}`}
                      id="doc-desc"
                      onChange={(event) => {
                        setValues((v) => ({ ...v, description: event.target.value }));
                        setFieldErrors((prev) => ({ ...prev }));
                      }}
                      placeholder="What was sold?"
                      value={values.description}
                    />
                    <FormFieldError
                      id="doc-desc-error"
                      message={fieldError(fieldErrors.description)}
                    />
                  </Field>
                  <Field id="doc-desc-total" label="Total selling amount">
                    <input
                      className={`${inputClasses} ${fieldErrors.descriptionTotal ? invalidInputClasses : ""}`}
                      id="doc-desc-total"
                      min="0.01"
                      onChange={(event) => {
                        setValues((v) => ({ ...v, descriptionTotal: event.target.value }));
                        setFieldErrors((prev) => ({ ...prev }));
                      }}
                      step="0.01"
                      type="number"
                      value={values.descriptionTotal}
                    />
                    <FormFieldError
                      id="doc-desc-total-error"
                      message={fieldError(fieldErrors.descriptionTotal)}
                    />
                  </Field>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-semibold">
                    {config.singleProduct ? "Product" : "Product lines"}
                  </p>
                  {values.items.some((line) => line.pricedByWeight) && (
                    <p
                      className="rounded-lg bg-primary/5 px-3 py-2 text-[11px] leading-5 text-muted-foreground"
                      id="doc-kg-help"
                    >
                      <span className="font-semibold text-foreground">
                        Amount = kg × price per kg.
                      </span>{" "}
                      Kg can be a decimal, e.g. 50.5 or 12.345. Quantity (bags) only updates your
                      stock.
                    </p>
                  )}
                  <div
                    aria-hidden="true"
                    className="grid grid-cols-12 gap-2 text-[10px] font-semibold text-muted-foreground"
                  >
                    <span className="col-span-4">Product</span>
                    <span className="col-span-2">{byWeight ? "Quantity (bags)" : "Quantity"}</span>
                    <span className="col-span-2">Weight (kg)</span>
                    <span className="col-span-2">
                      {values.items.every((line) => line.pricedByWeight) ? "Price per kg" : "Price"}
                    </span>
                    <span className="col-span-2 text-right">Amount</span>
                  </div>
                  {values.items.map((line, index) => (
                    <div className="grid grid-cols-12 items-start gap-2" key={line.key}>
                      <div className="col-span-4">
                        <select
                          aria-label={`Product for line ${index + 1}`}
                          className={`${inputClasses} ${fieldErrors.lines[line.key]?.productId ? invalidInputClasses : ""}`}
                          onChange={(event) => {
                            const productId = event.target.value;
                            const product = (productsQuery.data ?? []).find(
                              (p) => p.id === productId,
                            );
                            setValues((v) => ({
                              ...v,
                              items: v.items.map((item) =>
                                item.key === line.key
                                  ? {
                                      ...item,
                                      productId,
                                      unitPrice:
                                        // The catalog price is per unit, so it never fills in a price per kg.
                                        item.unitPrice === "" && product && !item.pricedByWeight
                                          ? String(product.unitPrice)
                                          : item.unitPrice,
                                    }
                                  : item,
                              ),
                            }));
                            setFieldErrors((prev) => ({
                              ...prev,
                              lines: {
                                ...prev.lines,
                                [line.key]: { ...prev.lines[line.key] },
                              },
                            }));
                          }}
                          value={line.productId}
                        >
                          <option value="">Select product…</option>
                          {(productsQuery.data ?? []).map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.name} ({product.stockQuantity} in stock)
                            </option>
                          ))}
                        </select>
                        <FormFieldError
                          id={`doc-line-product-${index + 1}-error`}
                          message={fieldError(fieldErrors.lines[line.key]?.productId)}
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          aria-label={`Quantity for line ${index + 1}`}
                          className={`${inputClasses} ${fieldErrors.lines[line.key]?.quantity ? invalidInputClasses : ""}`}
                          min="1"
                          onChange={(event) => {
                            setValues((v) => ({
                              ...v,
                              items: v.items.map((item) =>
                                item.key === line.key
                                  ? { ...item, quantity: event.target.value }
                                  : item,
                              ),
                            }));
                            setFieldErrors((prev) => ({
                              ...prev,
                              lines: {
                                ...prev.lines,
                                [line.key]: { ...prev.lines[line.key] },
                              },
                            }));
                          }}
                          placeholder="Qty"
                          type="number"
                          value={line.quantity}
                        />
                        <FormFieldError
                          id={`doc-line-qty-${index + 1}-error`}
                          message={fieldError(fieldErrors.lines[line.key]?.quantity)}
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          aria-describedby={line.pricedByWeight ? "doc-kg-help" : undefined}
                          aria-label={`Weight (kg) for line ${index + 1}`}
                          className={`${inputClasses} ${fieldErrors.lines[line.key]?.weightKg ? invalidInputClasses : ""}`}
                          min="0"
                          onChange={(event) =>
                            setValues((v) => ({
                              ...v,
                              items: v.items.map((item) =>
                                item.key === line.key
                                  ? { ...item, weightKg: event.target.value }
                                  : item,
                              ),
                            }))
                          }
                          placeholder="kg"
                          step="0.001"
                          type="number"
                          value={line.weightKg}
                        />
                        <FormFieldError
                          id={`doc-line-kg-${index + 1}-error`}
                          message={fieldError(fieldErrors.lines[line.key]?.weightKg)}
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          aria-label={`Price for line ${index + 1}`}
                          className={`${inputClasses} ${fieldErrors.lines[line.key]?.unitPrice ? invalidInputClasses : ""}`}
                          min="0"
                          onChange={(event) => {
                            setValues((v) => ({
                              ...v,
                              items: v.items.map((item) =>
                                item.key === line.key
                                  ? { ...item, unitPrice: event.target.value }
                                  : item,
                              ),
                            }));
                            setFieldErrors((prev) => ({
                              ...prev,
                              lines: {
                                ...prev.lines,
                                [line.key]: { ...prev.lines[line.key] },
                              },
                            }));
                          }}
                          placeholder={
                            line.pricedByWeight ? "Per kg" : byWeight ? "Per bag" : "Price"
                          }
                          step="0.01"
                          type="number"
                          value={line.unitPrice}
                        />
                        <FormFieldError
                          id={`doc-line-price-${index + 1}-error`}
                          message={fieldError(fieldErrors.lines[line.key]?.unitPrice)}
                        />
                      </div>
                      <div className="col-span-2 flex h-10 items-center justify-end gap-2">
                        <span className="text-[11px] font-semibold tabular-nums">
                          {formatAmount(lineTotalOf(line))}
                        </span>
                        {(!config.singleProduct || values.items.length > 1) && (
                          <button
                            aria-label={`Remove line ${index + 1}`}
                            className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                            onClick={() =>
                              setValues((v) => ({
                                ...v,
                                items: v.items.filter((item) => item.key !== line.key),
                              }))
                            }
                            type="button"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                      {byWeight && !line.pricedByWeight && (
                        <p className="col-span-12 text-[11px] leading-5 text-muted-foreground">
                          Older entry: priced per bag, so its amount is bags × price.{" "}
                          {Number(line.weightKg) > 0 && (
                            <button
                              className="font-semibold text-primary hover:underline"
                              onClick={() =>
                                setValues((v) => ({
                                  ...v,
                                  items: v.items.map((item) =>
                                    item.key === line.key
                                      ? {
                                          ...item,
                                          pricedByWeight: true,
                                          unitPrice: (
                                            lineTotalOf(item) / Number(item.weightKg)
                                          ).toFixed(2),
                                        }
                                      : item,
                                  ),
                                }))
                              }
                              type="button"
                            >
                              Change to price per kg
                            </button>
                          )}
                        </p>
                      )}
                    </div>
                  ))}
                  {!config.singleProduct && (
                    <button
                      className="text-xs font-semibold text-primary hover:underline"
                      onClick={() =>
                        setValues((v) => ({ ...v, items: [...v.items, newLine(byWeight)] }))
                      }
                      type="button"
                    >
                      + Add product line
                    </button>
                  )}
                </div>
              )}

              <div
                className={`grid gap-4 ${config.showLabourPackingCost ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}
              >
                {config.showLabourPackingCost && (
                  <Field
                    hint="Added to the purchase total."
                    id="doc-labour-packing"
                    label="Labour & packing cost"
                  >
                    <input
                      className={`${inputClasses} ${fieldErrors.labourPackingCost ? invalidInputClasses : ""}`}
                      id="doc-labour-packing"
                      min="0"
                      onChange={(event) =>
                        setValues((v) => ({ ...v, labourPackingCost: event.target.value }))
                      }
                      step="0.01"
                      type="number"
                      value={values.labourPackingCost}
                    />
                    <FormFieldError
                      id="doc-labour-packing-error"
                      message={fieldError(fieldErrors.labourPackingCost)}
                    />
                  </Field>
                )}
                <Field hint="Optional." id="doc-discount" label="Discount">
                  <input
                    className={`${inputClasses} ${fieldErrors.discount ? invalidInputClasses : ""}`}
                    id="doc-discount"
                    min="0"
                    onChange={(event) => {
                      setValues((v) => ({ ...v, discount: event.target.value }));
                      setFieldErrors((prev) => ({ ...prev }));
                    }}
                    step="0.01"
                    type="number"
                    value={values.discount}
                  />
                  <FormFieldError
                    id="doc-discount-error"
                    message={fieldError(fieldErrors.discount)}
                  />
                </Field>
                <Field
                  hint={
                    isCredit
                      ? `Credit — the full amount is added to the ${config.partyLabel.toLowerCase()}'s balance.`
                      : otherApplied > 0
                        ? `This order's own payment. ${formatAmount(otherApplied)} from other payments stays applied.`
                        : "Optional — supports partial payment."
                  }
                  id="doc-paid"
                  label={config.moduleKey === "sales" ? "Amount received" : "Amount paid"}
                >
                  <input
                    className={`${inputClasses} ${fieldErrors.paidAmount ? invalidInputClasses : ""} disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground`}
                    disabled={isCredit}
                    id="doc-paid"
                    min="0"
                    onChange={(event) => {
                      setValues((v) => ({ ...v, paidAmount: event.target.value }));
                      setFieldErrors((prev) => ({ ...prev }));
                    }}
                    step="0.01"
                    type="number"
                    value={isCredit ? "0" : values.paidAmount}
                  />
                  <FormFieldError
                    id="doc-paid-error"
                    message={fieldError(fieldErrors.paidAmount)}
                  />
                </Field>
                <div className="rounded-xl bg-muted/50 p-3 text-xs">
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">Grand total</span>
                    <span className="font-semibold tabular-nums">{formatAmount(grandTotal)}</span>
                  </p>
                  <p className="mt-1 flex justify-between">
                    <span className="text-muted-foreground">{config.remainingLabel}</span>
                    <span className="font-semibold tabular-nums">{formatAmount(remaining)}</span>
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  className="inline-flex h-10 items-center rounded-lg border border-input bg-card px-4 text-sm font-medium shadow-sm transition hover:bg-muted"
                  onClick={() => {
                    setFormOpen(false);
                    saveMutation.reset();
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                  disabled={saveMutation.isPending}
                  type="submit"
                >
                  {saveMutation.isPending ? "Saving…" : editingId ? "Save changes" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteRecordDialog
        error={deleteMutation.error?.message ?? null}
        onDelete={() => {
          if (deleteState.target) deleteMutation.mutate(deleteState.target.id);
        }}
        onOpenChange={(open) => {
          if (!open) {
            deleteState.close();
            deleteMutation.reset();
          }
        }}
        open={deleteState.open}
        pending={deleteMutation.isPending}
        recordLabel={deleteState.target?.label ?? "record"}
      />
    </AppShell>
  );
}
