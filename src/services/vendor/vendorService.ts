import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type {
  LedgerEntryDto,
  ListParams,
  PaginatedResponse,
  WorkspacePageData,
} from "@/types/common.types";
import type { LedgerStatementDto } from "@/types/ledger-statement.types";
import type { VendorCreateRequest, VendorDto, VendorUpdateRequest } from "@/types/vendor.types";
import { formatShortDate } from "@/utils/format";

export const vendorService = {
  getAll(params: ListParams = {}): Promise<PaginatedResponse<VendorDto>> {
    return apiClient.get(endpoints.vendors.list, { params });
  },

  getStatement(id: string, from: string, to: string): Promise<LedgerStatementDto> {
    return apiClient.get(endpoints.vendors.statement(id), { params: { from, to } });
  },

  getById(id: string): Promise<VendorDto | undefined> {
    return apiClient.get(endpoints.vendors.byId(id));
  },

  async getPageData(params: ListParams = {}): Promise<WorkspacePageData> {
    const result = await this.getAll(params);
    return {
      total: result.total,
      rows: result.items.map((vendor) => ({
        id: vendor.id,
        primary: vendor.company,
        secondary: vendor.name,
        reference: vendor.phone ?? "—",
        activity: vendor.lastActivityAt
          ? `Last purchase ${formatShortDate(vendor.lastActivityAt)}`
          : "No purchases yet",
        status: vendor.status,
        amount: vendor.balanceDue,
      })),
    };
  },

  getLedger(id: string, params: ListParams = {}): Promise<PaginatedResponse<LedgerEntryDto>> {
    return apiClient.get(endpoints.vendors.ledger(id), { params });
  },

  create(data: VendorCreateRequest): Promise<VendorDto> {
    return apiClient.post(endpoints.vendors.list, data);
  },

  update(id: string, data: VendorUpdateRequest): Promise<VendorDto> {
    return apiClient.put(endpoints.vendors.byId(id), data);
  },

  delete(id: string): Promise<void> {
    return apiClient.delete(endpoints.vendors.byId(id));
  },
};
