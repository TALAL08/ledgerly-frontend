import { apiClient } from "@/services/api/apiClient";
import { endpoints } from "@/services/api/endpoints";
import type { BusinessSettingsDto } from "@/types/settings.types";

export const settingsService = {
  get(): Promise<BusinessSettingsDto> {
    return apiClient.get(endpoints.settings);
  },

  update(data: BusinessSettingsDto): Promise<BusinessSettingsDto> {
    return apiClient.put(endpoints.settings, data);
  },
};
