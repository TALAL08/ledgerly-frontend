import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { ListParams, PaginatedResponse, WorkspacePageData } from "@/types/common.types";
import type { PaymentCreateRequest, PaymentDto, PaymentUpdateRequest } from "@/types/payment.types";
import { formatShortDate } from "@/utils/format";

export const paymentService = {
  getAll(params: ListParams = {}): Promise<PaginatedResponse<PaymentDto>> {
    return apiClient.get(endpoints.payments.list, { params });
  },

  async getPageData(params: ListParams = {}): Promise<WorkspacePageData> {
    const result = await this.getAll(params);
    return {
      total: result.total,
      rows: result.items.map((payment) => ({
        id: payment.id,
        primary: payment.reference,
        secondary: payment.partyName,
        reference: `${payment.partyType} · ${payment.method}${
          payment.allocations?.length
            ? ` · ${payment.allocations.map((a) => a.documentNumber).join(", ")}`
            : ""
        }`,
        activity: formatShortDate(payment.paymentDate),
        status: payment.status,
        amount: payment.amount,
      })),
    };
  },

  create(data: PaymentCreateRequest): Promise<PaymentDto> {
    return apiClient.post(endpoints.payments.list, data);
  },

  update(id: string, data: PaymentUpdateRequest): Promise<PaymentDto> {
    return apiClient.put(endpoints.payments.byId(id), data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete(endpoints.payments.byId(id));
  },
};
