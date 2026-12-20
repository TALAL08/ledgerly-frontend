import { useDeferredValue, useMemo, useState } from "react";

import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { ListParams } from "@/types/common.types";

export const LIST_PAGE_SIZE = 20;

/**
 * Search text and page for a server-paged list. `params` is deferred, so while the next page or
 * search result loads the current rows stay on screen instead of the route's loading state.
 */
export function useListState(extra: ListParams = {}) {
  const [search, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  const extraKey = JSON.stringify(extra);

  const params = useMemo<ListParams>(
    () => ({
      ...(JSON.parse(extraKey) as ListParams),
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      page,
      pageSize: LIST_PAGE_SIZE,
    }),
    [debouncedSearch, page, extraKey],
  );

  return {
    search,
    setSearch: (value: string) => {
      setSearchText(value);
      setPage(1);
    },
    page,
    setPage,
    params: useDeferredValue(params),
    pageSize: LIST_PAGE_SIZE,
  };
}
