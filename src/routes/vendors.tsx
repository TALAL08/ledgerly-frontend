import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { DeleteRecordDialog, useDeleteRecord } from "@/components/workspace/delete-record-dialog";
import { LockedBalanceFields } from "@/components/workspace/locked-balance-fields";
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
import { requireSession } from "@/services/auth/authSession";
import { vendorService } from "@/services/vendor/vendorService";
import { formatShortDate } from "@/utils/format";
import type { VendorDto, VendorUpdateRequest } from "@/types/vendor.types";

export const Route = createFileRoute("/vendors")({
  beforeLoad: () => requireSession("/vendors"),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["vendors", "list", { page: 1, pageSize: LIST_PAGE_SIZE }],
      queryFn: () => vendorService.getAll({ page: 1, pageSize: LIST_PAGE_SIZE }),
    }),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Vendors", "Manage vendor records and amounts due in Ledgerly."),
  component: VendorsRoute,
});

type VendorFormValues = {
  name: string;
  company: string;
  phone: string;
  status: "Active" | "Inactive";
  balanceDue: string;
};

const emptyValues: VendorFormValues = {
  name: "",
  company: "",
  phone: "",
  status: "Active",
  balanceDue: "0",
};

function toValues(vendor?: VendorDto): VendorFormValues {
  if (!vendor) return emptyValues;
  return {
    name: vendor.name,
    company: vendor.company ?? "",
    phone: vendor.phone ?? "",
    status: vendor.status,
    // The opening balance; editable until the first purchase or payment.
    balanceDue: String(vendor.openingBalance ?? 0),
  };
}

type VendorErrors = Partial<Record<keyof VendorFormValues, string>>;

function validateVendor(values: VendorFormValues): VendorErrors {
  const errors: VendorErrors = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  if (values.phone.trim() && !/^[+\d][\d\s\-()]{4,}$/.test(values.phone.trim()))
    errors.phone = "Enter a valid phone number or leave it empty.";
  if (!(Number(values.balanceDue) >= 0)) errors.balanceDue = "Balance must be zero or more.";
  return errors;
}

function VendorsRoute() {
  const queryClient = useQueryClient();
  const list = useListState();
  const { data } = useSuspenseQuery({
    queryKey: ["vendors", "list", list.params],
    queryFn: () => vendorService.getAll(list.params),
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<VendorDto | undefined>(undefined);
  const [values, setValues] = useState<VendorFormValues>(() => toValues());
  const [errors, setErrors] = useState<VendorErrors>({});
  const deleteState = useDeleteRecord();

  const save = useMutation({
    mutationFn: (request: VendorUpdateRequest) =>
      editing
        ? vendorService.update(
            editing.id,
            editing.openingBalance === undefined
              ? { ...request, balanceDue: editing.balanceDue }
              : editing.canEditOpeningBalance
                ? { ...request, openingBalance: Number(values.balanceDue) || 0 }
                : request,
          )
        : vendorService.create({ ...request, balanceDue: Number(values.balanceDue) || 0 }),
    onSuccess: async () => {
      setFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["vendors"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => vendorService.delete(id),
    onSuccess: async () => {
      deleteState.close();
      await queryClient.invalidateQueries({ queryKey: ["vendors"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  function openAdd() {
    setEditing(undefined);
    setValues(emptyValues);
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(id: string) {
    const vendor = data.items.find((item) => item.id === id);
    if (!vendor) return;
    setEditing(vendor);
    setValues(toValues(vendor));
    setErrors({});
    setFormOpen(true);
  }

  function bind<K extends keyof VendorFormValues>(key: K) {
    return {
      value: values[key] as string,
      className: errors[key] ? invalidInputClasses : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const next = event.target.value;
        setValues((previous) => {
          const updated = { ...previous, [key]: next };
          if (errors[key]) setErrors((prev) => ({ ...prev, [key]: validateVendor(updated)[key] }));
          return updated;
        });
      },
    };
  }

  function submit() {
    const nextErrors = validateVendor(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    const request: VendorUpdateRequest = {
      name: values.name.trim(),
      company: values.company.trim() || null,
      phone: values.phone.trim() || null,
      status: values.status,
    };
    save.mutate(request);
  }

  const openingField = (
    <Field
      hint="What you already owe the vendor. You can correct it until the first purchase or payment is recorded."
      id="vendor-balance"
      label="Opening balance"
    >
      <TextInput id="vendor-balance" min="0" step="0.01" type="number" {...bind("balanceDue")} />
      <FormFieldError id="vendor-balance-error" message={fieldError(errors.balanceDue)} />
    </Field>
  );

  return (
    <>
      <ModuleListPage
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: "Search vendors by name, company or phone",
        }}
        pagination={{ page: list.page, pageSize: list.pageSize, onPageChange: list.setPage }}
        crud={{
          addLabel: "Add vendor",
          onAdd: openAdd,
          onEdit: openEdit,
          onDelete: deleteState.openFor,
        }}
        data={{
          total: data.total,
          rows: data.items.map((vendor) => ({
            id: vendor.id,
            primary: vendor.company || vendor.name,
            secondary: vendor.name,
            reference: vendor.phone ?? "—",
            activity: vendor.lastActivityAt
              ? `Last purchase ${formatShortDate(vendor.lastActivityAt)}`
              : "No purchases yet",
            ledger: { kind: "vendor", id: vendor.id },
            status: vendor.status,
            amount: vendor.balanceDue,
          })),
        }}
        module="vendors"
      />

      <RecordFormDialog
        description={
          editing
            ? "Update the vendor's details and save your changes."
            : "Add a new supplier with contact details and an opening balance."
        }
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
        pendingLabel="Saving…"
        submitLabel={editing ? "Save changes" : "Add vendor"}
        title={editing ? "Edit vendor" : "New vendor"}
      >
        <Field hint="The person you deal with." id="vendor-name" label="Name">
          <TextInput id="vendor-name" placeholder="Leila Rahman" {...bind("name")} />
          <FormFieldError id="vendor-name-error" message={fieldError(errors.name)} />
        </Field>
        <Field
          hint="Optional. Shown as the record title on the list."
          id="vendor-company"
          label="Company"
        >
          <TextInput id="vendor-company" placeholder="Grain & Co." {...bind("company")} />
        </Field>
        <Field hint="Optional." id="vendor-phone" label="Phone">
          <TextInput id="vendor-phone" placeholder="+92 301 456 1001" {...bind("phone")} />
          <FormFieldError id="vendor-phone-error" message={fieldError(errors.phone)} />
        </Field>
        <Field id="vendor-status" label="Status">
          <SelectInput id="vendor-status" {...bind("status")}>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </SelectInput>
        </Field>
        {editing ? (
          <LockedBalanceFields
            balance={
              editing.canEditOpeningBalance ? Number(values.balanceDue) || 0 : editing.balanceDue
            }
            id={editing.id}
            kind="vendor"
            openingBalance={editing.openingBalance}
            openingField={editing.canEditOpeningBalance ? openingField : undefined}
          />
        ) : (
          openingField
        )}
      </RecordFormDialog>

      <DeleteRecordDialog
        error={remove.error?.message ?? null}
        onDelete={() => {
          if (deleteState.target) remove.mutate(deleteState.target.id);
        }}
        onOpenChange={(open) => {
          if (!open) {
            deleteState.close();
            remove.reset();
          }
        }}
        open={deleteState.open}
        pending={remove.isPending}
        recordLabel={deleteState.target?.label ?? "record"}
      />
    </>
  );
}
