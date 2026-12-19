import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { ListParams, PaginatedResponse } from "@/types/common.types";
import type {
  DocumentPaymentRequest,
  DocumentStatus,
  SalesCreateRequest,
  SalesInvoiceDto,
} from "@/types/sales.types";
import { formatShortDate } from "@/utils/format";

export const salesService = {
  getAll(params: ListParams = {}): Promise<PaginatedResponse<SalesInvoiceDto>> {
    return apiClient.get(endpoints.sales.list, { params });
  },

  getById(id: string): Promise<SalesInvoiceDto> {
    return apiClient.get(endpoints.sales.byId(id));
  },

  create(data: SalesCreateRequest): Promise<SalesInvoiceDto> {
    return apiClient.post(endpoints.sales.list, data);
  },

  update(id: string, data: SalesCreateRequest): Promise<SalesInvoiceDto> {
    return apiClient.put(endpoints.sales.byId(id), data);
  },

  softDelete(id: string): Promise<void> {
    return apiClient.delete(endpoints.sales.byId(id));
  },

  recordPayment(id: string, data: DocumentPaymentRequest): Promise<SalesInvoiceDto> {
    return apiClient.post(endpoints.sales.payments(id), data);
  },

  toRow(sale: SalesInvoiceDto) {
    return {
      id: sale.id,
      primary: sale.invoiceNumber,
      secondary: sale.customerName,
      reference:
        sale.itemCount > 0
          ? `${sale.itemCount} item${sale.itemCount === 1 ? "" : "s"}`
          : "Description sale",
      activity: `Issued ${formatShortDate(sale.issueDate)}`,
      status: sale.status,
      amount: sale.grandTotal,
    };
  },
};

export type { DocumentStatus };
