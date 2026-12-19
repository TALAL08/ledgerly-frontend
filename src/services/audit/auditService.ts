import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { AuditLogDto } from "@/types/audit.types";
import type { ListParams, PaginatedResponse } from "@/types/common.types";

export const auditService = {
  getAll(params: ListParams = {}): Promise<PaginatedResponse<AuditLogDto>> {
    return apiClient.get(endpoints.auditLogs, { params });
  },
};
