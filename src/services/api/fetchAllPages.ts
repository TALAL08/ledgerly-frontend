import type { ListParams, PaginatedResponse } from "@/types/common.types";

// The API returns at most 100 records per page.
const MAX_PAGE_SIZE = 100;

/** Loads every page of a list, for pickers that must offer every customer, vendor or product. */
export async function fetchAllPages<T>(
  fetchPage: (params: ListParams) => Promise<PaginatedResponse<T>>,
  params: ListParams = {},
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const result = await fetchPage({ ...params, page, pageSize: MAX_PAGE_SIZE });
    items.push(...result.items);
    if (result.items.length === 0 || items.length >= result.total) return items;
  }
}
