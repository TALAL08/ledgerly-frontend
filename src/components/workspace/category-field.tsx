import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { PartySelect } from "@/components/workspace/party-select";
import { Field, FormFieldError, TextInput } from "@/components/workspace/record-form";
import { categoryService } from "@/services/category/categoryService";
import { categoriesQueryOptions } from "@/services/workspace/queryOptions";

/** Category dropdown that can also create a missing category without leaving the product form. */
export function CategoryField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (id: string) => void;
  error: string | undefined;
}) {
  const queryClient = useQueryClient();
  const query = useQuery(categoriesQueryOptions());
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");

  const create = useMutation({
    mutationFn: () => categoryService.create(name.trim()),
    onSuccess: async (category) => {
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      onChange(category.id);
      setName("");
      setAdding(false);
    },
  });

  function add() {
    if (name.trim() && !create.isPending) create.mutate();
  }

  return (
    <Field id="product-category" label="Category">
      <PartySelect
        id="product-category"
        invalid={Boolean(error)}
        loading={query.isLoading}
        noun="category"
        onChange={onChange}
        parties={query.data ?? []}
        placeholder="Choose a category"
        plural="categories"
        value={value}
      />
      <FormFieldError
        id="product-category-error"
        message={error ?? (query.isError ? query.error.message : undefined)}
      />
      {adding ? (
        <div className="mt-2">
          <div className="flex gap-2">
            <TextInput
              aria-label="New category name"
              autoFocus
              maxLength={100}
              onChange={(event) => {
                setName(event.target.value);
                if (create.isError) create.reset();
              }}
              onKeyDown={(event) => {
                // Enter adds the category instead of saving the product.
                if (event.key !== "Enter") return;
                event.preventDefault();
                add();
              }}
              placeholder="New category name"
              value={name}
            />
            <button
              className="h-10 shrink-0 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={!name.trim() || create.isPending}
              onClick={add}
              type="button"
            >
              {create.isPending ? "Adding…" : "Add"}
            </button>
            <button
              className="h-10 shrink-0 rounded-lg border border-input px-3 text-xs font-medium transition hover:bg-muted"
              onClick={() => {
                create.reset();
                setName("");
                setAdding(false);
              }}
              type="button"
            >
              Cancel
            </button>
          </div>
          <FormFieldError id="new-category-error" message={create.error?.message} />
        </div>
      ) : (
        <button
          className="mt-1.5 text-[11px] font-semibold text-primary hover:underline"
          onClick={() => setAdding(true)}
          type="button"
        >
          + New category
        </button>
      )}
    </Field>
  );
}
