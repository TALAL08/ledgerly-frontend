import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { CategoryField } from "@/components/workspace/category-field";
import { DeleteRecordDialog, useDeleteRecord } from "@/components/workspace/delete-record-dialog";
import { ModuleListPage } from "@/components/workspace/module-list-page";
import {
  fieldError,
  Field,
  FormFieldError,
  invalidInputClasses,
  RecordFormDialog,
  TextInput,
} from "@/components/workspace/record-form";
import { LIST_PAGE_SIZE, useListState } from "@/hooks/use-list-state";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";
import { productService } from "@/services/product/productService";
import type { ProductCreateRequest, ProductDto } from "@/types/product.types";

export const Route = createFileRoute("/products")({
  beforeLoad: () => requireSession("/products"),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["products", "list", { page: 1, pageSize: LIST_PAGE_SIZE }],
      queryFn: () => productService.getAll({ page: 1, pageSize: LIST_PAGE_SIZE }),
    }),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Products", "Manage your catalog, stock levels, and selling prices."),
  component: ProductsRoute,
});

type ProductFormValues = Omit<
  ProductCreateRequest,
  "categoryId" | "stockQuantity" | "reorderLevel" | "unitPrice"
> & {
  categoryId: string;
  stockQuantity: string;
  reorderLevel: string;
  unitPrice: string;
};

type ProductErrors = Partial<Record<keyof ProductFormValues, string>>;

function validateProduct(values: ProductFormValues): ProductErrors {
  const errors: ProductErrors = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  if (!values.sku.trim()) errors.sku = "SKU is required.";
  if (!values.categoryId) errors.categoryId = "Choose a category.";
  if (!(Number(values.stockQuantity) >= 0)) errors.stockQuantity = "Stock cannot be negative.";
  if (!(Number(values.reorderLevel) >= 0))
    errors.reorderLevel = "Reorder level cannot be negative.";
  if (!(Number(values.unitPrice) > 0)) errors.unitPrice = "Unit price must be greater than zero.";
  return errors;
}

function toValues(product?: ProductDto): ProductFormValues {
  return {
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    categoryId: product?.categoryId ?? "",
    stockQuantity: product ? String(product.stockQuantity) : "0",
    reorderLevel: product ? String(product.reorderLevel) : "0",
    unitPrice: product ? String(product.unitPrice) : "0",
    status: product?.status ?? "-",
  };
}

function ProductsRoute() {
  const queryClient = useQueryClient();
  const list = useListState();
  const { data } = useSuspenseQuery({
    queryKey: ["products", "list", list.params],
    queryFn: () => productService.getAll(list.params),
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductDto | undefined>(undefined);
  const [values, setValues] = useState<ProductFormValues>(() => toValues());
  const [errors, setErrors] = useState<ProductErrors>({});
  const deleteState = useDeleteRecord();

  const save = useMutation({
    mutationFn: (request: ProductCreateRequest) =>
      editing ? productService.update(editing.id, request) : productService.create(request),
    onSuccess: async () => {
      setFormOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => productService.delete(id),
    onSuccess: async () => {
      deleteState.close();
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });

  function openAdd() {
    setEditing(undefined);
    setValues(toValues());
    setErrors({});
    setFormOpen(true);
  }

  function openEdit(id: string) {
    const product = data.items.find((item) => item.id === id);
    if (!product) return;
    setEditing(product);
    setValues(toValues(product));
    setErrors({});
    setFormOpen(true);
  }

  function bind<K extends keyof ProductFormValues>(key: K) {
    return {
      value: values[key] as string,
      className: errors[key] ? invalidInputClasses : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
        const next = event.target.value;
        setValues((previous) => {
          const updated = { ...previous, [key]: next };
          if (errors[key]) setErrors((prev) => ({ ...prev, [key]: validateProduct(updated)[key] }));
          return updated;
        });
      },
    };
  }

  function submit() {
    const nextErrors = validateProduct(values);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) return;
    const request: ProductCreateRequest = {
      name: values.name.trim(),
      sku: values.sku.trim(),
      categoryId: values.categoryId,
      stockQuantity: Math.max(0, Math.floor(Number(values.stockQuantity) || 0)),
      reorderLevel: Math.max(0, Math.floor(Number(values.reorderLevel) || 0)),
      unitPrice: Number(values.unitPrice) || 0,
      status: values.status === "-" ? "In stock" : values.status,
    };
    save.mutate(request);
  }

  return (
    <>
      <ModuleListPage
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: "Search products by name, SKU or category",
        }}
        pagination={{ page: list.page, pageSize: list.pageSize, onPageChange: list.setPage }}
        crud={{
          addLabel: "Add product",
          onAdd: openAdd,
          onEdit: openEdit,
          onDelete: deleteState.openFor,
        }}
        data={{
          total: data.total,
          rows: data.items.map((product) => ({
            id: product.id,
            productId: product.id,
            primary: product.name,
            secondary: product.sku,
            reference: product.category || "No category",
            activity: `${product.stockQuantity} units in stock`,
            status: product.status,
            amount: product.unitPrice,
          })),
        }}
        module="products"
      />

      <RecordFormDialog
        description={
          editing
            ? "Update the product's details, stock, and price."
            : "Add a new product to your catalog with stock and a selling price."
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
        submitLabel={editing ? "Save changes" : "Add product"}
        title={editing ? "Edit product" : "New product"}
      >
        <Field id="product-name" label="Name">
          <TextInput id="product-name" placeholder="Ceramic Pour-over Set" {...bind("name")} />
          <FormFieldError id="product-name-error" message={fieldError(errors.name)} />
        </Field>
        <Field hint="Unique code used to track the item." id="product-sku" label="SKU">
          <TextInput id="product-sku" placeholder="KIT-POUR-01" {...bind("sku")} />
          <FormFieldError id="product-sku-error" message={fieldError(errors.sku)} />
        </Field>
        <CategoryField
          error={fieldError(errors.categoryId)}
          onChange={(categoryId) => {
            setValues((previous) => ({ ...previous, categoryId }));
            setErrors((previous) => ({ ...previous, categoryId: "" }));
          }}
          value={values.categoryId}
        />
        <Field id="product-stock" label="Stock quantity">
          <TextInput id="product-stock" min="0" step="1" type="number" {...bind("stockQuantity")} />
          <FormFieldError id="product-stock-error" message={fieldError(errors.stockQuantity)} />
        </Field>
        <Field
          hint="Stock level that triggers a low-stock warning."
          id="product-reorder"
          label="Reorder level"
        >
          <TextInput
            id="product-reorder"
            min="0"
            step="1"
            type="number"
            {...bind("reorderLevel")}
          />
          <FormFieldError id="product-reorder-error" message={fieldError(errors.reorderLevel)} />
        </Field>
        <Field id="product-price" label="Unit price">
          <TextInput id="product-price" min="0" step="0.01" type="number" {...bind("unitPrice")} />
          <FormFieldError id="product-price-error" message={fieldError(errors.unitPrice)} />
        </Field>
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
