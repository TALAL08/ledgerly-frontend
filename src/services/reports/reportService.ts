import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { ListParams, ReportRowDto } from "@/types/common.types";
import type {
  ProductPurchaseReportDto,
  TransactionReportDto,
  TransactionReportType,
} from "@/types/report.types";

export const reportService = {
  getSales(params: ListParams = {}): Promise<ReportRowDto[]> {
    return apiClient.get(endpoints.reports.sales, { params });
  },

  getPurchases(params: ListParams = {}): Promise<ReportRowDto[]> {
    return apiClient.get(endpoints.reports.purchases, { params });
  },

  getOutstanding(params: ListParams = {}): Promise<ReportRowDto[]> {
    return apiClient.get(endpoints.reports.outstanding, { params });
  },

  getTransactions(
    type: TransactionReportType,
    from: string,
    to: string,
  ): Promise<TransactionReportDto> {
    return apiClient.get(endpoints.reports.transactions, { params: { type, from, to } });
  },

  /** Leave out the product for all products, and the dates for all dates. */
  getProductPurchases(params: {
    productId?: string | undefined;
    from?: string | undefined;
    to?: string | undefined;
  }): Promise<ProductPurchaseReportDto> {
    return apiClient.get(endpoints.reports.productPurchases, { params });
  },
};
