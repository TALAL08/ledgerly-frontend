import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import { fetchAllPages } from "@/services/api/fetchAllPages";
import type { CategoryDto } from "@/types/category.types";
import type { PaginatedResponse } from "@/types/common.types";

export const categoryService = {
  /** Every category, by name. */
  getAll(): Promise<CategoryDto[]> {
    return fetchAllPages((params) =>
      apiClient.get<PaginatedResponse<CategoryDto>>(endpoints.categories.list, { params }),
    );
  },

  create(name: string): Promise<CategoryDto> {
    return apiClient.post(endpoints.categories.list, { name });
  },

  update(id: string, name: string): Promise<CategoryDto> {
    return apiClient.put(endpoints.categories.byId(id), { name });
  },

  delete(id: string): Promise<void> {
    return apiClient.delete(endpoints.categories.byId(id));
  },
};
