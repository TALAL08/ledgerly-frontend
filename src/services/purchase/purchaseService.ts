import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { ListParams, PaginatedResponse } from "@/types/common.types";
import type {
  DocumentPaymentRequest,
  PurchaseCreateRequest,
  PurchaseDto,
} from "@/types/purchase.types";
import { formatShortDate } from "@/utils/format";

export const purchaseService = {
  getAll(params: ListParams = {}): Promise<PaginatedResponse<PurchaseDto>> {
    return apiClient.get(endpoints.purchases.list, { params });
  },

  getById(id: string): Promise<PurchaseDto> {
    return apiClient.get(endpoints.purchases.byId(id));
  },

  create(data: PurchaseCreateRequest): Promise<PurchaseDto> {
    return apiClient.post(endpoints.purchases.list, data);
  },

  update(id: string, data: PurchaseCreateRequest): Promise<PurchaseDto> {
    return apiClient.put(endpoints.purchases.byId(id), data);
  },

  softDelete(id: string): Promise<void> {
    return apiClient.delete(endpoints.purchases.byId(id));
  },

  recordPayment(id: string, data: DocumentPaymentRequest): Promise<PurchaseDto> {
    return apiClient.post(endpoints.purchases.payments(id), data);
  },

  receive(id: string): Promise<PurchaseDto> {
    return apiClient.post(endpoints.purchases.receive(id));
  },

  toRow(purchase: PurchaseDto) {
    return {
      id: purchase.id,
      primary: purchase.purchaseNumber,
      secondary: purchase.vendorName || "—",
      reference:
        purchase.itemCount > 0
          ? `${purchase.itemCount} item${purchase.itemCount === 1 ? "" : "s"}`
          : "Description order",
      activity: `Ordered ${formatShortDate(purchase.orderDate)}`,
      status: purchase.status,
      amount: purchase.grandTotal,
    };
  },
};
