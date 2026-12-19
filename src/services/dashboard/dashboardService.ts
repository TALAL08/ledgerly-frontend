import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { DashboardSummaryDto } from "@/types/common.types";

export const dashboardService = {
  getSummary(): Promise<DashboardSummaryDto> {
    return apiClient.get(endpoints.dashboard.summary);
  },
};
