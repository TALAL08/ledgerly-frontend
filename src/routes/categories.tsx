import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CirclePlus, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { ListSearchInput } from "@/components/common/list-controls";
import { RouteErrorState, RouteNotFoundState } from "@/components/common/route-states";
import { AppShell } from "@/components/layout/app-shell";
import { DeleteRecordDialog, useDeleteRecord } from "@/components/workspace/delete-record-dialog";
import {
  Field,
  FormFieldError,
  invalidInputClasses,
  RecordFormDialog,
  TextInput,
} from "@/components/workspace/record-form";
import { createPageHead } from "@/lib/page-head";
import { requireSession } from "@/services/auth/authSession";
import { categoryService } from "@/services/category/categoryService";
import { categoriesQueryOptions } from "@/services/workspace/queryOptions";
import type { CategoryDto } from "@/types/category.types";

export const Route = createFileRoute("/categories")({
  beforeLoad: () => requireSession("/categories"),
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQueryOptions()),
  pendingMs: 300,
  pendingMinMs: 200,
  pendingComponent: () => <div className="min-h-screen bg-background" />,
  errorComponent: RouteErrorState,
  notFoundComponent: RouteNotFoundState,
  head: createPageHead("Categories", "Group your products into categories."),
  component: CategoriesRoute,
});

function CategoriesRoute() {
  const queryClient = useQueryClient();
  const { data: categories } = useSuspenseQuery(categoriesQueryOptions());
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryDto | null>(null);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const deleteState = useDeleteRecord();

  const text = search.trim().toLowerCase();
  const shown = categories.filter((category) => category.name.toLowerCase().includes(text));

  // Products show their category's name, so they refresh too.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["categories"] }),
      queryClient.invalidateQueries({ queryKey: ["products"] }),
    ]);

  const save = useMutation({
    mutationFn: (value: string) =>
      editing ? categoryService.update(editing.id, value) : categoryService.create(value),
    onSuccess: async () => {
      setFormOpen(false);
      await refresh();
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => categoryService.delete(id),
    onSuccess: async () => {
      deleteState.close();
      await refresh();
    },
  });

  function openForm(category: CategoryDto | null) {
    save.reset();
    setEditing(category);
    setName(category?.name ?? "");
    setNameError(undefined);
    setFormOpen(true);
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
              Categories
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Group your products. Every product belongs to one category.
            </p>
          </div>
          <button
            className="inline-flex h-10 items-center gap-2 self-start rounded-xl bg-primary px-4 text-[13px] font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 sm:self-auto"
            onClick={() => openForm(null)}
            type="button"
          >
            <CirclePlus aria-hidden="true" size={16} />
            Add category
          </button>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
          <div className="border-b border-border/70 p-4 sm:px-6">
            <ListSearchInput
              id="categories-search"
              onChange={setSearch}
              placeholder="Search categories"
              value={search}
            />
          </div>
          {shown.length > 0 ? (
            <table className="w-full text-left">
              <thead className="bg-muted/45">
                <tr className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold sm:px-6">Name</th>
                  <th className="px-4 py-3 text-right font-semibold">Products</th>
                  <th className="px-4 py-3 text-right font-semibold sm:px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {shown.map((category) => (
                  <tr className="transition hover:bg-muted/35" key={category.id}>
                    <td className="break-words px-4 py-3 text-[12px] font-semibold sm:px-6">
                      {category.name}
                    </td>
                    <td className="px-4 py-3 text-right text-[12px] tabular-nums text-muted-foreground">
                      {category.productCount}
                    </td>
                    <td className="px-4 py-2 sm:px-6">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          aria-label={`Edit ${category.name}`}
                          className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                          onClick={() => openForm(category)}
                          type="button"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          aria-label={`Delete ${category.name}`}
                          className="rounded-lg p-2 text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => {
                            remove.reset();
                            deleteState.openFor(category.id, category.name);
                          }}
                          type="button"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="px-6 py-14 text-center text-xs text-muted-foreground">
              {text
                ? `No categories match “${search.trim()}”.`
                : "No categories yet. Add one, then create products in it."}
            </p>
          )}
        </section>
      </div>

      <RecordFormDialog
        description={
          editing
            ? "Products in this category will show the new name."
            : "Add a category to group products. Each name can be used once."
        }
        error={save.error?.message ?? null}
        onOpenChange={setFormOpen}
        onSubmit={() => {
          if (!name.trim()) return setNameError("Name is required.");
          save.mutate(name.trim());
        }}
        open={formOpen}
        pending={save.isPending}
        pendingLabel="Saving…"
        submitLabel={editing ? "Save changes" : "Add category"}
        title={editing ? "Edit category" : "New category"}
      >
        <Field id="category-name" label="Name">
          <TextInput
            className={nameError ? invalidInputClasses : undefined}
            id="category-name"
            maxLength={100}
            onChange={(event) => {
              setName(event.target.value);
              setNameError(undefined);
              if (save.isError) save.reset();
            }}
            placeholder="e.g. Dry fruit"
            value={name}
          />
          <FormFieldError id="category-name-error" message={nameError} />
        </Field>
      </RecordFormDialog>

      <DeleteRecordDialog
        error={remove.error?.message ?? null}
        onDelete={() => {
          if (deleteState.target) remove.mutate(deleteState.target.id);
        }}
        onOpenChange={(open) => {
          if (!open) deleteState.close();
        }}
        open={deleteState.open}
        pending={remove.isPending}
        recordLabel={deleteState.target?.label ?? "category"}
      />
    </AppShell>
  );
}
