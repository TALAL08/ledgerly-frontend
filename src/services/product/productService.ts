import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { ListParams, PaginatedResponse, WorkspacePageData } from "@/types/common.types";
import type { ProductCreateRequest, ProductDto } from "@/types/product.types";

export const productService = {
  getAll(params: ListParams = {}): Promise<PaginatedResponse<ProductDto>> {
    return apiClient.get(endpoints.products.list, { params });
  },

  getById(id: string): Promise<ProductDto | undefined> {
    return apiClient.get(endpoints.products.byId(id));
  },

  async getPageData(params: ListParams = {}): Promise<WorkspacePageData> {
    const result = await this.getAll(params);
    return {
      total: result.total,
      rows: result.items.map((product) => ({
        id: product.id,
        primary: product.name,
        secondary: product.sku,
        reference: product.category,
        activity: `${product.stockQuantity} units in stock`,
        status: product.status,
        amount: product.unitPrice,
      })),
    };
  },

  create(data: ProductCreateRequest): Promise<ProductDto> {
    return apiClient.post(endpoints.products.list, data);
  },

  update(id: string, data: ProductCreateRequest): Promise<ProductDto> {
    return apiClient.put(endpoints.products.byId(id), data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete(endpoints.products.byId(id));
  },
};
