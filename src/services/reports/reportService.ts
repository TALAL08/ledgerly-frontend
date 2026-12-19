import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { ListParams, ReportRowDto } from "@/types/common.types";
import type { TransactionReportDto, TransactionReportType } from "@/types/report.types";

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
};
