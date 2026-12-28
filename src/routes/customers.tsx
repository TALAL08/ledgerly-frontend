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
import { customerService } from "@/services/customer/customerService";
import { formatShortDate } from "@/utils/format";
import type { CustomerDto, CustomerUpdateRequest } from "@/types/customer.types";

export const Route = createFileRoute("/customers")({
  beforeLoad: () => requireSession("/customers"),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["customers", "list", { page: 1, pageSize: LIST_PAGE_SIZE }],
      queryFn: () => customerService.getAll({ page: 1, pageSize: LIST_PAGE_SIZE }),
    }),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Customers", "Manage customer records and balances in Ledgerly."),
  component: CustomersRoute,
});

type CustomerFormValues = {
  name: string;
  company: string;
  phone: string;
  status: "Active" | "Inactive";
  balanceDue: string;
};

const emptyValues: CustomerFormValues = {
  name: "",
  company: "",
  phone: "",
  status: "Active",
  balanceDue: "0",
};

function toValues(customer?: CustomerDto): CustomerFormValues {
  if (!customer) return emptyValues;
  return {
    name: customer.name,
    company: customer.company ?? "",
    phone: customer.phone ?? "",
    status: customer.status,
    // The opening balance; editable until the first sale or payment.
    balanceDue: String(customer.openingBalance ?? 0),
  };
}

type CustomerErrors = Partial<Record<keyof CustomerFormValues, string>>;

function validateCustomer(values: CustomerFormValues): CustomerErrors {
  const errors: CustomerErrors = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  if (values.phone.trim() && !/^[+\d][\d\s\-()]{4,}$/.test(values.phone.trim()))
    errors.phone = "Enter a valid phone number or leave it empty.";
  if (!(Number(values.balanceDue) >= 0)) errors.balanceDue = "Balance must be zero or more.";
  return errors;
}

function CustomersRoute() {
  const queryClient = useQueryClient();
  const list = useListState();
  const { data } = useSuspenseQuery({
    queryKey: ["customers", "list", list.params],
    queryFn: () => customerService.getAll(list.params),
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerDto | undefined>(undefined);
  const [values, setValues] = useState<CustomerFormValues>(() => toValues());
  const [errors, setErrors] = useState<CustomerErrors>({});
  const deleteState = useDeleteRecord();

  const save = useMutation({
    mutationFn: (request: CustomerUpdateRequest) =>
      editing
        ? customerService.update(
            editing.id,
            editing.openingBalance === undefined
              ? { ...request, balanceDue: editing.balanceDue }
              : editing.canEditOpeningBalance
                ? { ...request, openingBalance: Number(values.balanceDue) || 0 }
                : request,
          )
        : customerService.create({ ...request, balanceDue: Number(values.balanceDue) || 0 }),
    onSuccess: async () => {
      setFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => customerService.delete(id),
    onSuccess: async () => {
      deleteState.close();
      await queryClient.invalidateQueries({ queryKey: ["customers"] });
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
    const customer = data.items.find((item) => item.id === id);
    if (!customer) return;
    setEditing(customer);
    setValues(toValues(customer));
    setErrors({});
    setFormOpen(true);
  }

  function bind<K extends keyof CustomerFormValues>(key: K) {
    return {
      value: values[key] as string,
      className: errors[key] ? invalidInputClasses : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const next = event.target.value;
        setValues((previous) => {
          const updated = { ...previous, [key]: next };
          if (errors[key])
            setErrors((prev) => ({ ...prev, [key]: validateCustomer(updated)[key] }));
          return updated;
        });
      },
    };
  }

  function submit() {
    const nextErrors = validateCustomer(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    const request: CustomerUpdateRequest = {
      name: values.name.trim(),
      company: values.company.trim() || null,
      phone: values.phone.trim() || null,
      status: values.status,
    };
    save.mutate(request);
  }

  const openingField = (
    <Field
      hint="What the customer already owes. You can correct it until the first sale or payment is recorded."
      id="customer-balance"
      label="Opening balance"
    >
      <TextInput id="customer-balance" min="0" step="0.01" type="number" {...bind("balanceDue")} />
      <FormFieldError id="customer-balance-error" message={fieldError(errors.balanceDue)} />
    </Field>
  );

  return (
    <>
      <ModuleListPage
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: "Search customers by name, area or phone",
        }}
        pagination={{ page: list.page, pageSize: list.pageSize, onPageChange: list.setPage }}
        crud={{
          addLabel: "Add customer",
          onAdd: openAdd,
          onEdit: openEdit,
          onDelete: deleteState.openFor,
        }}
        data={{
          total: data.total,
          rows: data.items.map((customer) => ({
            id: customer.id,
            // Name first; the Company field holds the customer's area or firm, shown underneath.
            primary: customer.name,
            secondary: customer.company ?? "",
            reference: customer.phone ?? "—",
            activity: customer.lastActivityAt
              ? `Last order ${formatShortDate(customer.lastActivityAt)}`
              : "No orders yet",
            ledger: { kind: "customer", id: customer.id },
            status: customer.status,
            amount: customer.balanceDue,
          })),
        }}
        module="customers"
      />

      <RecordFormDialog
        description={
          editing
            ? "Update the customer's details and save your changes."
            : "Add a new customer with contact details and an opening balance."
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
        submitLabel={editing ? "Save changes" : "Add customer"}
        title={editing ? "Edit customer" : "New customer"}
      >
        <Field hint="The person you deal with." id="customer-name" label="Name">
          <TextInput id="customer-name" placeholder="Jordan Lee" {...bind("name")} />
          <FormFieldError id="customer-name-error" message={fieldError(errors.name)} />
        </Field>
        <Field
          hint="Optional. Shown as the record title on the list."
          id="customer-company"
          label="Company"
        >
          <TextInput id="customer-company" placeholder="Amara Foods" {...bind("company")} />
        </Field>
        <Field hint="Optional." id="customer-phone" label="Phone">
          <TextInput id="customer-phone" placeholder="+92 300 123 4567" {...bind("phone")} />
          <FormFieldError id="customer-phone-error" message={fieldError(errors.phone)} />
        </Field>
        <Field id="customer-status" label="Status">
          <SelectInput id="customer-status" {...bind("status")}>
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
            kind="customer"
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
